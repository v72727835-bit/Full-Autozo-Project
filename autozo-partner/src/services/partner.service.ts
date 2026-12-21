/**
 * Everything screens can do. Today it works on the in-memory demo db; each
 * function names the backend route it will call (see ENDPOINTS in api.ts).
 */
import { DEMO_PARTNERS, baseDocuments } from '../mocks/data';
import { kindOf, needsOtp, now, PROOF_RULES } from '../lib';
import type { BankAccount, CatalogItem, CategoryId, Order, OrderEvent, PartnerProfile, ProofFile, QuoteInput } from '../types';
import { ORDER_FLOW } from '../types';
import { getDb, loadPartner, mutate } from './db';

export const DEMO_OTP = '123456';
const SESSION = 'azbp_session';
const nowIso = () => new Date(now()).toISOString();
const wait = (ms = 450) => new Promise((r) => setTimeout(r, ms));

/* ---------------- Login: mobile number + OTP + GPS pincode ---------------- */

/** POST /partner/auth/otp (Firebase phone auth in the real app). */
export async function sendOtp(phone: string) {
  if (!/^[6-9]\d{9}$/.test(phone)) throw new Error('Enter a 10-digit mobile number');
  await wait();
}

/** POST /partner/auth/verify. Returns the business for a known number, or null for a new partner. */
export async function verifyOtp(phone: string, otp: string): Promise<PartnerProfile | null> {
  await wait();
  if (otp !== DEMO_OTP) throw new Error('Wrong OTP. In the demo the OTP is 123456.');
  localStorage.setItem('azbp_token', `demo-${phone}`);
  const saved = localStorage.getItem(`azbp_new_${phone}`);
  if (saved) return JSON.parse(saved);
  return DEMO_PARTNERS.find((p) => p.phone === phone) ?? null;
}

/** Demo reverse-geocode: the real app calls the Google Geocoding API with the GPS point. */
export async function pincodeFromGps(): Promise<{ pincode: string; city: string; area: string; gps: boolean }> {
  const gps = await new Promise<boolean>((resolve) => {
    if (!navigator.geolocation) return resolve(false);
    navigator.geolocation.getCurrentPosition(() => resolve(true), () => resolve(false), { timeout: 4000 });
  });
  await wait(300);
  return { pincode: '221005', city: 'Varanasi', area: 'Lanka', gps };
}

export async function lookupPincode(pin: string) {
  await wait(250);
  const map: Record<string, string> = { '221': 'Varanasi', '231': 'Mirzapur / Sonbhadra', '211': 'Prayagraj', '226': 'Lucknow' };
  if (!/^\d{6}$/.test(pin)) throw new Error('Pincode has 6 digits');
  return { pincode: pin, city: map[pin.slice(0, 3)] ?? 'Uttar Pradesh', area: '' };
}

export function startSession(p: PartnerProfile, fresh = false) {
  localStorage.setItem(SESSION, JSON.stringify({ phone: p.phone, fresh }));
  loadPartner(p, fresh);
}

export function restoreSession() {
  const raw = localStorage.getItem(SESSION);
  if (!raw || !localStorage.getItem('azbp_token')) return;
  const { phone, fresh } = JSON.parse(raw) as { phone: string; fresh: boolean };
  const saved = localStorage.getItem(`azbp_new_${phone}`);
  const p = saved ? (JSON.parse(saved) as PartnerProfile) : DEMO_PARTNERS.find((x) => x.phone === phone);
  if (p) loadPartner(p, fresh);
}

export function logout() {
  localStorage.removeItem(SESSION);
  localStorage.removeItem('azbp_token');
  loadPartner(null);
}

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
  documents: Record<string, string>;
  bank: { holder: string; bank: string; account: string; ifsc: string; autoUpdate: boolean };
}

