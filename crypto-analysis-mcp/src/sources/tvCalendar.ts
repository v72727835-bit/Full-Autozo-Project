import { qs, request, round } from "../lib/http.js";
import { economicCalendar } from "./macro.js";

/**
 * Released ("actual") values for economic events, from TradingView's public economic-calendar
 * feed (unofficial, free, no key). ForexFactory's free feed has forecast and previous only, so
 * actuals are matched onto its events by country, time and title.
 */
export interface TvEvent {
  title: string;
  country: string;
  time: number;
  importance: number;
  actual: number | null;
  forecast: number | null;
  previous: number | null;
  unit: string | null;
  scale: string | null;
  period: string | null;
}

const CURRENCY_TO_COUNTRY: Record<string, string> = { USD: "US", EUR: "EU", GBP: "GB", JPY: "JP", CAD: "CA", AUD: "AU", NZD: "NZ", CHF: "CH", CNY: "CN" };

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);

export function parseTvEvents(body: unknown): TvEvent[] {
  const rows = (body as { result?: Record<string, unknown>[] })?.result;
  if (!Array.isArray(rows)) throw new Error("tradingview calendar: unexpected response");
  return rows
    .map((r) => ({
      title: String(r.title ?? r.indicator ?? ""),
      country: String(r.country ?? ""),
      time: Date.parse(String(r.date ?? "")),
      importance: n(r.importance) ?? 0,
      actual: n(r.actual),
      forecast: n(r.forecast),
      previous: n(r.previous),
      unit: typeof r.unit === "string" && r.unit ? r.unit : null,
      scale: typeof r.scale === "string" && r.scale ? r.scale : null,
      period: typeof r.period === "string" && r.period ? r.period : null,
    }))
    .filter((e) => e.title && Number.isFinite(e.time));
}

export async function tradingViewCalendar(from: number, to: number, countries: string[]): Promise<TvEvent[]> {
  const body = await request<unknown>(
    `https://economic-calendar.tradingview.com/events?${qs({ from: new Date(from).toISOString(), to: new Date(to).toISOString(), countries: countries.join(",") })}`,
    { source: "tvcalendar", ttlMs: 120_000, init: { headers: { Origin: "https://in.tradingview.com", Referer: "https://in.tradingview.com/" } } },
  );
  return parseTvEvents(body);
}

export function formatTvValue(v: number | null, e: Pick<TvEvent, "unit" | "scale">): string | null {
  if (v === null) return null;
  return `${v}${e.scale ?? ""}${e.unit === "%" ? "%" : ""}`;
}

const STOP = new Set(["the", "of", "and", "a", "s", "final", "prelim", "preliminary", "flash", "advance", "adv", "change", "sa", "nsa"]);
function tokens(title: string): Set<string> {
  const t = title
    .toLowerCase()
    .replace(/m\/m/g, " mom ")
    .replace(/y\/y/g, " yoy ")
    .replace(/q\/q/g, " qoq ")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\b(ex|excl|excluding) (food (and )?energy|autos?)\b/g, " core ")
    .replace(/\bcpi\b/g, "inflation rate")
    .replace(/\bfederal funds rate\b/g, "fed interest rate decision")
    .replace(/\bmonth over month\b/g, "mom")
    .replace(/\byear over year\b/g, "yoy")
    .replace(/\bnon farm\b/g, "nonfarm")
    .replace(/\bpayrolls?\b/g, "nonfarm")
    .replace(/\bemployment\b/g, "nonfarm")
    .replace(/\bclaims\b/g, "jobless claims");
  return new Set(t.split(/\s+/).filter((w) => w && !STOP.has(w)));
}

export function titleSimilarity(a: string, b: string): number {
  const x = tokens(a), y = tokens(b);
  if (!x.size || !y.size) return 0;
  let inter = 0;
  for (const w of x) if (y.has(w)) inter++;
  let score = inter / (x.size + y.size - inter);
  // "core" vs headline, or monthly vs yearly, are different lines of the same release.
  for (const k of ["core", "mom", "yoy", "qoq"]) if (x.has(k) !== y.has(k) && (k === "core" || x.has("mom") || x.has("yoy") || x.has("qoq"))) score -= 0.3;
  return score;
}

