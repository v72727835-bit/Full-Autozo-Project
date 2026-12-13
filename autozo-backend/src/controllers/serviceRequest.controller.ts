import crypto from 'crypto';
import { FilterQuery } from 'mongoose';
import { AdminAlert } from '../models/AdminAlert';
import { ServiceCategory } from '../models/ServiceCategory';
import { IServiceRequest, SERVICE_REQUEST_STATUSES, SERVICE_REQUEST_STATUS_LABELS, ServiceRequest, ServiceRequestStatus } from '../models/ServiceRequest';
import { User } from '../models/User';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { escapeRegex } from '../utils/helpers';
import { verifyAccessToken } from '../utils/jwt';
import { created, ok, pageMeta } from '../utils/response';

function newRequestNumber(): string {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `SR${ymd}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

/** Logged-in visitors get the request linked to their account; anyone else stays anonymous. */
function optionalUserId(authHeader?: string): string | undefined {
  if (!authHeader?.startsWith('Bearer ')) return undefined;
  try {
    return verifyAccessToken(authHeader.slice(7)).sub;
  } catch {
    return undefined;
  }
}

/** What the customer may see when tracking: no internal note, no contact log. */
function publicView(r: IServiceRequest & { _id: unknown }) {
  return {
    _id: r._id,
    requestNumber: r.requestNumber,
    serviceName: r.serviceName,
    status: r.status,
    statusLabel: SERVICE_REQUEST_STATUS_LABELS[r.status],
    customerNote: r.customerNote,
    quotedPrice: r.quotedPrice,
    city: r.city,
    preferredDate: r.preferredDate,
    history: r.history.map((h) => ({ status: h.status, note: h.note, at: h.at })),
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

/* ============ Website ============ */

export const createServiceRequest = asyncHandler(async (req, res) => {
  const b = req.body as {
    fullName: string;
    mobile: string;
    email: string;
    otherPhone?: string;
    category?: string;
    serviceName: string;
    details: string;
    address?: string;
    city: string;
    pincode?: string;
    preferredDate?: Date;
    preferredTime?: string;
    budget?: number;
    contactBy?: 'call' | 'whatsapp' | 'email';
  };
  if (b.category && !(await ServiceCategory.exists({ _id: b.category }))) throw new ApiError(400, 'Pick a service from the list or choose "Other".');

  const user = optionalUserId(req.headers.authorization);
  const doc = await ServiceRequest.create({
    ...b,
    requestNumber: newRequestNumber(),
    ...(user ? { user } : {}),
    status: 'new',
    history: [{ status: 'new', note: 'Request received', at: new Date() }],
  });

  await AdminAlert.create({
    type: 'service_request',
    message: `New service request ${doc.requestNumber}: "${doc.serviceName}" from ${doc.fullName} (${doc.city})`,
    ...(user ? { user } : {}),
  }).catch(() => undefined);

  created(res, {
    requestNumber: doc.requestNumber,
    message: `Thank you! Your request number is ${doc.requestNumber}. Our team will contact you soon.`,
  });
});

/** Track one request with its number and the mobile it was made with. */
export const trackServiceRequest = asyncHandler(async (req, res) => {
  const { number, mobile } = req.query as unknown as { number: string; mobile: string };
  const doc = await ServiceRequest.findOne({ requestNumber: number.toUpperCase(), mobile }).lean();
  if (!doc) throw new ApiError(404, 'No request found with this number and mobile.');
  ok(res, publicView(doc));
});

/** Requests made while logged in, for "My service requests". */
export const myServiceRequests = asyncHandler(async (req, res) => {
  const me = await User.findById(req.user!.id).select('phone').lean();
  const or: FilterQuery<IServiceRequest>[] = [{ user: req.user!.id }];
  if (me?.phone) or.push({ mobile: me.phone });
  const rows = await ServiceRequest.find({ $or: or }).sort({ createdAt: -1 }).limit(50).lean();
  ok(res, rows.map(publicView));
});

/* ============ Admin ============ */

export const adminListServiceRequests = asyncHandler(async (req, res) => {
  const { status, q, page, limit } = req.query as unknown as { status?: ServiceRequestStatus; q?: string; page: number; limit: number };
  const filter: FilterQuery<IServiceRequest> = {};
  if (status) filter.status = status;
  if (q) {
    const rx = { $regex: escapeRegex(q), $options: 'i' };
    filter.$or = [{ requestNumber: rx }, { fullName: rx }, { mobile: rx }, { email: rx }, { serviceName: rx }, { city: rx }];
  }
  const [rows, total, grouped] = await Promise.all([
    ServiceRequest.find(filter).populate('category', 'name slug').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ServiceRequest.countDocuments(filter),
    ServiceRequest.aggregate<{ _id: ServiceRequestStatus; n: number }>([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  const counts = Object.fromEntries(SERVICE_REQUEST_STATUSES.map((s) => [s, 0])) as Record<ServiceRequestStatus, number>;
  for (const g of grouped) counts[g._id] = g.n;
  ok(res, rows, { ...pageMeta(page, limit, total), counts });
});

export const adminGetServiceRequest = asyncHandler(async (req, res) => {
  const doc = await ServiceRequest.findById(req.params.id).populate('category', 'name slug').populate('user', 'name phone email').lean();
  if (!doc) throw new ApiError(404, 'Request not found');
  ok(res, doc);
});

async function adminName(id: string): Promise<string> {
  const u = await User.findById(id).select('name').lean();
  return u?.name ?? 'Admin';
}

/** Move the request along (status + note to customer) and keep internal notes / quote / assignee. */
export const adminUpdateServiceRequest = asyncHandler(async (req, res) => {
  const b = req.body as {
    status?: ServiceRequestStatus;
    note?: string;
    customerNote?: string;
    adminNote?: string;
    quotedPrice?: number | null;
    assignedTo?: string;
  };
  const doc = await ServiceRequest.findById(req.params.id);
  if (!doc) throw new ApiError(404, 'Request not found');
  const by = await adminName(req.user!.id);

  if (b.customerNote !== undefined) doc.customerNote = b.customerNote;
  if (b.adminNote !== undefined) doc.adminNote = b.adminNote;
  if (b.assignedTo !== undefined) doc.assignedTo = b.assignedTo;
  if (b.quotedPrice !== undefined) doc.quotedPrice = b.quotedPrice ?? undefined;

  if (b.status && b.status !== doc.status) {
    doc.status = b.status;
    doc.history.push({ status: b.status, note: b.note || undefined, by, at: new Date() });
  } else if (b.note) {
    doc.history.push({ status: doc.status, note: b.note, by, at: new Date() });
  }
  await doc.save();
  const fresh = await ServiceRequest.findById(doc._id).populate('category', 'name slug').populate('user', 'name phone email').lean();
  ok(res, fresh);
});

/** Records that the admin called / WhatsApped / mailed; a "new" request becomes "contacted". */
export const adminLogServiceRequestContact = asyncHandler(async (req, res) => {
  const { via } = req.body as { via: 'call' | 'whatsapp' | 'email' };
  const doc = await ServiceRequest.findById(req.params.id);
  if (!doc) throw new ApiError(404, 'Request not found');
  const by = await adminName(req.user!.id);
  doc.contactLog.push({ via, by, at: new Date() });
  if (doc.status === 'new') {
    doc.status = 'contacted';
    doc.history.push({ status: 'contacted', note: `Our team contacted you by ${via === 'call' ? 'phone' : via === 'whatsapp' ? 'WhatsApp' : 'email'}`, by, at: new Date() });
  }
  await doc.save();
  const fresh = await ServiceRequest.findById(doc._id).populate('category', 'name slug').populate('user', 'name phone email').lean();
  ok(res, fresh);
});

export const adminDeleteServiceRequest = asyncHandler(async (req, res) => {
  await ServiceRequest.deleteOne({ _id: req.params.id });
  ok(res, { deleted: true });
});
