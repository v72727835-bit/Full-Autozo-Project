import { SourceError, num, qs, request } from "../lib/http.js";

/** OKX public API (no key), USDT perpetual swaps. */
const BASE = "https://www.okx.com/api/v5";
const src = "okx";

async function get<T>(path: string, params: Record<string, string | number | undefined>, ttlMs: number): Promise<T> {
  const r = await request<{ code: string; msg?: string; data: T }>(`${BASE}${path}?${qs(params)}`, { source: src, ttlMs });
  if (r.code !== "0") throw new SourceError(src, `${r.msg || "error"} (code ${r.code})`);
  return r.data;
}

export const okxSwapId = (base: string) => `${base.toUpperCase()}-USDT-SWAP`;

export async function okxOpenInterest(base: string) {
  const d = await get<Record<string, string>[]>("/public/open-interest", { instType: "SWAP", instId: okxSwapId(base) }, 30_000);
  if (!d[0]) throw new SourceError(src, `no open interest for ${base}`);
  return { openInterestCoin: num(d[0].oiCcy), openInterestUsd: num(d[0].oiUsd), time: num(d[0].ts) };
}

export async function okxFunding(base: string) {
  const d = await get<Record<string, string>[]>("/public/funding-rate", { instId: okxSwapId(base) }, 30_000);
  if (!d[0]) throw new SourceError(src, `no funding for ${base}`);
  return { fundingRate: num(d[0].fundingRate), nextFundingTime: num(d[0].fundingTime) };
}

export async function okxFundingHistory(base: string, limit = 21) {
  const d = await get<Record<string, string>[]>("/public/funding-rate-history", { instId: okxSwapId(base), limit: Math.min(limit, 100) }, 300_000);
  return d.map((x) => ({ time: num(x.fundingTime), rate: num(x.realizedRate || x.fundingRate) })).sort((a, b) => a.time - b.time);
}

/** OKX-wide (futures + swaps) open interest in USD over time. */
export async function okxOpenInterestHist(base: string, period: "5m" | "1H" | "1D" = "1H") {
  const d = await get<string[][]>("/rubik/stat/contracts/open-interest-volume", { ccy: base.toUpperCase(), period }, 120_000);
  return d.map((x) => ({ time: num(x[0]), openInterestUsd: num(x[1]) })).filter((x) => Number.isFinite(x.openInterestUsd)).sort((a, b) => a.time - b.time);
}
