/** Everything the screens can do. Each call goes to the server, which checks it again and sends back the saved state. */
import { otpSession, phoneCheck } from '../../../anshpath-panels/ui/phone-check';
import { kindOf, needsOtp, PROOF_RULES } from '../lib';
import type { BankAccount, CatalogItem, CategoryId, Order, PartnerProfile, ProofFile, QuoteInput } from '../types';
import { ORDER_FLOW } from '../types';
import { live, send, upload } from './db';
import { call, gps, placeByPincode, placeByPoint, PlaceFound, toast } from './live';

/* ---------------- Login: mobile number, OTP, then the place ---------------- */

export async function sendOtp(phone: string) {
  if (!/^[6-9]\d{9}$/.test(phone)) throw new Error('Enter a 10-digit mobile number');
  await phoneCheck(await call('/partner/auth/otp', { body: { phone } }), phone);
}

/** Returns true when this number has no business yet. */
export async function verifyOtp(phone: string, code: string): Promise<boolean> {
  const r = await call<{ token: string; isNew: boolean }>('/partner/auth/verify', { body: { phone, code, session: otpSession() } });
  await live.begin(r.token);
  return r.isNew;
}

/** The pincode where the phone is now. Undefined when GPS is off or not allowed. */
export async function placeFromGps(): Promise<PlaceFound | undefined> {
  const at = await gps();
  return at && placeByPoint(at).then((p) => ({ ...p, lat: at.lat, lng: at.lng })).catch(() => undefined);
}
export const lookupPincode = placeByPincode;

export const logout = () => live.logout();

export interface RegisterForm {
  phone: string;
  type: string;
  categories: CategoryId[];
  specialist: string;
  name: string;
  owner: string;
  gstin: string;
  pan: string;
  address: string;
  city: string;
  pincode: string;
  serviceRadiusKm: number;
  /** Document id to the uploaded file. */
  documents: Record<string, { id: string; name: string }>;
  bank: { holder: string; bank: string; account: string; ifsc: string; autoUpdate: boolean };
  at?: { lat: number; lng: number };
}

/** The business waits for the änshpäth team to check it. */
export async function register({ phone: _phone, documents, ...f }: RegisterForm) {
  const r = await call('/partner/register', { token: live.token(), body: { ...f, documents: Object.fromEntries(Object.entries(documents).map(([k, v]) => [k, v.id])) } });
  await live.begin(live.token()!, r.state);
}

/* ---------------- Profile ---------------- */

export const setOnline = (online: boolean) => send('setOnline', { online }, (d) => { if (d.partner) d.partner.online = online; });

export const updateProfile = (patch: Partial<Pick<PartnerProfile, 'serviceRadiusKm' | 'specialist' | 'address'>>) => send('updateProfile', patch);

/** New categories need approval; stopping one is instant. */
export const requestCategory = (id: CategoryId) => send('requestCategory', { id });
export const removeCategory = (id: CategoryId) => send('removeCategory', { id });

export async function uploadDocument(docId: string, file: File) {
  const f = await upload(file);
  if (f && (await send('uploadDocument', { docId, fileId: f.id })).ok) toast('Uploaded. We will check it soon.', 'ok');
}

/** A changed account is checked again before the next payout. */
export const updateBank = (b: Omit<BankAccount, 'accountLast4'> & { account: string }) => send('updateBank', { holder: b.holder, bank: b.bank, account: b.account, ifsc: b.ifsc, autoUpdate: b.autoUpdate });
export const setBankAutoUpdate = (on: boolean) => send('setBankAutoUpdate', { on }, (d) => { if (d.partner) d.partner.bank.autoUpdate = on; });

/* ---------------- Requests and quotes ---------------- */

export const sendQuote = (leadId: string, quote: QuoteInput) => send('sendQuote', { leadId, quote });
export const declineLead = (leadId: string, reason: string) => send('declineLead', { leadId, reason });

/* ---------------- Orders: category status engine ---------------- */

/** An änshpäth rider is asked or already on the job, so the partner has nothing to press. */
export const riderJob = (o: Order) => (o.job && !['Returned', 'Cancelled'].includes(o.job.status) ? o.job : undefined);

