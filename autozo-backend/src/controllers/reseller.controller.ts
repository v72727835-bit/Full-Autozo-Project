import { z } from 'zod';
import { ResellerClient } from '../models/ResellerClient';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { created, ok } from '../utils/response';
import { DOMAIN_RE, buildBundle, dnsRecords, licenseState, newLicenseKey, slugify } from '../services/reseller.service';

const domain = z.string().trim().toLowerCase().refine((d) => d === '' || DOMAIN_RE.test(d), 'Enter a domain like shop.example.com');
const hex = z.string().trim().refine((c) => c === '' || /^#[0-9a-fA-F]{6}$/.test(c), 'Use a #RRGGBB colour');
const text = (n: number) => z.string().trim().max(n);

const brandingBody = z.object({
  appName: text(60).min(1), tagline: text(120).optional(), logo: text(500).optional(),
  brand: hex.optional(), accent: hex.optional(), darkBrand: hex.optional(),
  supportEmail: text(120).optional(), supportPhone: text(30).optional(), address: text(300).optional(), website: text(200).optional(),
});
const baseBody = z.object({
  name: text(80).min(1),
  plan: text(40).optional(),
  expiresAt: z.coerce.date().nullable().optional(),
  domains: z.object({ web: domain, admin: domain, api: domain }),
  branding: brandingBody,
  owner: z.object({ name: text(80).optional(), email: text(120).optional(), phone: text(30).optional() }).optional(),
  notes: text(1000).optional(),
});
export const clientCreateBody = baseBody;
export const clientUpdateBody = baseBody.partial().extend({ status: z.enum(['draft', 'active', 'suspended']).optional() });

async function assertDomainsFree(domains: Record<string, string> | undefined, exceptId?: string) {
  const list = Object.values(domains ?? {}).filter(Boolean);
  if (new Set(list).size !== list.length) throw new ApiError(400, 'Web, admin and API need three different domains');
  if (!list.length) return;
  const clash = await ResellerClient.findOne({
    ...(exceptId ? { _id: { $ne: exceptId } } : {}),
    $or: [{ 'domains.web': { $in: list } }, { 'domains.admin': { $in: list } }, { 'domains.api': { $in: list } }],
  }).select('name').lean();
  if (clash) throw new ApiError(409, `A domain is already used by ${clash.name}`);
}

export const list = asyncHandler(async (_req, res) => {
  const items = await ResellerClient.find().sort({ createdAt: -1 }).lean();
  ok(res, items.map((c) => ({ ...c, license: licenseState(c) })));
});

export const create = asyncHandler(async (req, res) => {
  const body = req.body as z.infer<typeof clientCreateBody>;
  await assertDomainsFree(body.domains);
  let slug = slugify(body.name);
  if (await ResellerClient.exists({ slug })) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
  const client = await ResellerClient.create({ ...body, slug, licenseKey: newLicenseKey(), status: 'draft' });
  created(res, client);
});

export const update = asyncHandler(async (req, res) => {
  const body = req.body as z.infer<typeof clientUpdateBody>;
  const existing = await ResellerClient.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Client not found');
  if (body.domains) await assertDomainsFree(body.domains, req.params.id);
  existing.set(body);
  await existing.save();
  ok(res, existing);
});

export const remove = asyncHandler(async (req, res) => {
  const c = await ResellerClient.findById(req.params.id);
  if (!c) throw new ApiError(404, 'Client not found');
  if (c.status === 'active') throw new ApiError(400, 'Suspend the client before deleting it');
  await c.deleteOne();
  ok(res, { deleted: true });
});

/** Rotates the licence key (the old server stops working until it gets the new key). */
export const rotateKey = asyncHandler(async (req, res) => {
  const c = await ResellerClient.findByIdAndUpdate(req.params.id, { licenseKey: newLicenseKey() }, { new: true });
  if (!c) throw new ApiError(404, 'Client not found');
  ok(res, c);
});

/** The hand-over files (env, nginx, installer, branding). The env file holds fresh secrets: download, don't store. */
export const bundle = asyncHandler(async (req, res) => {
  const c = await ResellerClient.findById(req.params.id).lean();
  if (!c) throw new ApiError(404, 'Client not found');
  const { missing } = { missing: (['web', 'admin', 'api'] as const).filter((k) => !c.domains[k]) };
  if (missing.length) throw new ApiError(400, `Fill the ${missing.join(', ')} domain first`);
  const masterApi = `${req.protocol}://${req.get('host')}/api/v1`;
  const serverIp = typeof req.query.ip === 'string' ? req.query.ip.trim() : '';
  ok(res, { files: buildBundle(c as never, { masterApi: masterApi.replace(/^http:/, 'https:'), serverIp }), dns: dnsRecords(c as never, serverIp) });
});

/** Public: a client's server asks whether its licence is still valid. Nothing else is revealed. */
export const licenseCheck = asyncHandler(async (req, res) => {
  const c = await ResellerClient.findOneAndUpdate({ licenseKey: req.params.key }, { lastSeenAt: new Date() }, { new: true }).lean();
  if (!c) throw new ApiError(404, 'Unknown licence');
  ok(res, licenseState(c));
});
