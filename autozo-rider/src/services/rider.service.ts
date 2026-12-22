/**
 * Everything screens can do. Today it works on the in-memory demo db; each
 * function names the backend route it will call (see ENDPOINTS in api.ts).
 */
import { DEMO_RIDERS, baseDocuments, buildRiderData } from '../mocks/data';
import { now } from '../lib';
import type { DeliveryJob, JobEvent, JobStatus, RiderProfile, VehicleType } from '../types';
import { JOB_FLOW } from '../types';
import { getDb, loadRider, mutate } from './db';

export const DEMO_OTP = '123456';
const SESSION = 'azrd_session';
const nowIso = () => new Date(now()).toISOString();
const wait = (ms = 450) => new Promise((r) => setTimeout(r, ms));

/* ---------------- Login: mobile number + OTP + GPS pincode ---------------- */

/** POST /rider/auth/otp (Firebase phone auth in the real app). */
export async function sendOtp(phone: string) {
  if (!/^[6-9]\d{9}$/.test(phone)) throw new Error('Enter a 10-digit mobile number');
  await wait();
}

/** POST /rider/auth/verify. Returns the rider for a known number, or null for a new rider. */
export async function verifyOtp(phone: string, otp: string): Promise<RiderProfile | null> {
  await wait();
  if (otp !== DEMO_OTP) throw new Error('Wrong OTP. In the demo the OTP is 123456.');
  localStorage.setItem('azrd_token', `demo-${phone}`);
  const saved = localStorage.getItem(`azrd_new_${phone}`);
  if (saved) return JSON.parse(saved);
  return DEMO_RIDERS.find((r) => r.phone === phone) ?? null;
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

export function startSession(r: RiderProfile, fresh = false) {
  localStorage.setItem(SESSION, JSON.stringify({ phone: r.phone, fresh }));
  loadRider(r, fresh);
}

export function restoreSession() {
  const raw = localStorage.getItem(SESSION);
  if (!raw || !localStorage.getItem('azrd_token')) return;
  const { phone, fresh } = JSON.parse(raw) as { phone: string; fresh: boolean };
  const saved = localStorage.getItem(`azrd_new_${phone}`);
  const r = saved ? (JSON.parse(saved) as RiderProfile) : DEMO_RIDERS.find((x) => x.phone === phone);
  if (r) loadRider(r, fresh);
}

export function logout() {
  localStorage.removeItem(SESSION);
  localStorage.removeItem('azrd_token');
  loadRider(null);
}

export interface RegisterForm {
  phone: string;
  name: string;
  vehicleType: VehicleType;
  vehicleModel: string;
  plate: string;
  baseArea: string;
  city: string;
  pincode: string;
  serviceRadiusKm: number;
  documents: Record<string, string>;
  bank: { holder: string; bank: string; account: string; ifsc: string; autoUpdate: boolean };
}

/** POST /rider/register. The rider waits for Autozo admin to verify the documents. */
export async function register(f: RegisterForm): Promise<RiderProfile> {
  await wait(700);
  const r: RiderProfile = {
    id: `RD${400 + Math.floor(Math.random() * 500)}`,
    name: f.name.trim(),
    phone: f.phone,
    vehicle: { type: f.vehicleType, model: f.vehicleModel.trim(), plate: f.plate.trim().toUpperCase() },
    city: f.city,
    pincode: f.pincode,
    baseArea: f.baseArea.trim(),
    serviceRadiusKm: f.serviceRadiusKm,
    rating: 0,
    ratingCount: 0,
    verification: 'Pending',
    online: false,
    documents: baseDocuments(false).map((d) => ({ ...d, status: f.documents[d.id] ? 'Uploaded' : 'Missing', file: f.documents[d.id] })),
    bank: { holder: f.bank.holder, bank: f.bank.bank, accountLast4: f.bank.account.slice(-4), ifsc: f.bank.ifsc.toUpperCase(), autoUpdate: f.bank.autoUpdate },
    joinedAt: nowIso(),
  };
  localStorage.setItem(`azrd_new_${f.phone}`, JSON.stringify(r));
  startSession(r, true);
  return r;
}

/** Demo only: the Super Admin verifies the rider. New jobs then start coming. */
export function demoApprove() {
  mutate((d) => {
    if (!d.rider) return;
    d.rider.verification = 'Verified';
    d.rider.documents.forEach((x) => { if (x.status === 'Uploaded') x.status = 'Verified'; });
    // Demo: jobs near the rider start coming in.
    if (!d.jobs.length) d.jobs = buildRiderData(d.rider).jobs.filter((j) => j.status === 'Offered');
    d.alerts.unshift({ id: `AL-OK${Date.now()}`, type: 'account', title: 'You are verified', body: 'Turn on Online to start getting delivery jobs near you.', at: nowIso(), read: false });
  });
}

/* ---------------- Profile ---------------- */

/** PATCH /rider/me/online */
export function setOnline(v: boolean) {
  mutate((d) => { if (d.rider && d.rider.verification === 'Verified') d.rider.online = v; });
}

/** PATCH /rider/me (work area 5-50 km). */
export function setRadius(km: number) {
  mutate((d) => { if (d.rider) d.rider.serviceRadiusKm = Math.min(50, Math.max(5, km)); });
}

export function updateVehicle(v: { type: VehicleType; model: string; plate: string }) {
  mutate((d) => { if (d.rider) d.rider.vehicle = { ...v, plate: v.plate.toUpperCase() }; });
}

/** POST /rider/me/documents */
export function uploadDocument(id: string, file: string) {
  mutate((d) => {
    const doc = d.rider?.documents.find((x) => x.id === id);
    if (doc) { doc.file = file; doc.status = 'Uploaded'; }
  });
}

/** PUT /rider/me/bank */
export function updateBank(b: { holder: string; bank: string; account: string; ifsc: string; autoUpdate: boolean }) {
  mutate((d) => {
    if (!d.rider) return;
    d.rider.bank = { holder: b.holder.trim(), bank: b.bank.trim(), accountLast4: b.account.slice(-4), ifsc: b.ifsc.toUpperCase(), autoUpdate: b.autoUpdate };
  });
}

export function setBankAutoUpdate(v: boolean) {
  mutate((d) => { if (d.rider) d.rider.bank.autoUpdate = v; });
}

/* ---------------- Jobs ---------------- */

export const isActive = (j: DeliveryJob) => (JOB_FLOW as readonly string[]).includes(j.status) && j.status !== 'Delivered';

/** Offers the rider can see: online, verified, inside the work area. */
export function visibleOffers(db = getDb()) {
  const r = db.rider;
  if (!r || r.verification !== 'Verified' || !r.online) return [];
  return db.jobs.filter((j) => j.status === 'Offered' && j.toPickupKm <= r.serviceRadiusKm);
}

const push = (j: DeliveryJob, status: JobStatus, by: JobEvent['by'], note?: string) => {
  j.status = status;
  j.timeline.push({ status, at: nowIso(), by, note });
};

/** POST /rider/offers/:id/accept. One active job at a time. */
export function acceptOffer(id: string) {
  const db = getDb();
  if (db.jobs.some(isActive)) throw new Error('Finish your current delivery first.');
  mutate((d) => {
    const j = d.jobs.find((x) => x.id === id);
    if (!j || j.status !== 'Offered') return;
    push(j, 'Accepted', 'rider', 'You accepted. Shop told you are coming');
    // Other riders lose this offer; demo: the rest of the open offers stay.
    d.conversations.unshift(
      { id: `CV-C${j.id}`, with: 'customer', title: j.drop.name, jobId: j.id, messages: [], unread: 0 },
      { id: `CV-P${j.id}`, with: 'partner', title: j.pickup.name, jobId: j.id, messages: [], unread: 0 },
    );
  });
}

/** POST /rider/offers/:id/decline */
export function declineOffer(id: string, reason: string) {
  mutate((d) => {
    const j = d.jobs.find((x) => x.id === id);
    if (j && j.status === 'Offered') push(j, 'Declined', 'rider', reason);
  });
}

/** What the rider must do before the next step. */
export function blockers(j: DeliveryJob): string[] {
  const out: string[] = [];
  if (j.status === 'AtDrop') {
    if (!j.otpChecked) out.push('Enter the delivery OTP from the customer');
    if (j.paymentMethod === 'cod' && !j.cashCollected) out.push(`Collect ₹${j.codAmount.toLocaleString('en-IN')} cash`);
    if (j.oldBatteryPickup && !j.oldBatteryPicked) out.push('Take the old battery from the customer');
  }
  return out;
}

export function nextStep(j: DeliveryJob): JobStatus | null {
  const i = JOB_FLOW.indexOf(j.status as never);
  if (i < 0 || i >= JOB_FLOW.length - 1) return null;
  return JOB_FLOW[i + 1];
}

/** PATCH /rider/jobs/:id/status. Also moves the partner order and alerts the customer. */
export function advanceJob(id: string) {
  const j = getDb().jobs.find((x) => x.id === id);
  if (!j) return;
  const next = nextStep(j);
  if (!next) return;
  const b = blockers(j);
  if (b.length) throw new Error(b.join('. '));
  mutate((d) => {
    const x = d.jobs.find((y) => y.id === id)!;
    const notes: Record<string, string> = {
      AtPickup: 'Reached the shop',
      PickedUp: 'Parcel picked up. Customer sees "Out for delivery" and your live location',
      AtDrop: 'Reached the customer. Customer told you are at the door',
      Delivered: 'Delivery OTP matched. Order delivered',
    };
    push(x, next, 'rider', notes[next]);
    if (next === 'Delivered') {
      x.deliveredAt = nowIso();
      const pending = d.settlements.find((s) => s.status === 'Pending');
      if (pending) { pending.jobIds.push(x.id); pending.amount += x.fee; }
      else d.settlements.unshift({ id: `SR${900 + d.settlements.length}`, jobIds: [x.id], amount: x.fee, status: 'Pending', dueOn: new Date(now() + 864e5).toISOString() });
      d.alerts.unshift({ id: `AL-D${x.id}`, type: 'delivery', title: `Delivered ${x.orderId}`, body: `₹${x.fee} added to your next payout.`, at: nowIso(), read: false, link: `/jobs/${x.id}` });
    }
  });
}

/** POST /rider/jobs/:id/verify-otp */
export function checkDeliveryOtp(id: string, code: string) {
  const j = getDb().jobs.find((x) => x.id === id);
  if (!j || j.deliveryOtp !== code.trim()) return false;
  mutate((d) => { d.jobs.find((x) => x.id === id)!.otpChecked = true; });
  return true;
}

export function setCashCollected(id: string, v: boolean) {
  mutate((d) => { const j = d.jobs.find((x) => x.id === id); if (j) j.cashCollected = v; });
}

export function setOldBatteryPicked(id: string, v: boolean) {
  mutate((d) => { const j = d.jobs.find((x) => x.id === id); if (j) j.oldBatteryPicked = v; });
}

/** POST /rider/jobs/:id/return. Customer not reachable etc.: parcel goes back to the shop. */
export function returnJob(id: string, reason: string) {
  mutate((d) => {
    const j = d.jobs.find((x) => x.id === id);
    if (!j || !isActive(j)) return;
    j.returnReason = reason;
    push(j, 'Returned', 'rider', `Could not deliver: ${reason}. Parcel back to the shop`);
  });
}

/** Before pickup the rider can hand the job back; Autozo offers it to the next rider. */
export function releaseJob(id: string, reason: string) {
  mutate((d) => {
    const j = d.jobs.find((x) => x.id === id);
    if (!j || !['Accepted', 'AtPickup'].includes(j.status)) return;
    push(j, 'Declined', 'rider', `Handed back before pickup: ${reason}`);
  });
}

/* ---------------- Alerts and chat ---------------- */

export function markAlertRead(id?: string) {
  mutate((d) => d.alerts.forEach((a) => { if (!id || a.id === id) a.read = true; }));
}

export function chatFor(jobId: string, withWho: 'customer' | 'partner'): string | undefined {
  return getDb().conversations.find((c) => c.jobId === jobId && c.with === withWho)?.id;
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
