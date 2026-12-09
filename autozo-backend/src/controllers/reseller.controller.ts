import { RequestHandler } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { seal } from '../utils/secretBox';
import { ResellerClient } from '../models/ResellerClient';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { created, ok } from '../utils/response';
import { DOMAIN_RE, buildBundle, createClientRepo, dnsRecords, licenseState, newLicenseKey, slugify } from '../services/reseller.service';

const domain = z.string().trim().toLowerCase().refine((d) => d === '' || DOMAIN_RE.test(d), 'Enter a domain like shop.example.com');
const hex = z.string().trim().refine((c) => c === '' || /^#[0-9a-fA-F]{6}$/.test(c), 'Use a #RRGGBB colour');
const text = (n: number) => z.string().trim().max(n);

const brandingBody = z.object({
  appName: text(60).min(1), tagline: text(120).optional(), logo: text(500).optional(),
  brand: hex.optional(), accent: hex.optional(), darkBrand: hex.optional(),
  supportEmail: text(120).optional(), supportPhone: text(30).optional(), address: text(300).optional(), website: text(200).optional(),
});
const logo = z.string().trim().max(500).optional();
const logosBody = z.object({ web: logo, admin: logo, customerApp: logo, rider: logo, provider: logo, warehouse: logo });
const serverBody = z.object({
  host: text(200).optional(), port: z.coerce.number().int().min(1).max(65535).optional(), user: text(60).optional(),
  authType: z.enum(['password', 'key']).optional(),
  /** Password or private key. Blank on edit = keep the saved one. */
  secret: z.string().max(8000).optional(), dbName: text(60).optional(),
});
const baseBody = z.object({
  logos: logosBody.optional(),
  server: serverBody.optional(),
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

/** The white-label panel exists only on the master server; a client's copy (it has a licence key) never has it. */
export const masterOnly: RequestHandler = (_req, _res, next) =>
  env.LICENSE_KEY ? next(new ApiError(404, 'Not found')) : next();
export const enabled = asyncHandler(async (_req, res) => ok(res, { enabled: !env.LICENSE_KEY, github: !!(env.GITHUB_TOKEN && env.GITHUB_OWNER) }));

/** Never send the saved server password / key back to the browser. */
const safe = <T extends { server?: { secret?: string } }>(c: T) => {
  const o = typeof (c as { toObject?: () => T }).toObject === 'function' ? (c as unknown as { toObject: () => T }).toObject() : { ...c };
  const server = { ...(o.server ?? {}) } as Record<string, unknown>;
  server.hasSecret = !!(o.server as { secret?: string } | undefined)?.secret;
  delete server.secret;
  return { ...o, server };
};
const sealServer = (server: z.infer<typeof serverBody> | undefined) => {
  if (!server) return undefined;
  const { secret, ...rest } = server;
  return secret ? { ...rest, secret: seal(secret) } : rest;
};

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
  ok(res, items.map((c) => ({ ...safe(c), license: licenseState(c) })));
});

export const create = asyncHandler(async (req, res) => {
  const body = req.body as z.infer<typeof clientCreateBody>;
  await assertDomainsFree(body.domains);
  let slug = slugify(body.name);
  if (await ResellerClient.exists({ slug })) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
  const client = await ResellerClient.create({ ...body, server: sealServer(body.server), slug, licenseKey: newLicenseKey(), status: 'draft' });
  // One private GitHub repository per client, named after it, described "<name> - Bingoor White Label".
  if (env.GITHUB_TOKEN && env.GITHUB_OWNER && client.domains.web && client.domains.admin && client.domains.api) {
    try {
      const files = buildBundle(client, { masterApi: `https://${req.get('host')}/api/v1`, serverIp: '' });
      client.github = await createClientRepo(client, files, env.GITHUB_TOKEN, env.GITHUB_OWNER);
    } catch (e) {
      client.github = { error: (e as Error).message };
    }
    await client.save();
  } else {
    client.github = { error: 'GitHub is not connected on the server (set GITHUB_TOKEN and GITHUB_OWNER) or domains are missing' };
    await client.save();
  }
  created(res, safe(client));
});

export const update = asyncHandler(async (req, res) => {
  const body = req.body as z.infer<typeof clientUpdateBody>;
  const existing = await ResellerClient.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Client not found');
  if (body.domains) await assertDomainsFree(body.domains, req.params.id);
  const { server, logos, ...rest } = body;
  existing.set(rest);
  if (logos) existing.set('logos', { ...(existing.logos ?? {}), ...logos });
  if (server) {
    const next = sealServer(server) as Record<string, unknown>;
    for (const [k, v] of Object.entries(next)) existing.set(`server.${k}`, v);
  }
  await existing.save();
  ok(res, safe(existing));
});

export const getOne = asyncHandler(async (req, res) => {
  const c = await ResellerClient.findById(req.params.id);
  if (!c) throw new ApiError(404, 'Client not found');
  ok(res, { ...safe(c), license: licenseState(c) });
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
  ok(res, safe(c));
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
