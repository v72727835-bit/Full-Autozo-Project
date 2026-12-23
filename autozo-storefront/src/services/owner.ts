/** Owner side: the business and its staff. One login works for one store at a time. */
import { otpSession, phoneCheck } from '../../../anshpath-panels/ui/phone-check';
import { FLOW_STEPS } from '../lib';
import { call, createLive, toast } from './live';
import type { AccessEntry, Alert, Branch, CatalogItem, Category, Complaint, Conversation, Due, Order, OwnStore, Payment, Plan, Refund, Rider, Section, Settlement, Staff, StaffRole } from '../types';

export interface OwnerDb {
  me: { id: string; name: string; role: StaffRole; perms: Partial<Record<Section, 'edit' | 'view'>> } | null;
  store: OwnStore | null;
  stores: { slug: string; name: string }[];
  catalog: CatalogItem[]; orders: Order[]; staff: Staff[]; riders: Rider[]; alerts: Alert[]; conversations: Conversation[]; refunds: Refund[]; payments: Payment[];
  settlements: Settlement[]; riderPayouts: Settlement[]; dues: Due[]; plans: Plan[]; subscription: { planId?: string; renewsAt?: string; status: string }; complaints: Complaint[]; accessLog: AccessEntry[]; categories: Category[];
  /** The phone is proved but no store is opened with it yet. */
  isNew?: boolean; phone?: string;
}
const EMPTY: OwnerDb = { me: null, store: null, stores: [], catalog: [], orders: [], staff: [], riders: [], alerts: [], conversations: [], refunds: [], payments: [], settlements: [], riderPayouts: [], dues: [], plans: [], subscription: { status: 'None' }, complaints: [], accessLog: [], categories: [] };

export const owner = createLive<OwnerDb>('store', EMPTY, 'anshpath_store_token');
export const { send, upload, useStatus, refresh, logout } = owner;
/** Inside the owner panel the store and the login are always there. */
export const useOwner = () => owner.useDb() as OwnerDb & { store: OwnStore; me: NonNullable<OwnerDb['me']> };
export const useOwnerMaybe = owner.useDb;
export const canEdit = (db: OwnerDb, s: Section) => db.me?.perms[s] === 'edit';
export const canSee = (db: OwnerDb, s: Section) => !!db.me?.perms[s];

export const sendOtp = async (phone: string, slug?: string) => phoneCheck(await call('/store/auth/otp', { body: { phone, slug } }), phone);
export async function verifyOtp(phone: string, code: string, slug?: string) {
  const r = await call<{ token: string; isNew: boolean; stores?: { slug: string; name: string }[] }>('/store/auth/verify', { body: { phone, code, session: otpSession(), slug } });
  await owner.begin(r.token);
  return r;
}
export async function switchStore(slug: string) {
  try { await owner.begin(owner.token()!, await call('/store/auth/switch', { token: owner.token(), body: { slug } })); return true; } catch (e) { toast((e as Error).message); return false; }
}
export interface NewStore { name: string; owner: string; categories: string[]; address: string; city: string; pincode: string; serviceRadiusKm: number; at?: { lat: number; lng: number } }
export async function registerStore(f: NewStore) {
  const r = await call<{ state: OwnerDb }>('/store/register', { token: owner.token(), body: f });
  await owner.begin(owner.token()!, r.state);
  return r.state.store!.slug;
}

/** Sends a change and says so when it is saved. */
export async function save(action: string, input: object, done = 'Saved.') {
  const r = await send(action, input); if (r.ok && done) toast(done, 'ok'); return r;
}
export async function saveWithFile(action: string, input: Record<string, unknown>, key: string, file: File | undefined, done = 'Saved.') {
  if (file) { const f = await upload(file); if (!f) return { ok: false as const, error: '' }; input = { ...input, [key]: f.id }; }
  return save(action, input, done);
}

/** What still blocks the next step. The server checks the same things. */
export function blockers(store: OwnStore, o: Order): string[] {
  if (o.payment === 'online' && !o.paid) return ['Waiting for the customer to pay online'];
  const out: string[] = [];
  const has = (stage: string, type: string) => o.proofs.some((p) => p.stage === stage && p.type === type);
  if (o.flow === 'service' && store.categories.includes('washing')) {
    const stage = o.step === 1 ? 'before' : o.step === 2 ? 'after' : '';
    if (stage && !has(stage, 'photo')) out.push(`Upload a ${stage} photo`);
    if (stage && store.washProof === 'photo_video' && !has(stage, 'video')) out.push(`Upload a ${stage} video`);
  }
  if (o.flow === 'rto' && o.step === 0) { const m = o.docs.filter((d) => d.status === 'Missing').map((d) => d.name); if (m.length) out.push(`Customer still has to upload: ${m.join(', ')}`); }
  return out;
}

export interface Money { count: number; open: number; online: number; cash: number; tax: number; riderCost: number }
/** Counted from real orders. Online money counts only after the gateway confirmed it. */
export function moneySummary(all: Order[]): Money {
  const orders = all.filter((o) => !o.cancelled); const last = (o: Order) => o.step >= FLOW_STEPS[o.flow].length - 1; const sum = (l: Order[], f: (o: Order) => number) => l.reduce((s, o) => s + f(o), 0);
  return {
    count: orders.length, open: orders.filter((o) => !last(o)).length, online: sum(orders.filter((o) => o.payment === 'online' && o.paid), (o) => o.total), cash: sum(orders.filter((o) => o.payment === 'cod' && last(o)), (o) => o.total),
    tax: sum(orders.filter((o) => o.paid || last(o)), (o) => o.tax), riderCost: sum(orders.filter((o) => o.rider?.paidBy === 'business'), (o) => o.rider?.fee ?? 0),
  };
}
export const branchName = (s: OwnStore, id?: string) => s.branches.find((b: Branch) => b.id === id)?.name ?? 'Main shop';
export const ROLE_NAME: Record<StaffRole, string> = { owner: 'Owner', manager: 'Manager', orders: 'Order desk', accounts: 'Accounts' };
