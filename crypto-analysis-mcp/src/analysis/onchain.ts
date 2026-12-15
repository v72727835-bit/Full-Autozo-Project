import { mempoolStats, stablecoins } from "../sources/onchain.js";
import { whaleSummary } from "../sources/whales.js";
import { round, settle } from "../lib/http.js";

export function stablecoinSummary(rows: { symbol: string; now: number; prevDay: number; prevWeek: number; prevMonth: number }[]) {
  const sum = (k: "now" | "prevDay" | "prevWeek" | "prevMonth") => rows.reduce((a, r) => a + r[k], 0);
  const ch = (k: "prevDay" | "prevWeek" | "prevMonth") => (sum(k) ? round(((sum("now") - sum(k)) / sum(k)) * 100, 3) : null);
  const top = [...rows].sort((a, b) => b.now - a.now).slice(0, 4).map((r) => ({ symbol: r.symbol, supplyUsd: Math.round(r.now), change7dPct: r.prevWeek ? round(((r.now - r.prevWeek) / r.prevWeek) * 100, 2) : null, change30dPct: r.prevMonth ? round(((r.now - r.prevMonth) / r.prevMonth) * 100, 2) : null }));
  const w = ch("prevWeek"), m = ch("prevMonth");
  return {
    totalSupplyUsd: Math.round(sum("now")),
    change1dPct: ch("prevDay"),
    change7dPct: w,
    change30dPct: m,
    change7dUsd: Math.round(sum("now") - sum("prevWeek")),
    top,
    read: w === null ? "no data" : w > 0.5 ? "stablecoin supply growing fast: fresh dollars entering crypto, supportive for prices" : w > 0.1 ? "stablecoin supply growing: mild new liquidity" : w < -0.3 ? "stablecoin supply shrinking: money leaving crypto, a headwind" : "stablecoin supply flat: no new liquidity",
  };
}

export async function onchainLiquidity() {
  const { data, errors } = await settle({ stables: () => stablecoins(), mempool: () => mempoolStats() });
  const st = data.stables ? stablecoinSummary(data.stables) : null;
  const wh24 = whaleSummary(24, 10);
  const wh1 = whaleSummary(1, 5);
  const read: string[] = [];
  if (st) read.push(`Stablecoins ${round(st.totalSupplyUsd / 1e9, 1)}B USD, ${st.change7dPct}% in 7 days: ${st.read}.`);
  const mp = data.mempool;
  if (mp?.feesSatPerVb) read.push(`Bitcoin fees ${mp.feesSatPerVb.fastest} sat/vB (fastest): ${mp.feesSatPerVb.fastest >= 50 ? "network busy, heavy on-chain activity" : mp.feesSatPerVb.fastest <= 3 ? "network quiet" : "normal activity"}.`);
  if (mp?.hashrateChange30dPct !== null && mp?.hashrateChange30dPct !== undefined) read.push(`Hashrate ${mp.hashrateChange30dPct > 0 ? "up" : "down"} ${Math.abs(mp.hashrateChange30dPct)}% in 30 days${mp.hashrateChange30dPct < -10 ? ": miners under stress, possible miner selling" : ""}.`);
  if (wh24.count) read.push(`${wh24.count} transfers of ${wh24.stream?.minBtc ?? 100}+ BTC seen in the last 24h (${wh24.totalBtc} BTC).`);
  return {
    stablecoins: st,
    bitcoinNetwork: mp ? { ...mp, errors: undefined } : null,
    whales: { last1h: wh1, last24h: wh24 },
    read,
    errors: [...errors, ...(mp?.errors ?? [])],
    note: "Exchange in/out flows and spot ETF flows need paid data or sites that block servers, so they are not included. Stablecoin supply (DefiLlama) is the free proxy for money entering crypto.",
  };
}