/** Parses ForexFactory-style values like "0.3%", "-0.1%", "227K", "1.2M", "<0.1%". */
export function parseFfNumber(s: string | null | undefined): number | null {
  if (!s) return null;
  const m = s.replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

export function matchTvEvent<T extends { title: string; country: string; time: string; forecast: string | null }>(ev: T, tv: TvEvent[]): TvEvent | null {
  const t = Date.parse(ev.time);
  if (!Number.isFinite(t)) return null;
  const country = CURRENCY_TO_COUNTRY[ev.country] ?? ev.country;
  let best: TvEvent | null = null, bestScore = 0;
  for (const c of tv) {
    if (c.country !== country || Math.abs(c.time - t) > 30 * 60_000) continue;
    let s = titleSimilarity(ev.title, c.title);
    // Same release, forecast agrees: strong hint it is the same line.
    const f = parseFfNumber(ev.forecast);
    if (f !== null && c.forecast !== null && Math.abs(f - c.forecast) < 1e-9) s += 0.15;
    if (s > bestScore) { best = c; bestScore = s; }
  }
  return bestScore >= 0.34 ? best : null;
}

function surprise(actual: number | null, forecast: number | null) {
  if (actual === null || forecast === null) return null;
  const d = round(actual - forecast, 4);
  return { vsForecast: d === 0 ? "in line" : d > 0 ? "above forecast" : "below forecast", difference: d };
}

/** The ForexFactory calendar with released actual values added from TradingView. */
export async function calendarWithActuals(opts: { country?: string; minImpact?: "Low" | "Medium" | "High" } = {}) {
  const errors: string[] = [];
  let ff: Awaited<ReturnType<typeof economicCalendar>> | null = null;
  try {
    ff = await economicCalendar(opts);
  } catch (e) {
    errors.push((e as Error).message);
  }
  const country = (opts.country ?? "USD").toUpperCase();
  const countries = country === "ALL" ? Object.values(CURRENCY_TO_COUNTRY) : [CURRENCY_TO_COUNTRY[country] ?? country];
  const times = (ff ?? []).map((e) => Date.parse(e.time)).filter(Number.isFinite);
  const now = Date.now();
  const from = times.length ? Math.min(...times) - 3_600_000 : now - 3 * 86_400_000;
  const to = times.length ? Math.max(...times) + 3_600_000 : now + 7 * 86_400_000;
  let tv: TvEvent[] = [];
  try {
    tv = await tradingViewCalendar(from, to, countries);
  } catch (e) {
    errors.push(`actuals: ${(e as Error).message}`);
  }

  if (ff) {
    const events = ff.map((e) => {
      const released = (e.hoursFromNow ?? 1) < 0;
      const m = released ? matchTvEvent(e, tv) : null;
      // Compare with the forecast we show (ForexFactory's); TradingView's consensus can differ.
      const f = parseFfNumber(e.forecast) ?? m?.forecast ?? null;
      return {
        ...e,
        actual: m ? formatTvValue(m.actual, m) : null,
        surprise: m ? surprise(m.actual, f) : null,
        actualNote: !released ? null : !m ? "actual not found in the free feed" : m.actual === null ? "released, actual not published in the feed yet" : null,
      };
    });
    return { events, source: "ForexFactory weekly calendar, actuals from TradingView's economic calendar (both unofficial free feeds)", errors };
  }

  // ForexFactory unavailable: fall back to TradingView's own list (importance 1 = high, 0 = medium).
  const minRank = { Low: -1, Medium: 0, High: 1 }[opts.minImpact ?? "High"];
  const events = tv
    .filter((e) => e.importance >= minRank)
    .map((e) => ({
      title: e.title,
      country: e.country,
      impact: e.importance >= 1 ? "High" : e.importance === 0 ? "Medium" : "Low",
      time: new Date(e.time).toISOString(),
      timeIST: new Date(e.time).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }),
      hoursFromNow: Math.round(((e.time - now) / 3_600_000) * 10) / 10,
      forecast: formatTvValue(e.forecast, e),
      previous: formatTvValue(e.previous, e),
      actual: formatTvValue(e.actual, e),
      surprise: surprise(e.actual, e.forecast),
      actualNote: null as string | null,
    }))
    .sort((a, b) => a.hoursFromNow - b.hoursFromNow);
  if (!events.length && errors.length) throw new Error(errors.join(" | "));
  return { events, source: "TradingView economic calendar (unofficial free feed; ForexFactory was unavailable)", errors };
}
