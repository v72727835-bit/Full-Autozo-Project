/** The Super Admin's live copy of the platform, and the few helpers every page needs. */
import { call, createLive, toast } from './live';
import type { AdminDb, Section } from '../types';

const EMPTY: AdminDb = {
  me: { id: '', name: '', role: '', perms: {} }, roles: [], categories: [], vehicleMaster: [], customers: [], partners: [], riders: [], orders: [], payments: [], settlements: [], refunds: [], dues: [], inquiries: [], complaints: [], sent: [], inbox: [], alerts: [], whiteLabels: [], storeData: {}, plans: [],
  settings: { defaultGst: 18, minRadiusKm: 5, maxRadiusKm: 50, quoteExpiryHours: 24, riderPayPerDelivery: 0, riderPayPerKm: 0, deliveryFee: 0, commissionPercent: 0, commissionByCategory: {}, settleAfterDays: 2, supportPhone: '', supportEmail: '', maintenanceMode: false },
  integrations: { gatewayReady: false, firebaseReady: false, whatsappReady: false, vehicleReady: false, testNumbers: [] }, admins: [], audit: [], system: { startedAt: '', requests: 0, errors: 0, averageMs: 0, slowestMs: 0 },
};
const live = createLive<AdminDb>('admin', EMPTY, 'anshpath_admin_token');
export const { useDb, useStatus, refresh, logout, token } = live;

/** Sends one change. `done` is the short line shown when the server has saved it. */
export async function save<R = any>(action: string, input: object = {}, done?: string) {
  const r = await live.send<R>(action, input);
  if (r.ok && done) toast(done, 'ok');
  return r;
}
/** Same change for several ticked rows. Stops at the first one the server refuses. */
export async function saveAll(action: string, inputs: object[], done: string) {
  let n = 0;
  for (const i of inputs) { if (!(await live.send(action, i)).ok) break; n++; }
  if (n) toast(`${done}: ${n} of ${inputs.length}`, 'ok');
}
export const canSee = (db: AdminDb, s: Section) => !!db.me.perms[s];
export const canEdit = (db: AdminDb, s: Section) => db.me.perms[s] === 'edit';
export const categoryName = (id: string) => live.getDb().categories.find((c) => c.id === id)?.name ?? id.replace(/_/g, ' ').replace(/^./, (x) => x.toUpperCase());

export async function login(email: string, password: string) { const r = await call<{ token: string }>('/admin/auth/login', { body: { email, password } }); await live.begin(r.token); }
export async function setup(f: { code: string; name: string; email: string; password: string }) { const r = await call<{ token: string }>('/admin/auth/setup', { body: f }); await live.begin(r.token); }
/** True until the owner has made the first login on a new server. */
export const needsSetup = () => call<{ setup: boolean }>('/health').then((r) => r.setup);
