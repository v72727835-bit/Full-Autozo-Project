/** Everything the screens can do. Each call goes to the server, which checks it again and sends back the saved state. */
import { otpSession, phoneCheck } from '../../../anshpath-panels/ui/phone-check';
import { useEffect, useState } from 'react';
import type { DeliveryJob, JobStatus, VehicleType } from '../types';
import { JOB_FLOW } from '../types';
import { getDb, live, send, upload } from './db';
import { call, gps, placeByPincode, placeByPoint, PlaceFound, toast } from './live';

/* ---------------- Login: mobile number, OTP, then the place ---------------- */

export async function sendOtp(phone: string) {
  if (!/^[6-9]\d{9}$/.test(phone)) throw new Error('Enter a 10-digit mobile number');
  await phoneCheck(await call('/rider/auth/otp', { body: { phone } }), phone);
}

/** Returns true when this number is not registered yet. */
export async function verifyOtp(phone: string, code: string): Promise<boolean> {
  const r = await call<{ token: string; isNew: boolean }>('/rider/auth/verify', { body: { phone, code, session: otpSession() } });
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
  name: string;
  vehicleType: VehicleType;
  vehicleModel: string;
  plate: string;
  baseArea: string;
  city: string;
  pincode: string;
  serviceRadiusKm: number;
  /** Document id to the uploaded file. */
  documents: Record<string, { id: string; name: string }>;
  bank: { holder: string; bank: string; account: string; ifsc: string; autoUpdate: boolean };
  at?: { lat: number; lng: number };
}

/** The rider waits for the team to check the documents. */
export async function register({ documents, ...f }: RegisterForm) {
  const r = await call('/rider/register', { token: live.token(), body: { ...f, documents: Object.fromEntries(Object.entries(documents).map(([k, v]) => [k, v.id])) } });
  await live.begin(live.token()!, r.state);
}

/* ---------------- Profile ---------------- */

export const setOnline = (v: boolean) => send('setOnline', { v }, (d) => { if (d.rider) d.rider.online = v; });

let radiusTimer: number | undefined;
/** The slider moves at once; the server hears only where it stops. */
export function setRadius(km: number, done?: () => void) {
  clearTimeout(radiusTimer);
  radiusTimer = window.setTimeout(() => void send('setRadius', { km }).then(done), 500);
}
export const updateVehicle = (v: { type: VehicleType; model: string; plate: string }) => send('updateVehicle', v);
export async function uploadDocument(id: string, file: File) {
  const f = await upload(file);
  if (f && (await send('uploadDocument', { id, fileId: f.id })).ok) toast('Uploaded. We will check it soon.', 'ok');
}
export const updateBank = (b: { holder: string; bank: string; account: string; ifsc: string; autoUpdate: boolean }) => send('updateBank', b);
export const setBankAutoUpdate = (v: boolean) => send('setBankAutoUpdate', { v }, (d) => { if (d.rider) d.rider.bank.autoUpdate = v; });

/* ---------------- Live location ---------------- */

export type Sharing = 'off' | 'waiting' | 'on' | 'blocked';
/** Sends the phone's GPS point every 20 seconds while the rider is online or on a job. */
export function useShareLocation(on: boolean): Sharing {
  const [state, setState] = useState<Sharing>(on ? share.state : 'off');
  useEffect(() => {
    if (!on) { setState('off'); return undefined; }
    setState(share.state);
    share.listeners.add(setState);
    if (share.listeners.size === 1) startSharing();
    return () => { share.listeners.delete(setState); if (!share.listeners.size) stopSharing(); };
  }, [on]);
  return state;
}

/** One watcher for the whole page, however many places show its state. */
const share = { state: 'waiting' as Sharing, listeners: new Set<(s: Sharing) => void>(), watch: 0, timer: 0, at: undefined as { lat: number; lng: number } | undefined, sent: 0 };
const tell = (s: Sharing) => { share.state = s; share.listeners.forEach((f) => f(s)); };
const post = (gap: number) => {
  if (!share.at || Date.now() - share.sent < gap) return;
  share.sent = Date.now();
  void send('setLocation', share.at, undefined, true);
};
function startSharing() {
  if (!navigator.geolocation) return tell('blocked');
  tell('waiting');
  share.watch = navigator.geolocation.watchPosition((p) => {
    share.at = { lat: p.coords.latitude, lng: p.coords.longitude };
    tell('on');
    post(20_000);
  }, (e) => tell(e.code === e.PERMISSION_DENIED ? 'blocked' : 'waiting'), { enableHighAccuracy: true, maximumAge: 10_000 });
  // The phone reports only movement. A rider who waits must still count as here.
  share.timer = window.setInterval(() => post(60_000), 15_000);
}
function stopSharing() {
  navigator.geolocation?.clearWatch(share.watch);
  window.clearInterval(share.timer);
  share.state = 'waiting'; share.at = undefined;
}

