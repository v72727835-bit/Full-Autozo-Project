import { num, qs, request } from "../lib/http.js";

/**
 * This week's economic calendar from ForexFactory's free JSON export (nfs.faireconomy.media).
 * Unofficial feed; times are converted to IST for display.
 */
export async function economicCalendar(opts: { country?: string; minImpact?: "Low" | "Medium" | "High" } = {}) {
  const rows = await request<Record<string, string>[]>("https://nfs.faireconomy.media/ff_calendar_thisweek.json", { source: "calendar", ttlMs: 1_800_000 });
  const rank: Record<string, number> = { Holiday: 0, Low: 1, Medium: 2, High: 3 };
  const min = rank[opts.minImpact ?? "High"];
  const country = (opts.country ?? "USD").toUpperCase();
  const now = Date.now();
  return rows
    .filter((r) => (country === "ALL" || r.country === country) && (rank[r.impact] ?? 0) >= min)
    .map((r) => {
      const t = Date.parse(r.date);
      return {
        title: r.title,
        country: r.country,
        impact: r.impact,
        time: Number.isFinite(t) ? new Date(t).toISOString() : r.date,
        timeIST: Number.isFinite(t) ? new Date(t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : null,
        hoursFromNow: Number.isFinite(t) ? Math.round(((t - now) / 3_600_000) * 10) / 10 : null,
        forecast: r.forecast || null,
        previous: r.previous || null,
      };
    })
    .sort((a, b) => (a.hoursFromNow ?? 0) - (b.hoursFromNow ?? 0));
}

/** Daily closes of traditional assets from Yahoo Finance's public chart endpoint (unofficial, free). */
export const MACRO_ASSETS: Record<string, string> = {
  SP500: "^GSPC",
  NASDAQ: "^IXIC",
  GOLD: "GC=F",
  DXY: "DX-Y.NYB",
  US10Y: "^TNX",
};

export async function yahooDaily(ticker: string, range = "6mo"): Promise<{ time: number; close: number }[]> {
  const r = await request<{ chart?: { result?: { timestamp?: number[]; indicators?: { quote?: { close?: (number | null)[] }[] } }[]; error?: { description?: string } } }>(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?${qs({ range, interval: "1d" })}`,
    { source: "yahoo", ttlMs: 1_800_000 },
  );
  const res = r.chart?.result?.[0];
  if (!res?.timestamp) throw new Error(`yahoo: no data for ${ticker}${r.chart?.error?.description ? ` (${r.chart.error.description})` : ""}`);
  const closes = res.indicators?.quote?.[0]?.close ?? [];
  return res.timestamp.map((t, i) => ({ time: t * 1000, close: num(closes[i]) })).filter((x) => Number.isFinite(x.close));
}

/** Pearson correlation of daily log returns on the dates both series share. */
export function returnCorrelation(a: { time: number; close: number }[], b: { time: number; close: number }[], lastN = 90) {
  const day = (t: number) => new Date(t).toISOString().slice(0, 10);
  const mb = new Map(b.map((x) => [day(x.time), x.close]));
  const pairs = a.map((x) => [x.close, mb.get(day(x.time))] as const).filter((p): p is readonly [number, number] => p[1] !== undefined);
  const ra: number[] = [], rb: number[] = [];
  for (let i = 1; i < pairs.length; i++) {
    ra.push(Math.log(pairs[i][0] / pairs[i - 1][0]));
    rb.push(Math.log(pairs[i][1] / pairs[i - 1][1]));
  }
  const x = ra.slice(-lastN), y = rb.slice(-lastN);
  const n = x.length;
  if (n < 10) return { correlation: null, days: n };
  const mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  return { correlation: Math.round((sxy / Math.sqrt(sxx * syy)) * 1000) / 1000, days: n };
}
