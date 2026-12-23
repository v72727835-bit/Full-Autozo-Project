import { AppError, inMins, nowIso } from './db';
import { App, AUTOZO, Ctx } from './app';
import { ROLES } from './admin';
import { STAFF_PERMS } from './store';
import { confirmCode } from './firebase';
import { checkPassword, hashPassword, randomToken, sameText, sha256 } from './secure';
import type * as T from './types';

export type Panel = 'admin' | 'partner' | 'rider' | 'store' | 'customer' | 'shop';
export const PANELS: Panel[] = ['admin', 'partner', 'rider', 'store', 'customer', 'shop'];
const DAYS: Record<Panel, number> = { admin: 0.5, partner: 30, rider: 30, store: 14, customer: 90, shop: 90 };
const OTP_MINUTES = 10;
/** A login whose phone is proved but whose account is not made yet. */
export const isNew = (subject: string) => subject.startsWith('new-');

function open(app: App, panel: Panel, role: T.Role, subject: string, storeId?: string) {
  const token = randomToken();
  app.sessions.insert({ id: sha256(`${panel}.${token}`), role, subject, storeId, expiresAt: inMins(DAYS[panel] * 1440) });
  return token;
}
export const close = (app: App, panel: Panel, token: string) => app.sessions.remove(sha256(`${panel}.${token}`));

/* ------------------------------ phone + OTP ------------------------------ */

const otpKey = (panel: Panel, storeId: string, phone: string) => `${panel}:${storeId}:${phone}`;

function storeOf(app: App, slug?: string) { const s = slug ? app.stores.one({ slug }) : undefined; if (!s) throw new AppError('Store not found', 404); return s; }

/** Test numbers have a fixed code. For everyone else the answer holds the page on which Firebase sends the SMS. */
export function sendOtp(app: App, panel: Panel, phone: string, slug?: string): { sent: boolean; check?: string } {
  const store = panel === 'shop' || (panel === 'store' && slug) ? storeOf(app, slug) : undefined;
  if (panel === 'store' && store && !app.staff.one({ storeId: store.id, phone, active: true })) throw new AppError('This number does not have a login for this store');
  const key = otpKey(panel, store?.id ?? '', phone);
  const i = app.integrations; const test = i.testNumbers.find((t) => t.phone === phone);
  if (!test && !i.firebase) throw new AppError('Login by OTP is not open yet. Please contact support.', 503);
  const old = app.otps.get(key); const day = nowIso().slice(0, 10); const sends = old?.dayStart === day ? old.sends : 0;
  // Firebase has its own waiting time. Ours would also stop someone who only closed the robot check.
  if (test && old && old.sentAt > inMins(-0.5)) throw new AppError('Wait 30 seconds before asking again', 429);
  if (sends >= 10) throw new AppError('Too many OTPs today. Try again tomorrow or contact support.', 429);
  const rec: T.Otp = { id: key, hash: test ? sha256(`${key}.${test.otp}`) : '', expiresAt: inMins(OTP_MINUTES), tries: 0, sentAt: nowIso(), sends: sends + 1, dayStart: day, via: test ? undefined : 'firebase' };
  if (old) app.otps.save(rec); else app.otps.insert(rec);
  return test ? { sent: true } : { sent: false, check: `${app.cfg.publicUrl}/api/otp/frame${store ? `?store=${store.slug}` : ''}` };
}

export async function verifyOtp(app: App, panel: Panel, phone: string, code: string, session?: string, slug?: string, name?: string) {
  const store = panel === 'shop' || (panel === 'store' && slug) ? storeOf(app, slug) : undefined;
  const key = otpKey(panel, store?.id ?? '', phone); const o = app.otps.get(key);
  if (!o || o.expiresAt <= nowIso()) throw new AppError('This OTP has expired. Ask for a new one.');
  if (o.tries >= 5) throw new AppError('Too many wrong tries. Ask for a new OTP.', 429);
  // Counted before asking Firebase, so many guesses at once do not slip through.
  o.tries++; app.otps.save(o);
  if (o.via === 'firebase') {
    const keys = app.integrations.firebase; if (!keys) throw new AppError('Login by OTP is not open yet. Please contact support.', 503);
    if (!session) throw new AppError('Update the app to log in.');
    if ((await confirmCode(app.fetch, keys.apiKey, app.cfg.publicUrl, session, code.trim())) !== `+91${phone}`) throw new AppError('Wrong OTP. Please check and try again.');
  } else if (!sameText(o.hash, sha256(`${key}.${code.trim()}`))) throw new AppError('Wrong OTP. Please check and try again.');
  return app.sql.tx(() => {
    o.expiresAt = nowIso(); app.otps.save(o);
    if (panel === 'partner') { const p = app.partners.one({ phone }); return { token: open(app, panel, 'partner', p?.id ?? `new-${phone}`), isNew: !p }; }
    if (panel === 'rider') { const r = app.riders.one({ phone }); return { token: open(app, panel, 'rider', r?.id ?? `new-${phone}`), isNew: !r }; }
    if (panel === 'store') {
      const all = app.staff.find({ phone, active: true }); const mine = store ? all.filter((x) => x.storeId === store.id) : all;
      if (!mine.length) return { token: open(app, panel, 'store', `new-${phone}`), isNew: true, stores: [] };
      const stores = mine.map((x) => app.stores.need(x.storeId)).map((s) => ({ slug: s.slug, name: s.name }));
      return { token: open(app, panel, 'store', mine[0].id, mine[0].storeId), isNew: false, stores };
    }
    const tenant = store?.id ?? AUTOZO; let c = app.customers.one({ tenant, phone }); const fresh = !c?.name;
    if (c?.status === 'Blocked') throw new AppError('This account is blocked. Contact support.', 403);
    if (!c) c = app.customers.insert({ id: app.sql.nextId('CU'), tenant, phone, name: name?.trim().slice(0, 80) ?? '', address: '', pincode: '', city: '', vehicles: [], status: 'Active', joinedAt: nowIso() });
    else if (!c.name && name?.trim()) { c.name = name.trim().slice(0, 80); app.customers.save(c); }
    return { token: open(app, panel, 'customer', c.id, store?.id), isNew: fresh, name: c.name };
  });
}

