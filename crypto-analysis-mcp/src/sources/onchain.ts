import { num, request } from "../lib/http.js";

/** Stablecoin supply from DefiLlama (free): money parked on the sidelines that can buy crypto. */
export interface StablecoinRow { symbol: string; name: string; now: number; prevDay: number; prevWeek: number; prevMonth: number }

export function parseStablecoins(payload: { peggedAssets?: Record<string, any>[] }): StablecoinRow[] {
  return (payload.peggedAssets ?? [])
    .filter((a) => a.pegType === "peggedUSD")
    .map((a) => ({
      symbol: String(a.symbol),
      name: String(a.name),
      now: num(a.circulating?.peggedUSD) || 0,
      prevDay: num(a.circulatingPrevDay?.peggedUSD) || 0,
      prevWeek: num(a.circulatingPrevWeek?.peggedUSD) || 0,
      prevMonth: num(a.circulatingPrevMonth?.peggedUSD) || 0,
    }))
    .filter((a) => a.now > 0);
}

export async function stablecoins(): Promise<StablecoinRow[]> {
  const r = await request<{ peggedAssets?: Record<string, any>[] }>("https://stablecoins.llama.fi/stablecoins?includePrices=false", {
    source: "defillama",
    ttlMs: 1_800_000,
    timeoutMs: 20_000,
  });
  return parseStablecoins(r);
}

/** Bitcoin network activity from mempool.space (free). */
export async function mempoolStats() {
  const base = "https://mempool.space/api";
  const [fees, mempool, diff, hash] = await Promise.allSettled([
    request<Record<string, number>>(`${base}/v1/fees/recommended`, { source: "mempool", ttlMs: 120_000 }),
    request<Record<string, number>>(`${base}/mempool`, { source: "mempool", ttlMs: 120_000 }),
    request<Record<string, number>>(`${base}/v1/difficulty-adjustment`, { source: "mempool", ttlMs: 600_000 }),
    request<{ currentHashrate?: number; hashrates?: { timestamp: number; avgHashrate: number }[] }>(`${base}/v1/mining/hashrate/3m`, { source: "mempool", ttlMs: 3_600_000 }),
  ]);
  const errors: string[] = [];
  const ok = <T,>(r: PromiseSettledResult<T>) => (r.status === "fulfilled" ? r.value : (errors.push(String((r.reason as Error)?.message ?? r.reason)), null));
  const f = ok(fees), m = ok(mempool), d = ok(diff), h = ok(hash);
  let hashrateChange30dPct: number | null = null;
  const hr = h?.hashrates ?? [];
  if (hr.length > 31) {
    const last = hr[hr.length - 1].avgHashrate, prev = hr[hr.length - 31].avgHashrate;
    if (prev) hashrateChange30dPct = Math.round(((last - prev) / prev) * 10000) / 100;
  }
  return {
    feesSatPerVb: f ? { fastest: num(f.fastestFee), halfHour: num(f.halfHourFee), hour: num(f.hourFee), economy: num(f.economyFee) } : null,
    mempool: m ? { pendingTx: num(m.count), vsizeMB: Math.round(num(m.vsize) / 1e4) / 100 } : null,
    difficulty: d ? { progressPct: Math.round(num(d.progressPercent) * 10) / 10, expectedChangePct: Math.round(num(d.difficultyChange) * 100) / 100, estimatedRetarget: Number.isFinite(num(d.estimatedRetargetDate)) ? new Date(num(d.estimatedRetargetDate)).toISOString() : null } : null,
    hashrateEhs: h?.currentHashrate ? Math.round(h.currentHashrate / 1e16) / 100 : null,
    hashrateChange30dPct,
    errors,
  };
}