/** POST /partner/register. The business waits for Autozo admin to verify it. */
export async function register(f: RegisterForm): Promise<PartnerProfile> {
  await wait(700);
  const docs = baseDocuments(f.categories, false).map((d) => ({
    ...d,
    status: f.documents[d.id] ? ('Uploaded' as const) : ('Missing' as const),
    file: f.documents[d.id],
  }));
  const p: PartnerProfile = {
    id: `BP${300 + Math.floor(Math.random() * 600)}`,
    name: f.name.trim(),
    owner: f.owner.trim(),
    phone: f.phone,
    type: f.type,
    categories: f.categories,
    specialist: f.specialist.trim() || undefined,
    address: f.address.trim(),
    city: f.city,
    pincode: f.pincode,
    serviceRadiusKm: f.serviceRadiusKm,
    rating: 0,
    ratingCount: 0,
    verification: 'Pending',
    online: false,
    gstin: f.gstin.trim().toUpperCase() || undefined,
    pan: f.pan.trim().toUpperCase(),
    documents: docs,
    photoProofRequired: f.categories.includes('washing'),
    bank: { holder: f.bank.holder, bank: f.bank.bank, accountLast4: f.bank.account.slice(-4), ifsc: f.bank.ifsc.toUpperCase(), autoUpdate: f.bank.autoUpdate },
    joinedAt: nowIso(),
  };
  localStorage.setItem(`azbp_new_${f.phone}`, JSON.stringify(p));
  startSession(p, true);
  mutate((d) => {
    d.alerts.unshift({ id: 'AL-REG', type: 'admin', title: 'Registration received', body: 'Autozo team is checking your documents. You will get new requests once you are verified.', at: nowIso(), read: false });
  });
  return p;
}

/** Demo only: the Super Admin approves the business. */
export function demoApprove() {
  mutate((d) => {
    if (!d.partner) return;
    d.partner.verification = 'Verified';
    d.partner.online = true;
    d.partner.documents.forEach((x) => { if (x.status === 'Uploaded') x.status = 'Verified'; });
    d.alerts.unshift({ id: `AL-OK${Date.now()}`, type: 'admin', title: 'You are verified', body: 'Your business is live on Autozo. Turn on Online to get requests.', at: nowIso(), read: false });
  });
}

/* ---------------- Profile ---------------- */

/** PATCH /partner/me */
export function setOnline(online: boolean) {
  mutate((d) => { if (d.partner) d.partner.online = online; });
}

export function updateProfile(patch: Partial<Pick<PartnerProfile, 'serviceRadiusKm' | 'specialist' | 'address' | 'gstin'>>) {
  mutate((d) => { if (d.partner) Object.assign(d.partner, patch); });
}

/** New categories need Autozo admin approval; removing one is instant. */
export function requestCategory(id: CategoryId) {
  mutate((d) => {
    if (!d.partner) return;
    const pending = new Set(d.partner.pendingCategories ?? []);
    pending.add(id);
    d.partner.pendingCategories = [...pending];
  });
}

export function removeCategory(id: CategoryId) {
  mutate((d) => {
    if (!d.partner || d.partner.categories.length < 2) return;
    d.partner.categories = d.partner.categories.filter((c) => c !== id);
    d.partner.pendingCategories = (d.partner.pendingCategories ?? []).filter((c) => c !== id);
  });
}

/** POST /partner/me/documents (multipart). */
export function uploadDocument(docId: string, file: string) {
  mutate((d) => {
    const doc = d.partner?.documents.find((x) => x.id === docId);
    if (doc) { doc.file = file; doc.status = 'Uploaded'; }
  });
}

/** PUT /partner/me/bank. A changed account is checked again before the next payout. */
export function updateBank(b: Omit<BankAccount, 'accountLast4'> & { account: string }) {
  mutate((d) => {
    if (!d.partner) return;
    d.partner.bank = { holder: b.holder, bank: b.bank, accountLast4: b.account.slice(-4), ifsc: b.ifsc.toUpperCase(), autoUpdate: b.autoUpdate };
    d.alerts.unshift({ id: `AL-BK${Date.now()}`, type: 'payout', title: 'Bank account updated', body: `Payouts will go to ${b.bank} ••${b.account.slice(-4)} after Autozo checks it.`, at: nowIso(), read: false, link: '/earnings' });
  });
}

export function setBankAutoUpdate(on: boolean) {
  mutate((d) => { if (d.partner) d.partner.bank.autoUpdate = on; });
}

/* ---------------- Requests (inquiries) and quotes ---------------- */

