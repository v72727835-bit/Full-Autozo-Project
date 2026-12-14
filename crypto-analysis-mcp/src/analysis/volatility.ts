import { atr, bollinger } from "./indicators.js";
import { round } from "../lib/http.js";
import { TF_MS, type Candle, type Timeframe } from "../lib/types.js";

function percentileRank(values: number[], v: number): number {
  const valid = values.filter(Number.isFinite);
  if (!valid.length) return NaN;
  return (valid.filter((x) => x <= v).length / valid.length) * 100;
}

/** Realized volatility (annualized), ATR and Bollinger width percentiles, and a regime label. */
export function volatilityRegime(c: Candle[], tf: Timeframe) {
  const rets = c.slice(1).map((x, i) => Math.log(x.close / c[i].close));
  const perYear = (365 * 86_400_000) / TF_MS[tf];
  const hv = (n: number) => {
    const r = rets.slice(-n);
    if (r.length < 2) return NaN;
    const m = r.reduce((a, b) => a + b, 0) / r.length;
    const sd = Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / (r.length - 1));
    return sd * Math.sqrt(perYear) * 100;
  };
  const atrS = atr(c, 14).map((v, i) => (v === null ? NaN : v / c[i].close));
  const bb = bollinger(c.map((x) => x.close));
  const width = bb.upper.map((u, i) => (u === null ? NaN : (u - (bb.lower[i] as number)) / (bb.mid[i] as number)));
  const atrPctile = percentileRank(atrS, atrS[atrS.length - 1]);
  const bbPctile = percentileRank(width, width[width.length - 1]);
  const score = (atrPctile + bbPctile) / 2;
  const regime = score <= 20 ? "compressed (quiet; a big move often follows)" : score >= 80 ? "expanded (wild swings; widen stops, size down)" : "normal";
  return {
    historicalVol20Pct: round(hv(20), 1),
    historicalVol50Pct: round(hv(50), 1),
    atrPercentile: round(atrPctile, 0),
    bollingerWidthPercentile: round(bbPctile, 0),
    regime,
  };
}
