import type { T } from '../i18n';

/** Times always show in India time, whatever the phone clock is set to. */
const TZ = 'Asia/Kolkata';

export const formatINR = (n: number) =>
  '₹' + Math.round(n).toLocaleString('en-IN');

/** MH12AB1234 becomes MH 12 AB 1234. */
export const formatPlate = (plate = '') => {
  const p = plate.replace(/\s+/g, '').toUpperCase();
  const m = p.match(/^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{1,4})$/);
  return m ? m.slice(1).filter(Boolean).join(' ') : p;
};

export const formatPhone = (p: string) =>
  p.length === 10
    ? `+91 ${p.slice(0, 5)} ${p.slice(5)}`.replace(/ /g, '\u00a0')
    : p;

/** One line for an address. The area is left out when the street line already names it. */
export const formatAddress = (a: {
  address: string;
  area: string;
  pincode: string;
}) => {
  const rest = [a.area, a.pincode].filter(
    x => x && !a.address.toLowerCase().includes(x.toLowerCase()),
  );
  return [a.address, rest.join(' ')].filter(Boolean).join(', ');
};

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: TZ,
  });

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: TZ,
  });

const day = (t: number | string) =>
  new Date(t).toLocaleDateString('en-IN', { timeZone: TZ });
export const isToday = (iso?: string) => !!iso && day(iso) === day(Date.now());

export function timeAgo(t: T, iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return t('just now');
  if (mins < 60) return t('{n} min ago', { n: mins });
  if (mins < 1440) return t('{n} hr ago', { n: Math.floor(mins / 60) });
  return t('{n} days ago', { n: Math.floor(mins / 1440) });
}

/** Time left as 4:05, or '' when it is over. */
export function timeLeft(iso: string, now = Date.now()) {
  const s = Math.floor((new Date(iso).getTime() - now) / 1000);
  return s <= 0
    ? ''
    : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Rough ride time for a city bike at about 22 km/h. */
export const rideMins = (km: number) => Math.max(3, Math.round((km / 22) * 60));