/** POST /partner/leads/:id/quote */
export function sendQuote(leadId: string, q: QuoteInput) {
  mutate((d) => {
    const l = d.leads.find((x) => x.id === leadId);
    if (!l) return;
    l.status = 'Quoted';
    l.quote = { ...q, id: `QT${Math.floor(now() / 1000) % 100000}`, sentAt: nowIso() };
  });
}

export function declineLead(leadId: string, reason: string) {
  mutate((d) => {
    const l = d.leads.find((x) => x.id === leadId);
    if (l) { l.status = 'Declined'; l.declineReason = reason; }
  });
}

/** Demo only: the customer picks this partner's quote, which books an order. */
export function demoCustomerBooks(leadId: string) {
  mutate((d) => {
    const l = d.leads.find((x) => x.id === leadId);
    if (!l?.quote) return;
    const q = l.quote;
    const subtotal = q.price;
    const gst = Math.round(subtotal * 0.18);
    const id = `AZ${490000 + (Math.floor(now() / 1000) % 9000)}`;
    const order: Order = {
      id, leadId: l.id, customerName: l.customerName, customerPhone: '+91 98390 55120', categoryId: l.categoryId, vehicle: l.vehicle,
      items: l.items.map((name, i) => ({ name, qty: 1, price: i === 0 ? q.price : 0, partNumber: i === 0 ? q.partNumber : undefined, partBrand: i === 0 ? q.partBrand : undefined, partSource: i === 0 ? q.partSource : undefined })),
      subtotal, deliveryFee: q.deliveryFee, gst, total: subtotal + q.deliveryFee + gst, status: 'Received',
      timeline: [{ status: 'Received', at: nowIso(), by: 'customer', note: 'Customer booked your quote' }],
      paymentMethod: 'upi', deliveryOtp: String(1000 + (Math.floor(now() / 1000) % 9000)), otpChecked: false,
      address: `${l.area} ${l.pincode}`, proofs: [], createdAt: nowIso(),
    };
    l.status = 'Won';
    l.orderId = id;
    d.orders.unshift(order);
    d.alerts.unshift({ id: `AL-W${id}`, type: 'order', categoryId: l.categoryId, title: 'Your quote was booked', body: `${l.customerName} booked ${l.items[0]}. Accept the order.`, at: nowIso(), read: false, link: `/orders?open=${id}` });
  });
}

/* ---------------- Orders: category status engine ---------------- */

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
  if (o.status === 'Accepted') return null; // system asks for payment right after accept
  const i = ORDER_FLOW.indexOf(o.status);
  return ORDER_FLOW[i + 1];
}

/** PATCH /partner/orders/:id/status */
export function advanceOrder(orderId: string, opts: { selfDelivery?: boolean; note?: string } = {}) {
  const o = getDb().orders.find((x) => x.id === orderId);
  if (!o) return;
  const next = nextStatus(o);
  if (!next) return;
  if (blockers(o).length) throw new Error(blockers(o)[0]);
  mutate((d) => {
    const ord = d.orders.find((x) => x.id === orderId)!;
    const push = (status: Order['status'], by: OrderEvent['by'], note?: string) => {
      ord.status = status;
      ord.timeline.push({ status, at: nowIso(), by, note });
    };
    if (next === 'Accepted') {
      push('Accepted', 'partner', opts.note);
      if (ord.categoryId !== 'towing') push('PaymentPending', 'system', 'Customer asked to pay');
      return;
    }
    if (next === 'OutForDelivery' && kindOf(ord.categoryId, ord) === 'product') {
      if (opts.selfDelivery) push('OutForDelivery', 'partner', 'Delivering ourselves');
      else {
        ord.rider = { name: 'Ravi Yadav', phone: '+91 98390 11223', vehicle: 'Hero Splendor · UP65 4412' };
        push('OutForDelivery', 'rider', 'Autozo rider picked up');
      }
      return;
    }
    if (next === 'Completed') {
      push('Completed', 'partner', ord.categoryId === 'towing' ? 'Payment collected at drop' : opts.note);
      if (ord.paymentMethod === 'cod') return; // cash already collected at hand-over
      const pending = d.settlements.find((s) => s.status === 'Pending');
      const add = ord.subtotal + ord.gst;
      if (pending) { pending.orderIds.push(ord.id); pending.amount += add; }
      else d.settlements.unshift({ id: `ST${700 + d.settlements.length}`, orderIds: [ord.id], amount: add, status: 'Pending', dueOn: new Date(now() + 2 * 864e5).toISOString() });
      return;
    }
    push(next, 'partner', opts.note);
  });
}

