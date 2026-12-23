import type { FlowStep, JobStatus } from './types';

export const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');

/** Times always show in India time, whatever the phone or server clock is set to. */
const TZ = 'Asia/Kolkata';

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true, timeZone: TZ });

export const date = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: TZ });

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: TZ });

export const now = () => Date.now();

export function timeAgo(iso: string) {
  const mins = Math.round((now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.floor(h / 24)} d ago`;
}

export function timeLeft(iso: string) {
  const secs = Math.round((new Date(iso).getTime() - now()) / 1000);
  if (secs <= 0) return 'expired';
  if (secs < 60) return `${secs}s left`;
  return `${Math.floor(secs / 60)} min ${secs % 60}s left`;
}

const dayKey = (t: number | string) => new Date(t).toLocaleDateString('en-IN', { timeZone: TZ });
export const isToday = (iso: string) => dayKey(iso) === dayKey(now());

/** Rough ride time for a city bike at about 22 km/h. */
export const rideMins = (km: number) => Math.max(3, Math.round((km / 22) * 60));

export type Tone = 'green' | 'amber' | 'red' | 'violet' | 'blue' | 'grey' | 'mint';

export const toneFor = (s: string): Tone => {
  switch (s) {
    case 'Verified': case 'Settled': case 'Delivered': case 'Online':
      return 'green';
    case 'Pending': case 'Uploaded': case 'AtPickup': case 'AtDrop':
      return 'amber';
    case 'Rejected': case 'Missing': case 'Returned': case 'Missed': case 'Declined': case 'Cancelled':
      return 'red';
    case 'Offered':
      return 'mint';
    case 'Accepted':
      return 'violet';
    case 'PickedUp':
      return 'blue';
    default:
      return 'grey';
  }
};

/** What each rider step is called on screen. */
export const STEP_LABEL: Record<JobStatus, string> = {
  Offered: 'New job',
  Accepted: 'Going to shop',
  AtPickup: 'At shop',
  PickedUp: 'On the way',
  AtDrop: 'At customer',
  Delivered: 'Delivered',
  Returned: 'Returned to shop',
  Missed: 'Missed',
  Declined: 'Declined',
  Cancelled: 'Cancelled',
};

/** Button text for the rider's next step. */
export const NEXT_ACTION: Partial<Record<FlowStep, string>> = {
  Accepted: 'Reached the shop',
  AtPickup: 'Parcel picked up',
  PickedUp: 'Reached the customer',
  AtDrop: 'Mark delivered',
};

/** What the customer and shop see for each rider step (category status engine). */
export const ORDER_SEES: Partial<Record<JobStatus, string>> = {
  Accepted: 'Packing, rider assigned',
  AtPickup: 'Packing, rider at shop',
  PickedUp: 'Out for delivery',
  AtDrop: 'Out for delivery, rider at door',
  Delivered: 'Delivered',
  Returned: 'Delivery failed, back at shop',
};

export const LABEL: Record<string, string> = {
  upi: 'UPI (paid)',
  card: 'Card (paid)',
  netbanking: 'Net banking (paid)',
  online: 'Online (paid)',
  cod: 'Pay on delivery',
  AtPickup: 'At shop',
  AtDrop: 'At customer',
  PickedUp: 'On the way',
};

/** Opens Google Maps navigation on the rider's phone. */
export const mapLink = (address: string, area: string, pincode: string) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${address}, ${area} ${pincode}`)}`;

/** "1 order", "2 orders". */
export const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
