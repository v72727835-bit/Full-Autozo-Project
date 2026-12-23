import type { CSSProperties } from 'react';
import type { FlowKind, Order, Store } from './types';

export const inr = (n: number) => (n < 0 ? '−₹' : '₹') + Math.abs(Math.round(n)).toLocaleString('en-IN');

/** Times always show in India time, whatever the phone or server clock is set to. */
const TZ = 'Asia/Kolkata';

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true, timeZone: TZ });

export const date = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: TZ });

export function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.floor(h / 24)} d ago`;
}

export function duration(mins: number) {
  if (mins < 60) return `${mins} min`;
  if (mins < 60 * 24) return `${Math.round((mins / 60) * 10) / 10} h`.replace('.0 h', ' h');
  return `${Math.round(mins / 60 / 24)} days`;
}

/** Straight-line distance in km between two points. */
export function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(x)) * 10) / 10;
}

/** Rider / fitter charge for one trip from the store. */
export const deliveryFee = (s: Pick<Store, 'deliveryBase' | 'deliveryPerKm'>, distanceKm: number) => (s.deliveryBase || s.deliveryPerKm ? Math.round(s.deliveryBase + s.deliveryPerKm * distanceKm) : 0);

/** Status engine: the steps each kind of order goes through. */
export const FLOW_STEPS: Record<FlowKind, string[]> = {
  delivery: ['Order placed', 'Accepted', 'Packed', 'Out for delivery', 'Delivered'],
  service: ['Booked', 'Confirmed', 'Work started', 'Ready', 'Completed'],
  rto: ['Applied', 'Documents checked', 'Filed at RTO', 'Completed'],
};

/** Button text for the store's next step. */
export const NEXT_STEP: Record<FlowKind, string[]> = {
  delivery: ['Accept order', 'Mark packed', 'Send it out', 'Confirm delivery'],
  service: ['Confirm booking', 'Start work', 'Mark ready', 'Mark completed'],
  rto: ['Documents OK', 'Filed at RTO', 'Mark completed'],
};

export const stepLabel = (o: Order) => (o.cancelled ? 'Cancelled' : FLOW_STEPS[o.flow][o.step]);
export const isDone = (o: Order) => o.cancelled || o.step >= FLOW_STEPS[o.flow].length - 1;

export type Tone = 'green' | 'amber' | 'red' | 'violet' | 'blue' | 'grey' | 'mint';

export function toneForOrder(o: Order): Tone {
  if (o.cancelled) return 'red';
  if (isDone(o)) return 'green';
  if (o.step === 0) return 'amber';
  return 'blue';
}

export const toneFor = (s: string): Tone => {
  switch (s) {
    case 'Live': case 'Verified': case 'Connected': case 'Completed': case 'Delivered': case 'Resolved': case 'Refunded': case 'Success': case 'Settled': case 'Paid': case 'Active': return 'green';
    case 'Setup': case 'Review': case 'Uploaded': case 'Pending': case 'InReview': case 'Requested': case 'Processing': case 'Due': case 'Waiting': return 'amber';
    case 'Paused': case 'Missing': case 'Rejected': case 'Cancelled': case 'Open': case 'Failed': case 'Blocked': return 'red';
    default: return 'grey';
  }
};

export const LABEL: Record<string, string> = { InReview: 'In review', Success: 'Paid', Blocked: 'Switched off', Missing: 'Not uploaded' };

/** White on the brand colour where that is easy to read (WCAG contrast 4.5), otherwise near-black. */
export function onColor(hex: string) {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) >= 4.5 ? '#ffffff' : '#0b0b12';
}

/** CSS variables that paint one store in its own colour. */
export function brandVars(s: Pick<Store, 'logoColor'>): CSSProperties {
  return { ['--brand' as string]: s.logoColor, ['--on-brand' as string]: onColor(s.logoColor) } as CSSProperties;
}

export const normPlate = (p: string) => p.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Next bookable times: today from one hour ahead, then two more days. */
export function nextSlots(from = new Date()) {
  const out: { day: string; time: string; label: string }[] = [];
  const india = new Date(from.toLocaleString('en-US', { timeZone: TZ }));
  for (let d = 0; d < 3; d++) {
    for (const h of [9, 11, 13, 15, 17]) {
      const t = new Date(india.getFullYear(), india.getMonth(), india.getDate() + d, h);
      if (t.getTime() < india.getTime() + 3600_000) continue;
      const day = d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : t.toLocaleDateString('en-IN', { weekday: 'long' });
      const time = `${h % 12 || 12}:00 ${h < 12 ? 'AM' : 'PM'}`;
      out.push({ day, time, label: `${t.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}` });
    }
  }
  return out;
}

/** "1 order", "2 orders". */
export const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