/** What stops the next step, in plain words (empty = ready). */
export function blockers(o: Order): string[] {
  const out: string[] = [];
  if (o.status !== 'OutForDelivery') return out;
  for (const r of PROOF_RULES[o.categoryId] ?? []) {
    if (!o.proofs.some((p) => p.kind === r.kind)) out.push(`Upload ${r.label.toLowerCase()}`);
  }
  if (o.categoryId === 'battery' && kindOf(o.categoryId, o) === 'product' && !o.oldBatteryPicked) out.push('Note the old battery pickup');
  if (needsOtp(o) && !o.otpChecked) out.push("Enter the customer's delivery OTP");
  return out;
}

/** The step after the current one for this order (towing skips payment before dispatch). */
export function nextStatus(o: Order): (typeof ORDER_FLOW)[number] | null {
  if (o.status === 'Cancelled' || o.status === 'Closed' || o.status === 'Completed') return null;
  if (o.status === 'PaymentPending') return null; // customer pays
  if (o.categoryId === 'towing' && o.status === 'Accepted') return 'Processing';
  if (o.status === 'Accepted') return null; // the customer is asked to pay right after accept
  if (riderJob(o)) return null; // the rider finishes it with the customer's OTP
  const i = ORDER_FLOW.indexOf(o.status);
  return ORDER_FLOW[i + 1];
}

export const advanceOrder = (orderId: string, opts: { selfDelivery?: boolean; note?: string } = {}) => send('advanceOrder', { orderId, ...opts });
/** Only before payment; after it, support cancels and refunds. */
export const cancelOrder = (orderId: string, reason: string) => send('cancelOrder', { orderId, reason });

/** '' when it matched, else what to tell the partner. Five wrong tries lock it on the server. */
export async function checkDeliveryOtp(orderId: string, code: string): Promise<string> {
  const r = await send<{ ok: boolean; left: number }>('checkDeliveryOtp', { orderId, code }, undefined, true);
  if (!r.ok) return r.error;
  const { ok, left } = r.result;
  if (ok) return '';
  if (!left) return 'OTP does not match. The order is now locked. Contact support to open it.';
  return `OTP does not match. ${left} ${left === 1 ? 'try' : 'tries'} left. Ask the customer to read it from the app.`;
}

export async function addProof(orderId: string, kind: ProofFile['kind'], file: File) {
  const f = await upload(file);
  if (f) await send('addProof', { orderId, kind, fileId: f.id });
}
export const setOldBatteryPicked = (orderId: string, v: boolean) => send('setOldBatteryPicked', { orderId, v }, (d) => { const o = d.orders.find((x) => x.id === orderId); if (o) o.oldBatteryPicked = v; });

/* ---------------- Products and services ---------------- */

export const saveCatalogItem = (item: CatalogItem) => send('saveCatalogItem', item);
export const setStock = (id: string, qty: number) => send('setStock', { id, qty: Math.max(0, qty) }, (d) => { const it = d.catalog.find((x) => x.id === id); if (it) it.stockQty = Math.max(0, qty); });
export const toggleCatalogItem = (id: string) => send('toggleCatalogItem', { id }, (d) => { const it = d.catalog.find((x) => x.id === id); if (it) it.active = !it.active; });

/* ---------------- Complaints, alerts, chat ---------------- */

export async function replyComplaint(id: string, note: string, file?: File) {
  const f = file && (await upload(file));
  if (file && !f) return { ok: false as const, error: 'The file could not be uploaded' };
  return send('replyComplaint', { id, note, fileId: f?.id });
}
export const markAlertRead = (id?: string) => send('markAlertRead', { id }, (d) => d.alerts.forEach((a) => { if (!id || a.id === id) a.read = true; }));

export async function openChat(orderId: string): Promise<string | undefined> {
  const r = await send<{ id: string }>('openChat', { orderId });
  return r.ok ? r.result.id : undefined;
}
export const sendMessage = (id: string, text: string) => send('sendMessage', { id, text: text.trim() }, (d) => { const c = d.conversations.find((x) => x.id === id); if (c) { c.messages.push({ from: 'me', text: text.trim(), at: new Date().toISOString() }); c.unread = 0; } });
export const markConversationRead = (id: string) => send('markConversationRead', { id }, (d) => { const c = d.conversations.find((x) => x.id === id); if (c) c.unread = 0; });
