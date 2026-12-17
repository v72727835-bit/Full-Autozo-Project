import { binanceFlowCandles, binanceOpenInterestHist, type FlowCandle } from "../sources/binance.js";
import { summarizeLiquidations } from "../sources/liquidations.js";
import { normalizeSymbol } from "../lib/symbols.js";
import { px, round, settle } from "../lib/http.js";

export const LEVERAGE_MIX: [number, number][] = [[5, 0.15], [10, 0.3], [25, 0.3], [50, 0.15], [100, 0.1]];

interface Pos { side: "long" | "short"; liq: number; size: number }

/**
 * Model of where open positions would be liquidated. Every bar where open interest rose
 * adds new positions at that bar's average price, split long/short by that bar's taker
 * buy share and spread over common leverages. Positions whose liquidation price was
 * already traded through are removed; when open interest falls, all are scaled down.
 */
export function buildLiquidationModel(oi: { time: number; openInterest: number }[], candles: FlowCandle[], mmr = 0.005): Pos[] {
  const byTime = new Map(candles.map((c) => [c.time, c]));
  let positions: Pos[] = [];
  for (let i = 1; i < oi.length; i++) {
    const bar = byTime.get(oi[i].time) ?? candles.find((c) => c.time <= oi[i].time && oi[i].time < c.time + 3_600_000 * 4);
    if (bar) positions = positions.filter((p) => (p.side === "long" ? bar.low > p.liq : bar.high < p.liq));
    const d = oi[i].openInterest - oi[i - 1].openInterest;
    if (d < 0 && oi[i - 1].openInterest > 0) {
      const f = Math.max(0, oi[i].openInterest / oi[i - 1].openInterest);
      positions.forEach((p) => (p.size *= f));
    } else if (d > 0 && bar) {
      const entry = (bar.high + bar.low + bar.close) / 3;
      const longShare = bar.volume ? Math.min(0.7, Math.max(0.3, bar.takerBuyVolume / bar.volume)) : 0.5;
      for (const [lev, w] of LEVERAGE_MIX) {
        positions.push({ side: "long", liq: entry * (1 - 1 / lev + mmr), size: d * longShare * w });
        positions.push({ side: "short", liq: entry * (1 + 1 / lev - mmr), size: d * (1 - longShare) * w });
      }
    }
  }
  return positions.filter((p) => p.size > 0);
}

export function bucketLiquidations(positions: Pos[], price: number, rangePct = 12, bucketPct = 0.5) {
  const step = price * (bucketPct / 100);
  const map = new Map<number, { long: number; short: number }>();
  for (const p of positions) {
    if (Math.abs(p.liq - price) / price > rangePct / 100) continue;
    const k = Math.round(p.liq / step) * step;
    const b = map.get(k) ?? { long: 0, short: 0 };
    b[p.side] += p.size * price;
    map.set(k, b);
  }
  return [...map.entries()]
    .map(([lvl, b]) => ({ price: px(lvl), distancePct: round(((lvl - price) / price) * 100, 2), longLiqUsd: Math.round(b.long), shortLiqUsd: Math.round(b.short) }))
    .sort((a, b) => a.price - b.price);
}

export async function liquidationHeatmap(symbol: string, opts: { period?: "15m" | "1h"; rangePct?: number; bucketPct?: number } = {}) {
  const s = normalizeSymbol(symbol);
  const period = opts.period ?? "1h";
  const rangePct = opts.rangePct ?? 12, bucketPct = opts.bucketPct ?? 0.5;
  const { data, errors } = await settle({
    oi: () => binanceOpenInterestHist(s.linear, period, 500),
    candles: () => binanceFlowCandles("futures", s.linear, period, 500),
  });
  if (!data.oi?.length || !data.candles?.length) throw new Error(`Not enough open-interest history for ${s.linear}. ${errors.join(" | ")}`);
  const oi = data.oi.sort((a, b) => a.time - b.time);
  const price = data.candles[data.candles.length - 1].close;
  const model = buildLiquidationModel(oi.map((x) => ({ time: x.time, openInterest: x.openInterest })), data.candles);
  const buckets = bucketLiquidations(model, price, rangePct, bucketPct);
  const above = buckets.filter((b) => b.price > price && b.shortLiqUsd > 0).sort((a, b) => b.shortLiqUsd - a.shortLiqUsd);
  const below = buckets.filter((b) => b.price < price && b.longLiqUsd > 0).sort((a, b) => b.longLiqUsd - a.longLiqUsd);
  const within = (side: "above" | "below", pct: number) =>
    Math.round(buckets.filter((b) => (side === "above" ? b.distancePct > 0 && b.distancePct <= pct : b.distancePct < 0 && b.distancePct >= -pct)).reduce((a, b) => a + (side === "above" ? b.shortLiqUsd : b.longLiqUsd), 0));
  const up3 = within("above", 3), dn3 = within("below", 3);
  const median = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] : 0);
  const big = (arr: typeof above, key: "shortLiqUsd" | "longLiqUsd") => {
    const m = median(arr.map((x) => x[key]));
    return [...arr].filter((x) => x[key] >= m * 2.5).sort((a, b) => Math.abs(a.distancePct) - Math.abs(b.distancePct))[0] ?? arr[0] ?? null;
  };
  const nearUp = big(above, "shortLiqUsd"), nearDown = big(below, "longLiqUsd");
  const read: string[] = [];
  if (up3 + dn3 > 0) read.push(`Within 3%: about ${round(up3 / 1e6, 1)}M USD of short liquidations above vs ${round(dn3 / 1e6, 1)}M USD of long liquidations below. ${up3 > dn3 * 1.4 ? "More fuel above: a push up can trigger a short squeeze." : dn3 > up3 * 1.4 ? "More fuel below: a dip can cascade through long stops." : "Roughly balanced."}`);
  if (nearUp) read.push(`Nearest big short-liquidation cluster ${nearUp.price} (+${nearUp.distancePct}%).`);
  if (nearDown) read.push(`Nearest big long-liquidation cluster ${nearDown.price} (${nearDown.distancePct}%).`);
  return {
    symbol: s.linear,
    price: px(price),
    model: { basedOn: `Binance ${period} open interest, last ${oi.length} periods`, leverageMix: LEVERAGE_MIX.map(([l, w]) => `${l}x ${w * 100}%`).join(", ") },
    shortLiquidationsAbove: above.slice(0, 6),
    longLiquidationsBelow: below.slice(0, 6),
    withinPct: { "1": { above: within("above", 1), below: within("below", 1) }, "3": { above: up3, below: dn3 }, "5": { above: within("above", 5), below: within("below", 5) } },
    nearestMajor: { above: nearUp, below: nearDown },
    recordedLiquidations: summarizeLiquidations(s.linear),
    heatmap: buckets.filter((b) => b.longLiqUsd + b.shortLiqUsd > 0),
    read,
    errors,
    note: "An estimate built from Binance open-interest changes and typical leverage, not exchange data; amounts cover Binance only (roughly 40% of the market), so the whole market holds more. Use the clusters as areas where stops and liquidations probably sit.",
  };
}
