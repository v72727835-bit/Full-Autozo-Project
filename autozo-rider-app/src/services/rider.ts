/** Everything the screens can do. The server checks each call again. */
import { useStore } from '../store';
import type { Draft } from '../store';
import { JOB_FLOW } from '../types';
import type {
  Conversation,
  DeliveryJob,
  FlowStep,
  RiderState,
  RiderVehicle,
} from '../types';
import { formatINR } from '../utils/format';
import { post, uploadPhoto } from './api';
import { begin, send } from './session';
import { phoneCheck } from './phoneCheck';
import { toast } from './toast';

/* ---------------- login ---------------- */

/** What Firebase gave for the last OTP. The server needs it together with the code. */
let otpSession: string | undefined;

/** Firebase sends the code. Test numbers have a fixed one, so there is nothing to open. */
export async function sendOtp(phone: string) {
  otpSession = undefined;
  const r = await post<{ check?: string }>('/rider/auth/otp', { phone });
  if (r.check) otpSession = await phoneCheck(r.check, phone);
}

export async function verifyOtp(phone: string, code: string) {
  const r = await post<{ token: string }>('/rider/auth/verify', {
    phone,
    code,
    session: otpSession,
  });
  await begin(r.token);
}

export interface BankForm {
  holder: string;
  bank: string;
  account: string;
  ifsc: string;
  autoUpdate: boolean;
}

/** After this the rider waits until the team has checked the documents. */
export async function register(d: Draft, bank: BankForm) {
  const { token } = useStore.getState();
  const { atPincode, at, documents, ...rest } = d;
  await post(
    '/rider/register',
    {
      ...rest,
      // The GPS point counts only while the pincode is still the one found there.
      at: atPincode === d.pincode ? at : undefined,
      documents: Object.fromEntries(
        Object.entries(documents).map(([k, v]) => [k, v.id]),
      ),
      bank,
    },
    token,
  );
  await begin(token!);
}

/* ---------------- profile ---------------- */

const withRider = (
  d: RiderState,
  change: Partial<NonNullable<RiderState['rider']>>,
): RiderState => ({ ...d, rider: d.rider && { ...d.rider, ...change } });

/** Not painted early: the location service may start only when the server knows about it. */
export const setOnline = (v: boolean) => send('setOnline', { v });
export const setRadius = (km: number) =>
  send('setRadius', { km }, d => withRider(d, { serviceRadiusKm: km }));
export const updateVehicle = (v: RiderVehicle) => send('updateVehicle', v);
export const updateBank = (b: BankForm) => send('updateBank', b);
export const setBankAutoUpdate = (v: boolean) =>
  send('setBankAutoUpdate', { v }, d =>
    withRider(d, d.rider ? { bank: { ...d.rider.bank, autoUpdate: v } } : {}),
  );

export async function upload(uri: string, name: string) {
  try {
    return await uploadPhoto(uri, name, useStore.getState().token!);
  } catch (e) {
    toast((e as Error).message);
    return undefined;
  }
}
export async function uploadDocument(id: string, uri: string, name: string) {
  const f = await upload(uri, name);
  if (f && (await send('uploadDocument', { id, fileId: f.id })).ok)
    toast('Uploaded. We will check it soon.', 'ok');
}

/* ---------------- jobs ---------------- */

export const isActive = (j: DeliveryJob) =>
  j.status !== 'Delivered' && JOB_FLOW.includes(j.status as FlowStep);

/** The server sends only offers inside the work area, and only while the rider is online. */
export const isOffer = (j: DeliveryJob) => j.status === 'Offered';

export const acceptOffer = (id: string) => send('acceptOffer', { id });
export const declineOffer = (id: string, reason: string) =>
  send('declineOffer', { id, reason });
export const advanceJob = (id: string) => send('advanceJob', { id });
export const returnJob = (id: string, reason: string) =>
  send('returnJob', { id, reason });
/** Before pickup the rider can hand the job back; it goes to the next rider. */
export const releaseJob = (id: string, reason: string) =>
  send('releaseJob', { id, reason });

/** '' when the code is right. */
export async function checkDeliveryOtp(id: string, code: string) {
  const r = await send<{ ok: boolean }>('checkDeliveryOtp', { id, code });
  if (!r.ok) return r.error;
  return r.result.ok ? '' : 'Wrong OTP. Ask the customer again.';
}

const withJob = (
  d: RiderState,
  id: string,
  change: Partial<DeliveryJob>,
): RiderState => ({
  ...d,
  jobs: d.jobs.map(j => (j.id === id ? { ...j, ...change } : j)),
});
export const setCashCollected = (id: string, v: boolean) =>
  send('setCashCollected', { id, v }, d =>
    withJob(d, id, { cashCollected: v }),
  );
export const setOldBatteryPicked = (id: string, v: boolean) =>
  send('setOldBatteryPicked', { id, v }, d =>
    withJob(d, id, { oldBatteryPicked: v }),
  );

export interface Todo {
  text: string;
  amount?: string;
}
/** What the rider must still do at the door before the job can be closed. */
export function blockers(j: DeliveryJob): Todo[] {
  if (j.status !== 'AtDrop') return [];
  const out: Todo[] = [];
  if (!j.otpChecked) out.push({ text: 'Enter the OTP from the customer' });
  if (j.codAmount > 0 && !j.cashCollected)
    out.push({ text: 'Collect {amount} cash', amount: formatINR(j.codAmount) });
  if (j.oldBatteryPickup && !j.oldBatteryPicked)
    out.push({ text: 'Take the old battery from the customer' });
  return out;
}

/* ---------------- alerts and chat ---------------- */

export const markAlertRead = (id?: string) =>
  send('markAlertRead', { id }, d => ({
    ...d,
    alerts: d.alerts.map(a => (!id || a.id === id ? { ...a, read: true } : a)),
  }));

const withChat = (
  d: RiderState,
  id: string,
  change: (c: Conversation) => Conversation,
): RiderState => ({
  ...d,
  conversations: d.conversations.map(c => (c.id === id ? change(c) : c)),
});
export const sendMessage = (id: string, text: string) =>
  send('sendMessage', { id, text }, d =>
    withChat(d, id, c => ({
      ...c,
      unread: 0,
      messages: [
        ...c.messages,
        { from: 'me', text, at: new Date().toISOString() },
      ],
    })),
  );
export const markConversationRead = (id: string) =>
  send('markConversationRead', { id }, d =>
    withChat(d, id, c => ({ ...c, unread: 0 })),
  );
export const chatFor = (
  d: RiderState,
  jobId: string,
  who: 'customer' | 'shop',
) =>
  d.conversations.find(
    c => c.jobId === jobId && (c.with === 'customer') === (who === 'customer'),
  )?.id;

export const unreadCount = (d: RiderState) =>
  d.alerts.filter(a => !a.read).length +
  d.conversations.reduce((n, c) => n + c.unread, 0);
