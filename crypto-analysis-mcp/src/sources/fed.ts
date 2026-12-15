import { SourceError, num, qs, request } from "../lib/http.js";

/** Keeps the last good answer for a day, so a brief outage of a government API doesn't blank the report. */
const lastGood = new Map<string, { at: number; value: unknown }>();
async function withStale<T>(key: string, fn: () => Promise<T>): Promise<T> {
  try {
    const v = await fn();
    lastGood.set(key, { at: Date.now(), value: v });
    return v;
  } catch (e) {
    const g = lastGood.get(key);
    if (g && Date.now() - g.at < 86_400_000) return g.value as T;
    throw e;
  }
}

/** Fed balance-sheet proxy: the New York Fed's System Open Market Account holdings (weekly, free). */
export async function somaHoldings(): Promise<{ time: number; totalUsd: number }[]> {
  return withStale("soma", somaRaw);
}
async function somaRaw(): Promise<{ time: number; totalUsd: number }[]> {
  const r = await request<{ soma?: { summary?: Record<string, string>[] } }>("https://markets.newyorkfed.org/api/soma/summary.json", { source: "fed", ttlMs: 6 * 3_600_000, timeoutMs: 20_000 });
  const rows = (r.soma?.summary ?? []).map((x) => ({ time: Date.parse(x.asOfDate), totalUsd: num(x.total) })).filter((x) => Number.isFinite(x.time) && x.totalUsd > 0);
  if (!rows.length) throw new SourceError("fed", "no SOMA data");
  return rows.sort((a, b) => a.time - b.time);
}

/** Treasury General Account balance (daily, US Treasury Fiscal Data, free). Money parked here is drained from markets. */
export async function treasuryGeneralAccount(days = 140): Promise<{ time: number; balanceUsd: number }[]> {
  return withStale(`tga${days}`, () => tgaRaw(days));
}
async function tgaRaw(days: number): Promise<{ time: number; balanceUsd: number }[]> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const url = `https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/dts/operating_cash_balance?${qs({
    fields: "record_date,account_type,open_today_bal,close_today_bal",
    filter: `record_date:gte:${since}`,
    sort: "record_date",
    "page[size]": 1000,
  })}`;
  const r = await request<{ data?: Record<string, string>[] }>(url, { source: "treasury", ttlMs: 3 * 3_600_000, timeoutMs: 25_000, retries: 3 });
  const out = new Map<number, number>();
  for (const d of r.data ?? []) {
    const t = String(d.account_type ?? "");
    if (!/Treasury General Account|Federal Reserve Account/i.test(t)) continue;
    const time = Date.parse(d.record_date);
    if (/closing/i.test(t) && Number.isFinite(num(d.close_today_bal))) out.set(time, num(d.close_today_bal) * 1e6);
    else if (/opening/i.test(t) && Number.isFinite(num(d.open_today_bal)) && !out.has(time)) out.set(time, num(d.open_today_bal) * 1e6);
  }
  const rows = [...out.entries()].map(([time, balanceUsd]) => ({ time, balanceUsd })).sort((a, b) => a.time - b.time);
  if (!rows.length) throw new SourceError("fed", "no TGA data");
  return rows;
}

/** Overnight reverse repo usage (New York Fed). */
export async function reverseRepo(days = 140): Promise<{ time: number; amountUsd: number }[]> {
  return withStale(`rrp${days}`, async () => {
    try { return await rrpRaw(days); }
    catch {
      // Fallback: the last two weeks of results only.
      const r = await request<{ repo?: { operations?: Record<string, unknown>[] } }>("https://markets.newyorkfed.org/api/rp/reverserepo/all/results/lastTwoWeeks.json", { source: "nyfed", ttlMs: 3 * 3_600_000, timeoutMs: 20_000 });
      return parseRrp(r.repo?.operations ?? []);
    }
  });
}

export function parseRrp(ops: Record<string, unknown>[]) {
  const rows = ops
    .filter((o) => o.operationType === undefined || /reverse/i.test(String(o.operationType)))
    .map((o) => ({ time: Date.parse(String(o.operationDate)), amountUsd: num(o.totalAmtAccepted) }))
    .filter((x) => Number.isFinite(x.time) && Number.isFinite(x.amountUsd));
  if (!rows.length) throw new SourceError("fed", "no reverse repo data");
  return rows.sort((a, b) => a.time - b.time);
}

async function rrpRaw(days: number): Promise<{ time: number; amountUsd: number }[]> {
  const end = new Date().toISOString().slice(0, 10);
  const start = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const r = await request<{ repo?: { operations?: Record<string, unknown>[] } }>(
    `https://markets.newyorkfed.org/api/rp/reverserepo/propositions/search.json?${qs({ startDate: start, endDate: end })}`,
    { source: "nyfed", ttlMs: 3 * 3_600_000, timeoutMs: 20_000, retries: 1 },
  );
  return parseRrp(r.repo?.operations ?? []);
}
