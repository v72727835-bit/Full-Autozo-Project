export const formatINR = (n: number) =>
  '₹' + Math.round(n).toLocaleString('en-IN');
export const formatRange = (a: number, b: number) =>
  a === b ? formatINR(a) : `${formatINR(a)} to ${formatINR(b)}`;

/** Empty when no shop has given a price yet. */
export const priceText = (i: { priceFrom: number; priceTo: number }) =>
  i.priceFrom ? formatRange(i.priceFrom, i.priceTo) : '';

/** MH12AB1234 → "MH 12 AB 1234" */
export const formatPlate = (plate?: string) => {
  if (!plate) return '';
  const p = plate.replace(/\s+/g, '').toUpperCase();
  const m = p.match(/^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{1,4})$/);
  return m ? [m[1], m[2], m[3], m[4]].filter(Boolean).join(' ') : p;
};

export const formatPhone = (p: string) =>
  p.length === 10 ? `+91 ${p.slice(0, 5)} ${p.slice(5)}` : p;

export const formatDuration = (mins?: number) => {
  if (!mins) return '';
  if (mins < 60) return `${mins} min`;
  if (mins < 1440) return `${Math.round(mins / 60)} hr`;
  return `${Math.round(mins / 1440)} day`;
};

export const timeAgo = (iso: string) => {
  const s = Math.max(
    1,
    Math.floor((Date.now() - new Date(iso).getTime()) / 1000),
  );
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr ago`;
  return `${Math.floor(h / 24)} d ago`;
};

export const formatDateTime = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
};

export const vehicleTitle = (v: { brand: string; model: string }) =>
  `${v.brand} ${v.model}`;
export const vehicleSubtitle = (v: {
  variant: string;
  year: number;
  fuel: string;
}) => `${v.variant}, ${v.year}, ${v.fuel}`;
