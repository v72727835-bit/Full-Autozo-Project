import express, { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import { z } from 'zod';
import { Actions, mayEdit, phone as phoneField } from './actions';
import { adminActions, adminState } from './admin';
import { App, Ctx } from './app';
import * as auth from './auth';
import type { Panel } from './auth';
import { customerActions, customerState, searchParts, shopActions, shopState } from './customer';
import { AppError, nowIso } from './db';
import { partnerActions, partnerRegister, partnerState, registerPartner } from './partner';
import { registerRider, riderActions, riderRegister, riderState } from './rider';
import { createStore, publicStore, storeActions, storeApply, storeItems, storeState } from './store';
import { lookupVehicle } from './vehicle';

const MAX_FILE = 40 * 1024 * 1024;

/** What the file really is, read from its first bytes. The name and the browser's word are not trusted. */
export function fileKind(b: Buffer): string | undefined {
  const at = (o: number, s: string) => b.subarray(o, o + s.length).toString('latin1') === s;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (at(0, '\x89PNG')) return 'image/png';
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'image/webp';
  if (at(0, '%PDF-')) return 'application/pdf';
  if (at(4, 'ftyp')) return at(8, 'qt') ? 'video/quicktime' : at(8, 'heic') || at(8, 'mif1') ? undefined : 'video/mp4';
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'video/webm';
  return undefined;
}

/** Counts calls per key in a time window; enough for one server process. */
function limiter(max: number, minutes: number) {
  const seen = new Map<string, { n: number; until: number }>();
  return (key: string) => {
    const now = Date.now(); if (seen.size > 20_000) for (const [k, v] of seen) if (v.until < now) seen.delete(k);
    const x = seen.get(key); if (!x || x.until < now) { seen.set(key, { n: 1, until: now + minutes * 60_000 }); return; }
    if (++x.n > max) throw new AppError('Too many tries. Please wait a little.', 429);
  };
}

export function makeHttp(app: App) {
  const web = express();
  web.disable('x-powered-by');
  // nginx on the same machine is the only proxy, so its client address can be used for limits.
  web.set('trust proxy', 'loopback');
  const actions: Record<Panel, Actions> = { admin: adminActions(app), partner: partnerActions(app), rider: riderActions(app), store: storeActions(app), customer: customerActions(app), shop: shopActions(app) };
  const states: Record<Panel, (c: Ctx) => unknown> = { admin: (c) => adminState(app, c), partner: (c) => partnerState(app, c), rider: (c) => riderState(app, c), store: (c) => storeState(app, c), customer: (c) => customerState(app, c), shop: (c) => shopState(app, c) };
  const perIpOtp = limiter(20, 60); const perIpLogin = limiter(30, 15); const perIpVehicle = limiter(15, 60); const perIpParts = limiter(120, 1); const perUser = limiter(300, 1); const perUserFiles = limiter(60, 60);

  web.use((req, res, next) => {
    const t = performance.now();
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff');
    res.on('finish', () => { const ms = performance.now() - t; app.stats.requests++; app.stats.totalMs += ms; app.stats.slowMs = Math.max(app.stats.slowMs, ms); if (res.statusCode >= 500) app.stats.errors++; });
    next();
  });
  // Tokens travel in the Authorization header, never in cookies, so other sites cannot use a login. That makes open CORS safe for the phone app.
  web.use('/api', (req, res, next) => { res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type, x-file-name, if-none-match'); res.setHeader('Access-Control-Allow-Methods', 'GET, POST'); if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Max-Age', '86400'); return void res.status(204).end(); } next(); });
  const json = express.json({ limit: '1mb' }); const jsonList = express.json({ limit: '8mb' });
  web.use('/api', (req, res, next) => {
    if (req.path === '/files') return next();
    if (req.path !== '/partner/do/importCatalog') return json(req, res, next);
    // A whole product list is big, so the login is checked before it is read.
    try { auth.whoIs(app, 'partner', (req.headers.authorization ?? '').replace(/^Bearer /, '')); } catch (e) { return next(e); }
    jsonList(req, res, next);
  });

  const run = (fn: (req: Request, res: Response) => unknown) => async (req: Request, res: Response, next: NextFunction) => { try { const out = await fn(req, res); if (!res.headersSent) res.json(out ?? {}); } catch (e) { next(e); } };
  const ip = (req: Request) => req.ip ?? '';
  const token = (req: Request) => (req.headers.authorization ?? '').replace(/^Bearer /, '');
  const panelOf = (req: Request): Panel => { const p = req.params.panel as Panel; if (!auth.PANELS.includes(p)) throw new AppError('Not found', 404); return p; };
  const quiet = (p: Panel) => { if (p !== 'admin' && app.settings.maintenanceMode) throw new AppError('We are doing maintenance. Please come back in a little while.', 503); };
  /** One change: saved fully or not at all, and messages go out only after it is saved. */
  const commit = <R>(fn: () => R): R => { try { const r = app.sql.tx(fn); app.flush(); return r; } catch (e) { app.dropOutbox(); throw e; } };
  const stateOf = (p: Panel, c: Ctx) => (auth.isNew(c.id) ? { isNew: true, phone: c.id.slice(4), categories: app.categories.find({ enabled: true }, { order: 'asc' }) } : states[p](c));

  /* ---- open to everyone ---- */
  web.get('/api/health', run(() => ({ ok: true, at: nowIso(), setup: auth.needsSetup(app) })));
  web.get('/api/public/place', run((req) => { const q = z.object({ pincode: z.string().optional(), lat: z.coerce.number().optional(), lng: z.coerce.number().optional() }).parse(req.query); if (q.pincode) return app.place(q.pincode); const p = q.lat !== undefined && q.lng !== undefined ? app.geo.nearest({ lat: q.lat, lng: q.lng }) : undefined; if (!p) throw new AppError('We could not find this place. Enter the pincode.', 404); return p; }));
  web.get('/api/public/master', run(() => ({ categories: app.categories.find({ enabled: true }, { order: 'asc' }), models: app.models.find({}, { order: 'asc' }).map(({ partsMapped: _p, ...m }) => ({ ...m, yearTo: m.yearTo || new Date().getFullYear() })), settings: { gst: app.settings.defaultGst, minRadiusKm: app.settings.minRadiusKm, maxRadiusKm: app.settings.maxRadiusKm, supportPhone: app.settings.supportPhone, supportEmail: app.settings.supportEmail, otp: !!app.integrations.firebase } })));
  web.get('/api/public/stores', run(() => app.stores.find({ status: 'Live' }, { limit: 300 }).map((s) => { const x = publicStore(app, s); return { id: x.id, slug: x.slug, name: x.name, tagline: x.tagline, city: x.city, logoText: x.logoText, logoColor: x.logoColor, logoUrl: x.logoUrl, categories: x.categories, specialist: x.specialist, serviceRadiusKm: x.serviceRadiusKm, status: x.status, items: app.items.count({ owner: `store:${s.id}`, active: true }) }; })));
  web.get('/api/public/store', run((req) => {
    const q = z.object({ slug: z.string().max(80).optional(), host: z.string().max(200).toLowerCase().optional() }).parse(req.query); const host = (q.host ?? '').split(':')[0]; const sub = host.endsWith(`.${app.cfg.baseDomain}`) ? host.slice(0, -app.cfg.baseDomain.length - 1) : '';
    const s = q.slug ? app.stores.one({ slug: q.slug }) : host ? app.stores.one({ domain: host }) ?? (sub ? app.stores.one({ slug: sub }) : undefined) : undefined;
    if (!s) throw new AppError('Store not found', 404);
    return { store: publicStore(app, s), catalog: s.status === 'Live' ? storeItems(app, s.id) : [] };
  }));
  /** Makes "Add to home screen" install the store under its own name and logo. */
  web.get('/api/public/store/:slug/manifest', run((req, res) => {
    const s = app.stores.one({ slug: String(req.params.slug) }); if (!s) throw new AppError('Store not found', 404); const logo = app.fileUrl(s.logoFileId);
    res.type('application/manifest+json').send(JSON.stringify({ name: s.name, short_name: s.name.slice(0, 12), start_url: `/#/s/${s.slug}`, scope: '/', display: 'standalone', background_color: '#ffffff', theme_color: s.logoColor, icons: [{ src: logo ?? `/api/public/store/${s.slug}/icon.svg`, sizes: 'any', purpose: 'any' }] }));
  }));
  web.get('/api/public/store/:slug/icon.svg', run((req, res) => { const s = app.stores.one({ slug: String(req.params.slug) }); if (!s) throw new AppError('Store not found', 404); const t = s.logoText.replace(/[^\p{L}\p{N}]/gu, ''); res.type('image/svg+xml').send(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${s.logoColor}"/><text x="256" y="330" font-family="sans-serif" font-weight="700" font-size="${t.length > 2 ? 170 : 220}" fill="#fff" text-anchor="middle">${t}</text></svg>`); }));
  web.get('/api/public/vehicle', run((req) => { perIpVehicle(ip(req)); const q = z.object({ plate: z.string().max(20).optional(), vin: z.string().max(20).optional() }).parse(req.query); return lookupVehicle(app, q); }));
  web.get('/api/public/parts', run((req) => { perIpParts(ip(req)); return searchParts(app, z.object({ q: z.string().trim().max(80).optional(), category: z.string().max(40).optional(), lat: z.coerce.number().optional(), lng: z.coerce.number().optional() }).parse(req.query)); }));
  web.get('/api/paid', (_req, res) => void res.type('html').send('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Payment</title><body style="font:16px/1.5 system-ui;margin:0;display:grid;place-items:center;min-height:100vh;text-align:center;padding:24px;box-sizing:border-box"><div><h1 style="font-size:22px">You can go back to the app</h1><p>The app checks the payment with the bank and shows the result.</p></div>'));

  /* ---- the page on which Firebase sends the OTP; panels show it in a frame, the phone app in a web view ---- */
  web.get('/api/otp/app.js', run((_req, res) => { res.setHeader('Cache-Control', 'public, max-age=3600'); res.type('js').send(app.otpScript()); }));
  web.get('/api/otp/frame', run((req, res) => {
    const store = typeof req.query.store === 'string' ? app.stores.one({ slug: req.query.store }) : undefined; const own = new URL(app.cfg.publicUrl);
    const parents = [own.origin, `${own.protocol}//*.${app.cfg.baseDomain}`, ...(store?.domain ? [`https://${store.domain}`] : []), ...(own.protocol === 'http:' ? ['http://localhost:*', 'http://127.0.0.1:*'] : [])];
    res.setHeader('Content-Security-Policy', `frame-ancestors ${parents.join(' ')}`); res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    const keys = JSON.stringify(app.integrations.firebase ?? {}).replace(/</g, '\\u003c');
    res.type('html').send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>OTP</title><body style="font:16px/1.5 system-ui,sans-serif;margin:0;display:grid;place-items:center;min-height:100vh;text-align:center;padding:24px;box-sizing:border-box;color:#1c1b22;background:#fff"><p id="say">Sending the OTP. If a picture question opens, please answer it.</p><div id="check"></div><script type="application/json" id="firebase">${keys}</script><script src="/api/otp/app.js"></script></body></html>`);
  }));

  /* ---- login ---- */
  web.post('/api/admin/auth/setup', run((req) => { perIpLogin(ip(req)); return auth.setupAdmin(app, z.object({ code: z.string().max(200), name: z.string().trim().min(2).max(80), email: z.string().trim().toLowerCase().email(), password: z.string().min(10, 'The password needs at least 10 characters').max(200) }).parse(req.body)); }));
  web.post('/api/admin/auth/login', run((req) => { perIpLogin(ip(req)); const b = z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().max(200) }).parse(req.body); return auth.loginAdmin(app, b.email, b.password); }));
  const phonePanel = (req: Request) => { const p = panelOf(req); if (p === 'admin') throw new AppError('Not found', 404); return p; };
  web.post('/api/:panel/auth/otp', run((req) => { const p = phonePanel(req); perIpOtp(ip(req)); const b = z.object({ phone: phoneField, slug: z.string().max(80).optional() }).parse(req.body); return auth.sendOtp(app, p, b.phone, b.slug); }));
  web.post('/api/:panel/auth/verify', run((req) => { const p = phonePanel(req); perIpLogin(ip(req)); const b = z.object({ phone: phoneField, code: z.string().max(10), session: z.string().max(4000).optional(), slug: z.string().max(80).optional(), name: z.string().max(80).optional() }).parse(req.body); return auth.verifyOtp(app, p, b.phone, b.code, b.session, b.slug, b.name); }));
  web.post('/api/:panel/auth/logout', run((req) => { auth.close(app, panelOf(req), token(req)); }));
  web.post('/api/store/auth/switch', run((req) => { const c = auth.whoIs(app, 'store', token(req)); auth.switchStore(app, c, token(req), z.object({ slug: z.string() }).parse(req.body).slug); return states.store(auth.whoIs(app, 'store', token(req))); }));
  web.post('/api/:panel/register', run((req) => {
    const p = panelOf(req); quiet(p); const t = token(req); const c = auth.whoIs(app, p, t); if (!auth.isNew(c.id) && p !== 'store') throw new AppError('You already have an account');
    commit(() => {
      if (p === 'partner') { const r = registerPartner(app, c.address, c.id.slice(4), partnerRegister.parse(req.body)); auth.becomeAccount(app, p, t, r.id); }
      else if (p === 'rider') { const r = registerRider(app, c.address, c.id.slice(4), riderRegister.parse(req.body)); auth.becomeAccount(app, p, t, r.id); }
      else if (p === 'store') { const mobile = auth.isNew(c.id) ? c.id.slice(4) : app.staff.need(c.id).phone; if (app.staff.find({ phone: mobile, role: 'owner' }).length >= 10) throw new AppError('Contact support to open more stores'); const s = createStore(app, mobile, storeApply.parse(req.body)); auth.becomeAccount(app, p, t, app.staff.one({ storeId: s.id, phone: mobile })!.id, s.id); }
      else throw new AppError('Not found', 404);
    });
    return { state: stateOf(p, auth.whoIs(app, p, t)) };
  }));

  /* ---- everything after login ---- */
  web.get('/api/:panel/state', run((req, res) => { const p = panelOf(req); quiet(p); res.setHeader('Cache-Control', 'private, no-cache'); res.setHeader('Vary', 'Authorization'); const c = auth.whoIs(app, p, token(req)); perUser(c.address); return stateOf(p, c); }));
  web.post('/api/:panel/do/:action', run(async (req) => {
    const p = panelOf(req); quiet(p); const c = auth.whoIs(app, p, token(req)); perUser(c.address); if (auth.isNew(c.id)) throw new AppError('Finish your registration first', 403);
    const name = String(req.params.action); const a = Object.hasOwn(actions[p], name) ? actions[p][name] : undefined; if (!a) throw new AppError('Not found', 404);
    mayEdit(c, a.section); const input = a.schema.parse(req.body ?? {});
    const result = a.async ? await a.run(c, input) : commit(() => a.run(c, input));
    return { result: result ?? null, state: states[p](auth.whoIs(app, p, token(req))) };
  }));

  /* ---- files ---- */
  web.post('/api/files', (req, res, next) => {
    // Check the login before reading 40 MB from anybody.
    try { const p = req.query.panel as Panel; if (!auth.PANELS.includes(p)) throw new AppError('Not found', 404); const c = auth.whoIs(app, p, token(req)); perUserFiles(c.address); res.locals.owner = c.address; next(); } catch (e) { next(e); }
  }, express.raw({ type: () => true, limit: MAX_FILE }), run((req, res) => {
    const b = req.body; if (!Buffer.isBuffer(b) || !b.length) throw new AppError('The file is empty'); const mime = fileKind(b); if (!mime) throw new AppError('Use a JPG, PNG or WEBP photo, an MP4 or WEBM video, or a PDF');
    let name = 'file'; try { name = decodeURIComponent(String(req.headers['x-file-name'] ?? 'file')); } catch { /* keep the plain name */ }
    const f = { id: app.id('FL'), owner: res.locals.owner as string, name: name.replace(/[\u0000-\u001f\\/]/g, ' ').slice(0, 120), mime, size: b.length, at: nowIso() };
    fs.writeFileSync(app.filePath(f.id), b, { mode: 0o600 }); app.files.insert(f);
    return { id: f.id, name: f.name, mime, url: app.fileUrl(f.id) };
  }));
  web.get('/api/files/:id', run((req, res) => {
    const f = app.files.get(String(req.params.id)); const e = Number(req.query.e);
    if (!f || (!f.isPublic && !(e * 1000 > Date.now() && req.query.s === app.box.sign(`${f.id}.${e}`)))) throw new AppError('This link has expired. Reload the page.', 404);
    res.setHeader('Content-Type', f.mime); res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox"); res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(f.name)}`); res.setHeader('Cache-Control', f.isPublic ? 'public, max-age=86400' : 'private, max-age=3000');
    return new Promise<void>((ok, bad) => res.sendFile(app.filePath(f.id), { cacheControl: false, dotfiles: 'allow' }, (x) => (x && !res.headersSent ? bad(new AppError('File not found', 404)) : ok())));
  }));

  web.use((_req, _res, next) => next(new AppError('Not found', 404)));
  web.use((e: any, _req: Request, res: Response, _next: NextFunction) => {
    if (e instanceof z.ZodError) { const x = e.issues[0]; const field = x.path.join(' '); return void res.status(400).json({ message: x.code === 'custom' || /^[A-Z].* .* /.test(x.message) && !/^(String|Number|Array|Expected|Invalid)/.test(x.message) ? x.message : `Check this field: ${field || 'form'}` }); }
    if (e instanceof AppError) return void res.status(e.status).json({ message: e.message });
    if (e?.type === 'entity.too.large') return void res.status(413).json({ message: 'This file is too big. The limit is 40 MB.' });
    if (e?.status === 400) return void res.status(400).json({ message: 'The request could not be read' });
    console.error(e); res.status(500).json({ message: 'Something went wrong on our side. Please try again.' });
  });
  return web;
}
