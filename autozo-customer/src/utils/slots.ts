/** Visit times a customer can pick, with the hour each one starts. */
const SLOTS: [number, string][] = [
  [9, '9 to 11 AM'],
  [11, '11 AM to 1 PM'],
  [14, '2 to 4 PM'],
  [16, '4 to 6 PM'],
  [18, '6 to 8 PM'],
];

const label = (d: Date) =>
  d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

/** The next four days, with real dates so "tomorrow" never goes stale. */
export const SLOT_DAYS = (now = new Date()) =>
  [0, 1, 2, 3].map(n => {
    const date = new Date(now);
    date.setDate(now.getDate() + n);
    return { date, label: label(date) };
  });

/** Times of that day which have not started yet. */
export const freeSlots = (day: Date, now = new Date()): string[] =>
  SLOTS.filter(
    ([hour]) =>
      day.toDateString() !== now.toDateString() || hour > now.getHours(),
  ).map(([, text]) => text);