/* ------------------------------ admin password ------------------------------ */

const fails = new Map<string, { n: number; until: number }>();
export const needsSetup = (app: App) => app.admins.count() === 0;

/** Only on an empty database, and only with the code that the owner put on the server. */
export function setupAdmin(app: App, f: { code: string; name: string; email: string; password: string }) {
  if (!needsSetup(app)) throw new AppError('The first login is already made', 403);
  if (app.cfg.setupCode.length < 8) throw new AppError('The setup code is not on the server yet', 503);
  guard('setup', () => sameText(f.code, app.cfg.setupCode), 'Wrong setup code');
  return app.sql.tx(() => {
    const a = app.admins.insert({ id: app.sql.nextId('AD'), email: f.email, name: f.name, role: 'owner', pass: hashPassword(f.password), active: true, createdAt: nowIso() });
    app.log({ address: `admin:${a.id}`, name: a.name }, 'admin.setup', a.email);
    return { token: open(app, 'admin', 'admin', a.id), name: a.name, email: a.email };
  });
}
export function loginAdmin(app: App, email: string, password: string) {
  const a = app.admins.one({ email });
  // Check a password in both cases, so the answer time does not tell which emails exist.
  guard(`admin:${email}`, () => checkPassword(password, a?.pass ?? DUMMY) && !!a?.active, 'Wrong email or password');
  app.log({ address: `admin:${a!.id}`, name: a!.name }, 'admin.login', a!.email);
  return { token: open(app, 'admin', 'admin', a!.id), name: a!.name, email: a!.email };
}
const DUMMY = hashPassword(randomToken());
/** Ten wrong tries lock that login for 15 minutes. */
function guard(key: string, check: () => boolean, message: string) {
  const f = fails.get(key); const now = Date.now();
  if (f && f.n >= 10 && f.until > now) throw new AppError('Too many wrong tries. Wait 15 minutes.', 429);
  if (check()) { fails.delete(key); return; }
  if (fails.size > 5000) fails.clear();
  fails.set(key, { n: f && f.until > now ? f.n + 1 : 1, until: now + 15 * 60_000 });
  throw new AppError(message, 401);
}

/* ------------------------------ who is calling ------------------------------ */

/** Reads the account again on every request, so a block or a role change works at once. */
export function whoIs(app: App, panel: Panel, token: string): Ctx {
  const s = token ? app.sessions.get(sha256(`${panel}.${token}`)) : undefined;
  const out = () => new AppError('Please log in again', 401);
  if (!s || s.expiresAt <= nowIso()) throw out();
  const base = { role: s.role, id: s.subject, storeId: s.storeId ?? '', perms: {}, name: '' };
  if (isNew(s.subject)) return { ...base, address: `${panel}:${s.subject}` };
  if (panel === 'admin') { const a = app.admins.get(s.subject); if (!a?.active) throw out(); return { ...base, address: `admin:${a.id}`, name: a.name, perms: ROLES[a.role]?.perms ?? {}, storeRole: a.role as never }; }
  if (panel === 'partner') { const p = app.partners.get(s.subject); if (!p) throw out(); return { ...base, address: `partner:${p.id}`, name: p.name }; }
  if (panel === 'rider') { const r = app.riders.get(s.subject); if (!r) throw out(); return { ...base, address: `rider:${r.id}`, name: r.name }; }
  if (panel === 'store') { const x = app.staff.get(s.subject); if (!x?.active || x.storeId !== s.storeId) throw out(); return { ...base, address: `store:${x.storeId}`, name: x.name, perms: STAFF_PERMS[x.role], storeRole: x.role }; }
  const c = app.customers.get(s.subject); if (!c || c.status === 'Blocked' || (panel === 'shop' ? c.tenant !== s.storeId : c.tenant !== AUTOZO)) throw out();
  return { ...base, address: `customer:${c.id}`, name: c.name };
}

export function switchStore(app: App, c: Ctx, token: string, slug: string) {
  const s = storeOf(app, slug); const me = app.staff.need(c.id); const x = app.staff.one({ storeId: s.id, phone: me.phone, active: true });
  if (!x) throw new AppError('Store not found', 404);
  const ses = app.sessions.get(sha256(`store.${token}`))!; ses.subject = x.id; ses.storeId = s.id; app.sessions.save(ses);
}
export function becomeAccount(app: App, panel: Panel, token: string, subject: string, storeId?: string) {
  const ses = app.sessions.get(sha256(`${panel}.${token}`))!; ses.subject = subject; ses.storeId = storeId; app.sessions.save(ses);
}
