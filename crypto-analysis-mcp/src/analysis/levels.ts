import type { Candle } from "../lib/types.js";

export interface Swing {
  index: number;
  price: number;
  type: "high" | "low";
  time: number;
}

/** Fractal swing points: a high higher than `left` bars before and `right` bars after. */
export function findSwings(c: Candle[], left = 3, right = 3): Swing[] {
  const out: Swing[] = [];
  for (let i = left; i < c.length - right; i++) {
    let isHigh = true, isLow = true;
    for (let j = i - left; j <= i + right; j++) {
      if (j === i) continue;
      if (c[j].high > c[i].high || (j > i && c[j].high === c[i].high)) isHigh = false;
      if (c[j].low < c[i].low || (j > i && c[j].low === c[i].low)) isLow = false;
    }
    if (isHigh) out.push({ index: i, price: c[i].high, type: "high", time: c[i].time });
    if (isLow) out.push({ index: i, price: c[i].low, type: "low", time: c[i].time });
  }
  return out;
}

export interface Level {
  price: number;
  touches: number;
  strength: number;
  lastTouchIndex: number;
  kind: "support" | "resistance";
  distancePct: number;
}

/**
 * Groups nearby swing points into horizontal levels. Strength grows with the number of
 * touches and with how recent the last touch was.
 */
export function supportResistance(c: Candle[], atrValue: number, opts: { left?: number; right?: number; max?: number } = {}) {
  const price = c[c.length - 1].close;
  const swings = findSwings(c, opts.left ?? 3, opts.right ?? 3);
  const tol = Math.max(atrValue * 0.5, price * 0.002);
  const sorted = [...swings].sort((a, b) => a.price - b.price);
  const clusters: Swing[][] = [];
  for (const s of sorted) {
    const cl = clusters[clusters.length - 1];
    if (cl && s.price - cl[cl.length - 1].price <= tol) cl.push(s);
    else clusters.push([s]);
  }
  const n = c.length;
  const levels: Level[] = clusters.map((cl) => {
    const p = cl.reduce((a, s) => a + s.price, 0) / cl.length;
    const last = Math.max(...cl.map((s) => s.index));
    const recency = 1 - (n - 1 - last) / n; // 0..1
    const strength = Math.round((cl.length + recency * 2) * 10) / 10;
    return { price: p, touches: cl.length, strength, lastTouchIndex: last, kind: p < price ? "support" : "resistance", distancePct: ((p - price) / price) * 100 };
  });
  const max = opts.max ?? 4;
  const supports = levels.filter((l) => l.kind === "support").sort((a, b) => b.price - a.price).slice(0, max);
  const resistances = levels.filter((l) => l.kind === "resistance").sort((a, b) => a.price - b.price).slice(0, max);
  return { supports, resistances, swings };
}

/** Classic floor-trader pivots from the previous period's high, low and close. */
export function classicPivots(high: number, low: number, close: number) {
  const p = (high + low + close) / 3;
  return {
    pivot: p,
    r1: 2 * p - low,
    s1: 2 * p - high,
    r2: p + (high - low),
    s2: p - (high - low),
    r3: high + 2 * (p - low),
    s3: low - 2 * (high - p),
  };
}

/** Fibonacci retracements of the move between the window's high and low. */
export function fibonacci(c: Candle[]) {
  let hi = -Infinity, lo = Infinity, hiI = 0, loI = 0;
  c.forEach((x, i) => {
    if (x.high > hi) { hi = x.high; hiI = i; }
    if (x.low < lo) { lo = x.low; loI = i; }
  });
  const up = loI < hiI; // low came first: an up-move, retracements measured down from the high
  const range = hi - lo;
  const ratios = [0.236, 0.382, 0.5, 0.618, 0.786];
  const levels = Object.fromEntries(ratios.map((r) => [String(r), up ? hi - range * r : lo + range * r]));
  return { direction: up ? "up-move" : "down-move", swingHigh: hi, swingLow: lo, levels };
}

/** Regular RSI divergences between the last two swing highs / lows. */
export function detectDivergence(c: Candle[], rsiSeries: (number | null)[], lookback = 60) {
  const start = Math.max(0, c.length - lookback);
  const swings = findSwings(c.slice(start), 2, 2).map((s) => ({ ...s, index: s.index + start }));
  const lows = swings.filter((s) => s.type === "low" && rsiSeries[s.index] !== null).slice(-2);
  const highs = swings.filter((s) => s.type === "high" && rsiSeries[s.index] !== null).slice(-2);
  const found: string[] = [];
  if (lows.length === 2) {
    const [a, b] = lows;
    if (b.price < a.price && (rsiSeries[b.index] as number) > (rsiSeries[a.index] as number)) found.push("bullish divergence (price lower low, RSI higher low)");
    if (b.price > a.price && (rsiSeries[b.index] as number) < (rsiSeries[a.index] as number)) found.push("hidden bullish divergence (price higher low, RSI lower low)");
  }
  if (highs.length === 2) {
    const [a, b] = highs;
    if (b.price > a.price && (rsiSeries[b.index] as number) < (rsiSeries[a.index] as number)) found.push("bearish divergence (price higher high, RSI lower high)");
    if (b.price < a.price && (rsiSeries[b.index] as number) > (rsiSeries[a.index] as number)) found.push("hidden bearish divergence (price lower high, RSI higher high)");
  }
  return found;
}

/** A few reliable single/two-candle patterns on the last CLOSED candle. */
export function candlePatterns(c: Candle[]): string[] {
  if (c.length < 3) return [];
  const x = c[c.length - 2];
  const p = c[c.length - 3];
  const body = Math.abs(x.close - x.open);
  const range = x.high - x.low || 1e-12;
  const upper = x.high - Math.max(x.open, x.close);
  const lower = Math.min(x.open, x.close) - x.low;
  const out: string[] = [];
  if (body / range < 0.1) out.push("doji (indecision)");
  if (lower >= 2 * body && upper <= body * 0.5 && body / range > 0.05) out.push("hammer / bullish pin bar");
  if (upper >= 2 * body && lower <= body * 0.5 && body / range > 0.05) out.push("shooting star / bearish pin bar");
  const pBull = p.close > p.open, xBull = x.close > x.open;
  if (!pBull && xBull && x.close >= p.open && x.open <= p.close) out.push("bullish engulfing");
  if (pBull && !xBull && x.open >= p.close && x.close <= p.open) out.push("bearish engulfing");
  return out;
}