/* ---------------- Jobs ---------------- */

export const isActive = (j: DeliveryJob) => (JOB_FLOW as readonly string[]).includes(j.status) && j.status !== 'Delivered';

/** Offers the rider can see: the server sends only the ones inside the work area. */
export function visibleOffers(db = getDb()) {
  const r = db.rider;
  if (!r || r.verification !== 'Verified' || !r.online) return [];
  return db.jobs.filter((j) => j.status === 'Offered');
}

/** One delivery at a time. The first rider to accept gets the job. */
export const acceptOffer = (id: string) => send('acceptOffer', { id });
export const declineOffer = (id: string, reason: string) => send('declineOffer', { id, reason });

/** What the rider must do before the next step. */
export function blockers(j: DeliveryJob): string[] {
  const out: string[] = [];
  if (j.status === 'AtDrop') {
    if (!j.otpChecked) out.push('Enter the delivery OTP from the customer');
    if (j.codAmount > 0 && !j.cashCollected) out.push(`Collect ₹${j.codAmount.toLocaleString('en-IN')} cash`);
    if (j.oldBatteryPickup && !j.oldBatteryPicked) out.push('Take the old battery from the customer');
  }
  return out;
}

export function nextStep(j: DeliveryJob): JobStatus | null {
  const i = JOB_FLOW.indexOf(j.status as never);
  if (i < 0 || i >= JOB_FLOW.length - 1) return null;
  return JOB_FLOW[i + 1];
}

/** Also moves the order, so the customer and the shop see the new step. */
export const advanceJob = (id: string) => send('advanceJob', { id });

/** '' when it matched, else what to tell the rider. Five wrong tries lock it on the server. */
export async function checkDeliveryOtp(id: string, code: string): Promise<string> {
  const r = await send<{ ok: boolean; left: number }>('checkDeliveryOtp', { id, code }, undefined, true);
  if (!r.ok) return r.error;
  const { ok, left } = r.result;
  if (ok) return '';
  if (!left) return 'OTP does not match. The order is now locked. Contact support to open it.';
  return `OTP does not match. ${left} ${left === 1 ? 'try' : 'tries'} left. Ask the customer to read it from the app.`;
}
export const setCashCollected = (id: string, v: boolean) => send('setCashCollected', { id, v }, (d) => { const j = d.jobs.find((x) => x.id === id); if (j) j.cashCollected = v; });
export const setOldBatteryPicked = (id: string, v: boolean) => send('setOldBatteryPicked', { id, v }, (d) => { const j = d.jobs.find((x) => x.id === id); if (j) j.oldBatteryPicked = v; });
/** Customer not reachable etc.: the parcel goes back to the shop. */
export const returnJob = (id: string, reason: string) => send('returnJob', { id, reason });
/** Before pickup the rider can hand the job back; it goes to the next rider. */
export const releaseJob = (id: string, reason: string) => send('releaseJob', { id, reason });

/* ---------------- Alerts and chat ---------------- */

export const markAlertRead = (id?: string) => send('markAlertRead', { id }, (d) => d.alerts.forEach((a) => { if (!id || a.id === id) a.read = true; }));
export const chatFor = (jobId: string, withWho: 'customer' | 'shop') => getDb().conversations.find((c) => c.jobId === jobId && (c.with === 'customer') === (withWho === 'customer'))?.id;
export const sendMessage = (id: string, text: string) => send('sendMessage', { id, text: text.trim() }, (d) => { const c = d.conversations.find((x) => x.id === id); if (c) { c.messages.push({ from: 'me', text: text.trim(), at: new Date().toISOString() }); c.unread = 0; } });
export const markConversationRead = (id: string) => send('markConversationRead', { id }, (d) => { const c = d.conversations.find((x) => x.id === id); if (c) c.unread = 0; });