/** Demo only: customer pays from the app. */
export function demoCustomerPays(orderId: string) {
  mutate((d) => {
    const o = d.orders.find((x) => x.id === orderId);
    if (!o || o.status !== 'PaymentPending') return;
    o.status = 'Paid';
    o.timeline.push({ status: 'Paid', at: nowIso(), by: 'customer', note: 'Paid by UPI' });
  });
}

/** Partner can cancel only before payment. */
export function cancelOrder(orderId: string, reason: string) {
  mutate((d) => {
    const o = d.orders.find((x) => x.id === orderId);
    if (!o || ORDER_FLOW.indexOf(o.status as never) >= ORDER_FLOW.indexOf('Paid')) return;
    o.status = 'Cancelled';
    o.timeline.push({ status: 'Cancelled', at: nowIso(), by: 'partner', note: reason });
  });
}

/** POST /partner/orders/:id/verify-otp */
export function checkDeliveryOtp(orderId: string, code: string) {
  const o = getDb().orders.find((x) => x.id === orderId);
  if (!o) return false;
  if (o.deliveryOtp !== code.trim()) return false;
  mutate((d) => { d.orders.find((x) => x.id === orderId)!.otpChecked = true; });
  return true;
}

/** POST /partner/orders/:id/proof */
export function addProof(orderId: string, kind: ProofFile['kind'], name: string) {
  mutate((d) => {
    const o = d.orders.find((x) => x.id === orderId);
    if (!o) return;
    o.proofs = o.proofs.filter((p) => p.kind !== kind);
    o.proofs.push({ kind, name, at: nowIso() });
  });
}

export function setOldBatteryPicked(orderId: string, v: boolean) {
  mutate((d) => { const o = d.orders.find((x) => x.id === orderId); if (o) o.oldBatteryPicked = v; });
}

/* ---------------- Catalogue ---------------- */

export function saveCatalogItem(item: CatalogItem) {
  mutate((d) => {
    const i = d.catalog.findIndex((x) => x.id === item.id);
    if (i >= 0) d.catalog[i] = item;
    else d.catalog.unshift({ ...item, id: `CT${Date.now() % 100000}` });
  });
}

export function setStock(id: string, qty: number) {
  mutate((d) => { const it = d.catalog.find((x) => x.id === id); if (it) it.stockQty = Math.max(0, qty); });
}

export function toggleCatalogItem(id: string) {
  mutate((d) => { const it = d.catalog.find((x) => x.id === id); if (it) it.active = !it.active; });
}

/* ---------------- Complaints, alerts, chat ---------------- */

export function replyComplaint(id: string, note: string, photo?: string) {
  mutate((d) => {
    const c = d.complaints.find((x) => x.id === id);
    if (!c) return;
    if (c.status === 'Open') c.status = 'InReview';
    c.updates.push({ status: c.status, at: nowIso(), note: photo ? `${note} (photo: ${photo})` : note, by: 'partner' });
  });
}

export function markAlertRead(id?: string) {
  mutate((d) => d.alerts.forEach((a) => { if (!id || a.id === id) a.read = true; }));
}

export function openChat(orderId: string): string {
  const db = getDb();
  const found = db.conversations.find((c) => c.orderId === orderId);
  if (found) return found.id;
  const o = db.orders.find((x) => x.id === orderId)!;
  const id = `CV-${orderId}`;
  mutate((d) => { d.conversations.unshift({ id, with: 'customer', title: o.customerName, orderId, messages: [], unread: 0 }); });
  return id;
}

export function sendMessage(convId: string, text: string) {
  mutate((d) => {
    const c = d.conversations.find((x) => x.id === convId);
    if (!c || !text.trim()) return;
    c.messages.push({ from: 'me', text: text.trim(), at: nowIso() });
    c.unread = 0;
  });
}

export function markConversationRead(convId: string) {
  mutate((d) => { const c = d.conversations.find((x) => x.id === convId); if (c) c.unread = 0; });
}
