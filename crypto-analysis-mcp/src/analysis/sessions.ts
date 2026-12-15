import { getCandles } from "../sources/market.js";
import { normalizeSymbol } from "../lib/symbols.js";
import { round } from "../lib/http.js";
import type { Candle } from "../lib/types.js";

const IST_MIN = 330;
const istHour = (t: number) => Math.floor((((t / 60_000 + IST_MIN) % 1440) + 1440) % 1440 / 60);
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Sessions in UTC hours. */
export const SESSIONS: { name: string; utcHours: number[]; ist: string }[] = [
  { name: "Asia", utcHours: [0, 1, 2, 3, 4, 5, 6, 7], ist: "05:30-13:30 IST" },
  { name: "Europe", utcHours: [7, 8, 9, 10, 11, 12], ist: "12:30-18:30 IST" },
  { name: "US", utcHours: [13, 14, 15, 16, 17, 18, 19, 20], ist: "18:30-02:30 IST" },
  { name: "Late US / quiet", utcHours: [21, 22, 23], ist: "02:30-05:30 IST" },
];

function agg(xs: { ret: number; range: number }[]) {
  if (!xs.length) return null;
  return {
    samples: xs.length,
    avgReturnPct: round(xs.reduce((a, x) => a + x.ret, 0) / xs.length, 3),
    upPct: round((xs.filter((x) => x.ret > 0).length / xs.length) * 100, 1),
    avgRangePct: round(xs.reduce((a, x) => a + x.range, 0) / xs.length, 3),
  };
}

export function hourlyStats(c: Candle[]) {
  const done = c.slice(0, -1);
  const rows = done.map((x) => ({ t: x.time, ret: ((x.close - x.open) / x.open) * 100, range: ((x.high - x.low) / x.open) * 100 }));
  const byHour = Array.from({ length: 24 }, (_, h) => ({ istHour: `${String(h).padStart(2, "0")}:30`, ...agg(rows.filter((r) => istHour(r.t - 30 * 60_000) === h)) }));
  const sessions = SESSIONS.map((s) => ({ session: s.name, ist: s.ist, ...agg(rows.filter((r) => s.utcHours.includes(new Date(r.t).getUTCHours()))) }));
  return { byHour, sessions };
}

export function weekdayStats(d: Candle[]) {
  const done = d.slice(0, -1);
  const rows = done.map((x) => ({ day: new Date(x.time).getUTCDay(), ret: ((x.close - x.open) / x.open) * 100, range: ((x.high - x.low) / x.open) * 100 }));
  const byDay = DAYS.map((name, i) => ({ day: name, ...agg(rows.filter((r) => r.day === i)) }));
  const wkend = agg(rows.filter((r) => r.day === 0 || r.day === 6)), wkday = agg(rows.filter((r) => r.day > 0 && r.day < 6));
  return { byDay, weekendVsWeekday: { weekend: wkend, weekday: wkday } };
}

export async function sessionStats(symbol: string) {
  const s = normalizeSymbol(symbol);
  const [h, d] = await Promise.all([getCandles(symbol, "1h", 1000), getCandles(symbol, "1d", 365)]);
  const hs = hourlyStats(h.candles);
  const ws = weekdayStats(d.candles);
  const now = Date.now();
  const curUtc = new Date(now).getUTCHours();
  const current = SESSIONS.filter((x) => x.utcHours.includes(curUtc)).map((x) => x.name);
  const next4 = [1, 2, 3, 4].map((k) => (curUtc + k) % 24);
  // A candle opening at UTC hour u starts at (u+5):30 IST, which is byHour[(u + 5) % 24].
  const nextRows = next4.map((u) => hs.byHour[(u + 5) % 24]);
  const vol = [...hs.byHour].filter((x) => x.avgRangePct !== undefined).sort((a, b) => (b.avgRangePct ?? 0) - (a.avgRangePct ?? 0));
  const read: string[] = [];
  if (vol.length) read.push(`Most volatile hours (IST): ${vol.slice(0, 3).map((x) => `${x.istHour} (${x.avgRangePct}%)`).join(", ")}; quietest: ${vol.slice(-3).map((x) => x.istHour).join(", ")}.`);
  const best = [...hs.sessions].sort((a, b) => (b.avgRangePct ?? 0) - (a.avgRangePct ?? 0))[0];
  if (best) read.push(`${best.session} session (${best.ist}) moves the most per hour on average (${best.avgRangePct}%).`);
  const we = ws.weekendVsWeekday;
  if (we.weekend && we.weekday) read.push(`Weekend daily range ${we.weekend.avgRangePct}% vs weekdays ${we.weekday.avgRangePct}%: ${we.weekend.avgRangePct < we.weekday.avgRangePct * 0.8 ? "weekends are quieter, but thin liquidity can bring sudden wicks" : "weekends are about as volatile as weekdays"}.`);
  return {
    symbol: s.linear,
    sample: { hourlyCandles: h.candles.length, hourlySource: h.source, dailyCandles: d.candles.length },
    nowIST: new Date(now + IST_MIN * 60_000).toISOString().slice(11, 16),
    currentSession: current,
    nextFourHoursHistorically: nextRows,
    sessions: hs.sessions,
    byHourIST: hs.byHour,
    byWeekday: ws.byDay,
    weekendVsWeekday: ws.weekendVsWeekday,
    read,
    note: "Averages over the last ~40 days (hourly) and a year (daily). Time-of-day effects are small and change over time; use them for timing and stop placement, not direction.",
  };
}
