import { Request } from 'express';
import { Types } from 'mongoose';
import { Order } from '../models/Order';
import { ServiceBooking } from '../models/ServiceBooking';
import { ApiError } from '../utils/ApiError';

/** At most this many photos + videos per order or booking. */
export const MAX_PROOFS = 10;
/** Proof can still be added this long after the handover. */
const AFTER_DONE_MS = 24 * 60 * 60 * 1000;

/** The public URL of the stored file, on the same host the request came to. */
export function proofUrl(req: Request): { kind: 'photo' | 'video'; url: string } {
  const file = req.file;
  const kind = (req as unknown as { proofKind?: 'photo' | 'video' }).proofKind;
  if (!file || !kind) throw new ApiError(400, 'Choose a photo or video to upload.');
  const proto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
  return { kind, url: `${proto || req.protocol}://${req.get('host')}/uploads/products/${file.filename}` };
}

/** The rider adds a handover photo / video to an order they are delivering (or delivered in the last day). */
export async function addOrderProof(orderId: string, riderId: string, proof: { kind: 'photo' | 'video'; url: string }) {
  const since = new Date(Date.now() - AFTER_DONE_MS);
  const updated = await Order.findOneAndUpdate(
    {
      _id: orderId,
      rider: riderId,
      $or: [{ status: 'out_for_delivery' }, { status: 'delivered', deliveredAt: { $gte: since } }],
      [`handoverProof.${MAX_PROOFS - 1}`]: { $exists: false },
    },
    { $push: { handoverProof: { ...proof, at: new Date(), by: new Types.ObjectId(riderId) } } },
    { new: true },
  ).select('handoverProof orderNumber').lean();
  if (!updated) {
    const o = await Order.findOne({ _id: orderId, rider: riderId }).select('status handoverProof').lean();
    if (!o) throw new ApiError(404, 'Delivery not found');
    if ((o.handoverProof?.length ?? 0) >= MAX_PROOFS) throw new ApiError(400, `You can add up to ${MAX_PROOFS} photos and videos per order.`);
    throw new ApiError(409, 'Photos and videos can be added while delivering, or within a day after delivery.');
  }
  return updated.handoverProof ?? [];
}

/** The provider adds a handover photo / video to a booking they are doing (or finished in the last day). */
export async function addBookingProof(bookingId: string, providerId: string, proof: { kind: 'photo' | 'video'; url: string }) {
  const since = new Date(Date.now() - AFTER_DONE_MS);
  const updated = await ServiceBooking.findOneAndUpdate(
    {
      _id: bookingId,
      provider: providerId,
      $or: [{ status: { $in: ['accepted', 'on_the_way', 'in_progress'] } }, { status: 'completed', completedAt: { $gte: since } }],
      [`handoverProof.${MAX_PROOFS - 1}`]: { $exists: false },
    },
    { $push: { handoverProof: { ...proof, at: new Date(), by: new Types.ObjectId(providerId) } } },
    { new: true },
  ).select('handoverProof bookingNumber').lean();
  if (!updated) {
    const b = await ServiceBooking.findOne({ _id: bookingId, provider: providerId }).select('status handoverProof').lean();
    if (!b) throw new ApiError(404, 'Booking not found');
    if ((b.handoverProof?.length ?? 0) >= MAX_PROOFS) throw new ApiError(400, `You can add up to ${MAX_PROOFS} photos and videos per booking.`);
    throw new ApiError(409, 'Photos and videos can be added during the job, or within a day after it is completed.');
  }
  return updated.handoverProof ?? [];
}
