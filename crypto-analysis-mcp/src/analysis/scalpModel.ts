import { atr, bollinger, ema, macd, rsi } from "./indicators.js";
import { findSwings } from "./levels.js";
import { round } from "../lib/http.js";
import type { HistCandle } from "../sources/history.js";

/**
 * Short-term (scalping) model. Everything here is a pure function of closed candles so the
 * same code is used live and in the walk-forward backtest: no look-ahead, and the numbers the
 * tool reports are the numbers this exact code earned on bars it had not been trained on.
 */

export const FEATURE_NAMES = [
  "move1Bar", "move4Bars", "move16Bars", "vsEma21", "vsEma50", "vsEma200", "rsi", "macdHist", "bollingerPos",
  "volumeVsNormal", "volatilityVsNormal", "rangePos96", "hourSin", "hourCos", "closeInBar", "takerImbalance4",
] as const;

const clip = (x: number, a: number) => (Number.isFinite(x) ? Math.max(-a, Math.min(a, x)) : 0);

/** Feature rows per bar (null until enough history). Uses only data up to and including the bar. */
export function scalpFeatures(c: HistCandle[]): (number[] | null)[] {
  const closes = c.map((x) => x.close);
  const a = atr(c, 14);
  const e21 = ema(closes, 21), e50 = ema(closes, 50), e200 = ema(closes, 200);
  const r = rsi(closes, 14);
  const m = macd(closes);
  const bb = bollinger(closes);
  const lv = c.map((x) => Math.log(Math.max(x.volume, 1e-9)));
  const hasTaker = c.some((x) => x.takerBuyVolume !== undefined && Number.isFinite(x.takerBuyVolume));
  const out: (number[] | null)[] = [];
  for (let i = 0; i < c.length; i++) {
    const A = a[i];
    if (i < 200 || A === null || A <= 0 || r[i] === null || m.hist[i] === null || e200[i] === null || bb.upper[i] === null) {
      out.push(null);
      continue;
    }
    const x = c[i];
    const win = c.slice(i - 95, i + 1);
    const hi = Math.max(...win.map((k) => k.high)), lo = Math.min(...win.map((k) => k.low));
    const lvw = lv.slice(i - 95, i + 1);
    const lvMean = lvw.reduce((s, v) => s + v, 0) / lvw.length;
    const lvSd = Math.sqrt(lvw.reduce((s, v) => s + (v - lvMean) ** 2, 0) / lvw.length) || 1;
    const atrWin = a.slice(i - 95, i + 1).filter((v): v is number => v !== null).sort((p, q) => p - q);
    const atrMed = atrWin[Math.floor(atrWin.length / 2)] || A;
    const bw = (bb.upper[i] as number) - (bb.lower[i] as number);
    const h = (new Date(x.time).getUTCHours() + new Date(x.time).getUTCMinutes() / 60) / 24;
    let taker = 0;
    if (hasTaker) {
      let tb = 0, v = 0;
      for (let k = Math.max(0, i - 3); k <= i; k++) { tb += c[k].takerBuyVolume ?? c[k].volume / 2; v += c[k].volume; }
      taker = v > 0 ? 2 * (tb / v) - 1 : 0;
    }
    out.push([
      clip((x.close - c[i - 1].close) / A, 6),
      clip((x.close - c[i - 4].close) / A, 8),
      clip((x.close - c[i - 16].close) / A, 15),
      clip((x.close - (e21[i] as number)) / A, 10),
      clip((x.close - (e50[i] as number)) / A, 15),
      clip((x.close - (e200[i] as number)) / A, 30),
      ((r[i] as number) - 50) / 50,
      clip((m.hist[i] as number) / A, 5),
      bw > 0 ? clip((x.close - (bb.lower[i] as number)) / bw - 0.5, 2) : 0,
      clip((lv[i] - lvMean) / lvSd, 4),
      clip(Math.log(A / atrMed), 2),
      hi > lo ? (x.close - lo) / (hi - lo) - 0.5 : 0,
      Math.sin(2 * Math.PI * h),
      Math.cos(2 * Math.PI * h),
      x.high > x.low ? (x.close - x.low) / (x.high - x.low) - 0.5 : 0,
      clip(taker, 1),
    ]);
  }
  return out;
}

export interface Logit {
  w: number[];
  b: number;
  mean: number[];
  sd: number[];
}

/** L2-regularised logistic regression, plain batch gradient descent on standardised features. */
export function fitLogit(X: number[][], y: number[], opts: { l2?: number; iters?: number; lr?: number } = {}): Logit {
  const n = X.length, d = X[0]?.length ?? 0;
  const mean = Array(d).fill(0), sd = Array(d).fill(0);
  for (const row of X) row.forEach((v, j) => (mean[j] += v / n));
  for (const row of X) row.forEach((v, j) => (sd[j] += (v - mean[j]) ** 2 / n));
  for (let j = 0; j < d; j++) sd[j] = Math.sqrt(sd[j]) || 1;
  const Z = X.map((row) => row.map((v, j) => (v - mean[j]) / sd[j]));
  const w = Array(d).fill(0);
  const ybar = y.reduce((s, v) => s + v, 0) / Math.max(n, 1);
  let b = Math.log((ybar + 1e-6) / (1 - ybar + 1e-6));
  const l2 = opts.l2 ?? 0.05, lr = opts.lr ?? 0.3, iters = opts.iters ?? 250;
  const g = Array(d).fill(0);
  for (let it = 0; it < iters; it++) {
    g.fill(0);
    let gb = 0;
    for (let i = 0; i < n; i++) {
      let z = b;
      const zi = Z[i];
      for (let j = 0; j < d; j++) z += w[j] * zi[j];
      const p = 1 / (1 + Math.exp(-z));
      const e = p - y[i];
      gb += e;
      for (let j = 0; j < d; j++) g[j] += e * zi[j];
    }
    for (let j = 0; j < d; j++) w[j] -= lr * (g[j] / n + l2 * w[j]);
    b -= lr * (gb / n);
  }
  return { w, b, mean, sd };
}

export function predictLogit(m: Logit, x: number[]): number {
  let z = m.b;
  for (let j = 0; j < m.w.length; j++) z += m.w[j] * ((x[j] - m.mean[j]) / m.sd[j]);
  return 1 / (1 + Math.exp(-z));
}

/** Area under the ROC curve (0.5 = no skill). */
export function auc(p: number[], y: number[]): number | null {
  const pos = y.filter((v) => v === 1).length, neg = y.length - pos;
  if (!pos || !neg) return null;
  const idx = p.map((v, i) => i).sort((a, b) => p[a] - p[b]);
  let rankSum = 0;
  for (let k = 0; k < idx.length; ) {
    let e = k;
    while (e + 1 < idx.length && p[idx[e + 1]] === p[idx[k]]) e++;
    const avgRank = (k + e) / 2 + 1;
    for (let t = k; t <= e; t++) if (y[idx[t]] === 1) rankSum += avgRank;
    k = e + 1;
  }
  return (rankSum - (pos * (pos + 1)) / 2) / (pos * neg);
}

export interface Costs {
  /** Exchange fee per side, % of notional (incl. any tax on the fee). */
  feePctPerSide: number;
  /** Expected slippage per side, % of price. */
  slippagePctPerSide: number;
}
/** CoinDCX futures taker fee 0.05% + 18% GST on the fee, plus 0.01% slippage, per side. Adjustable per call. */
export const DEFAULT_COSTS: Costs = { feePctPerSide: 0.059, slippagePctPerSide: 0.01 };

export interface BracketRule {
  /** Stop never closer than this many ATRs. */
  minStopAtr: number;
  /** Stop never wider than this many ATRs (a scalp is not a swing trade). */
  maxStopAtr: number;
  /** Extra room beyond the swing point, in ATRs. */
  bufferAtr: number;
  /** Target as a multiple of the stop distance (R). */
  targetR: number;
  /** Close the trade at market after this many bars. */
  maxBars: number;
  /** Swing points older than this are ignored. */
  swingLookback: number;
}
export const DEFAULT_RULE: BracketRule = { minStopAtr: 0.8, maxStopAtr: 2, bufferAtr: 0.15, targetR: 1.5, maxBars: 16, swingLookback: 24 };

/**
 * Stop for a trade entered at the close of bar i: just beyond the nearest confirmed swing
 * (2 bars each side) within the lookback, clamped to [minStopAtr, maxStopAtr]. Swings are only
 * used once confirmed (2 bars after the pivot), so this never looks ahead.
 */
export function scalpStop(c: HistCandle[], i: number, side: "long" | "short", atrV: number, rule: BracketRule = DEFAULT_RULE) {
  const entry = c[i].close;
  const from = Math.max(0, i - rule.swingLookback - 2);
  const swings = findSwings(c.slice(from, i + 1), 2, 2);
  const minD = rule.minStopAtr * atrV, maxD = rule.maxStopAtr * atrV;
  let dist: number | null = null;
  let basis = "ATR (no recent swing in range)";
  if (side === "long") {
    const lows = swings.filter((s) => s.type === "low" && s.price < entry).map((s) => entry - s.price + rule.bufferAtr * atrV).filter((d) => d >= minD * 0.75);
    if (lows.length) { dist = Math.min(...lows); basis = "below the last swing low"; }
  } else {
    const highs = swings.filter((s) => s.type === "high" && s.price > entry).map((s) => s.price - entry + rule.bufferAtr * atrV).filter((d) => d >= minD * 0.75);
    if (highs.length) { dist = Math.min(...highs); basis = "above the last swing high"; }
  }
  if (dist === null) dist = 1.2 * atrV;
  if (dist < minD) { dist = minD; basis += ", widened to the minimum"; }
  if (dist > maxD) { dist = maxD; basis = "capped at the scalp maximum (swing was too far)"; }
  const dir = side === "long" ? 1 : -1;
  return { stop: entry - dir * dist, distance: dist, basis };
}

export type Outcome = "win" | "loss" | "timeout";

/** Walks forward from bar i and returns which of stop/target was hit first (stop first if both in one bar). */
export function simulateBracket(c: HistCandle[], i: number, side: "long" | "short", stop: number, target: number, maxBars: number) {
  const dir = side === "long" ? 1 : -1;
  const end = Math.min(c.length - 1, i + maxBars);
  for (let j = i + 1; j <= end; j++) {
    const hitStop = dir === 1 ? c[j].low <= stop : c[j].high >= stop;
    const hitTarget = dir === 1 ? c[j].high >= target : c[j].low <= target;
    if (hitStop) return { outcome: "loss" as Outcome, exitIdx: j, exitPrice: stop };
    if (hitTarget) return { outcome: "win" as Outcome, exitIdx: j, exitPrice: target };
  }
  return { outcome: "timeout" as Outcome, exitIdx: end, exitPrice: c[end].close };
}

export interface TradeStats {
  trades: number;
  wins: number;
  losses: number;
  timeouts: number;
  winRatePct: number | null;
  lossRatePct: number | null;
  timeoutRatePct: number | null;
  /** Average result per trade in R after fees and slippage. */
  avgNetR: number | null;
  /** Same, before any costs (shows how much of the result the fees take). */
  avgGrossR: number | null;
  /** Average net % of price per trade (before leverage). */
  avgNetPct: number | null;
  profitFactor: number | null;
  maxLosingStreak: number;
  costPerTradeR: number | null;
  /** avgNetR divided by its standard error; under ~2 the result could easily be luck. */
  tStat: number | null;
}

export function summarizeTrades(rs: { outcome: Outcome; netR: number; netPct: number; costR: number }[]): TradeStats {
  const n = rs.length;
  const wins = rs.filter((t) => t.outcome === "win").length, losses = rs.filter((t) => t.outcome === "loss").length;
  const gains = rs.filter((t) => t.netR > 0).reduce((s, t) => s + t.netR, 0);
  const pains = -rs.filter((t) => t.netR < 0).reduce((s, t) => s + t.netR, 0);
  let streak = 0, maxStreak = 0;
  for (const t of rs) { streak = t.netR < 0 ? streak + 1 : 0; maxStreak = Math.max(maxStreak, streak); }
  const pct = (k: number) => (n ? round((k / n) * 100, 1) : null);
  return {
    trades: n,
    wins,
    losses,
    timeouts: n - wins - losses,
    winRatePct: pct(wins),
    lossRatePct: pct(losses),
    timeoutRatePct: pct(n - wins - losses),
    avgNetR: n ? round(rs.reduce((s, t) => s + t.netR, 0) / n, 3) : null,
    avgGrossR: n ? round(rs.reduce((s, t) => s + t.netR + t.costR, 0) / n, 3) : null,
    avgNetPct: n ? round(rs.reduce((s, t) => s + t.netPct, 0) / n, 4) : null,
    profitFactor: pains > 0 ? round(gains / pains, 2) : gains > 0 ? 99 : null,
    maxLosingStreak: maxStreak,
    costPerTradeR: n ? round(rs.reduce((s, t) => s + t.costR, 0) / n, 3) : null,
    tStat: (() => {
      if (n < 2) return null;
      const m = rs.reduce((s, t) => s + t.netR, 0) / n;
      const sd = Math.sqrt(rs.reduce((s, t) => s + (t.netR - m) ** 2, 0) / (n - 1));
      return sd > 0 ? round(m / (sd / Math.sqrt(n)), 2) : null;
    })(),
  };
}

/** Runs the bracket from each chosen bar (no overlapping trades) and nets out costs. */
export function runBrackets(
  c: HistCandle[],
  atrS: (number | null)[],
  entries: { i: number; side: "long" | "short" }[],
  rule: BracketRule = DEFAULT_RULE,
  costs: Costs = DEFAULT_COSTS,
) {
  const res: { i: number; side: "long" | "short"; outcome: Outcome; netR: number; netPct: number; costR: number }[] = [];
  let busyUntil = -1;
  for (const e of entries) {
    if (e.i <= busyUntil || e.i >= c.length - 1) continue;
    const A = atrS[e.i];
    if (A === null || !(A > 0)) continue;
    const entry = c[e.i].close;
    const { stop, distance } = scalpStop(c, e.i, e.side, A, rule);
    const dir = e.side === "long" ? 1 : -1;
    const target = entry + dir * rule.targetR * distance;
    const sim = simulateBracket(c, e.i, e.side, stop, target, rule.maxBars);
    const costPct = 2 * (costs.feePctPerSide + costs.slippagePctPerSide);
    const grossPct = ((sim.exitPrice - entry) * dir / entry) * 100;
    const riskPct = (distance / entry) * 100;
    res.push({ i: e.i, side: e.side, outcome: sim.outcome, netR: (grossPct - costPct) / riskPct, netPct: grossPct - costPct, costR: costPct / riskPct });
    busyUntil = sim.exitIdx;
  }
  return res;
}

export interface WalkForwardOptions {
  /** Direction horizons to score, in bars. */
  horizons: number[];
  /** Bars in the first training window. */
  minTrain: number;
  /** Bars per test chunk (the model is refitted after each chunk on everything before it). */
  testChunk: number;
  thresholds: number[];
  rule?: BracketRule;
  costs?: Costs;
  /** Horizon (bars) whose model drives the bracket trades. */
  tradeHorizon: number;
}

export const DEFAULT_WF: WalkForwardOptions = { horizons: [4, 16], minTrain: 2000, testChunk: 400, thresholds: [0.55, 0.58, 0.6, 0.62], tradeHorizon: 4 };

const labelUp = (c: HistCandle[], i: number, h: number) => (c[i + h].close > c[i].close ? 1 : 0);

/**
 * Walk-forward test: fit on bars [0, t - h) (a gap of h bars so no training label overlaps the
 * test period), predict bars [t, t + chunk), move on. Reports out-of-sample direction accuracy,
 * calibration, and bracket trades taken only when the model was confident, after costs, next to
 * the same bracket taken on every bar (to show whether the model adds anything).
 */
export function walkForward(c: HistCandle[], opts: WalkForwardOptions = DEFAULT_WF) {
  const rule = opts.rule ?? DEFAULT_RULE, costs = opts.costs ?? DEFAULT_COSTS;
  const F = scalpFeatures(c);
  const atrS = atr(c, 14);
  const byH: Record<string, unknown> = {};
  let tradePreds: { i: number; p: number }[] = [];
  for (const h of opts.horizons) {
    const preds: { i: number; p: number; y: number; r: number }[] = [];
    for (let t = opts.minTrain; t < c.length - h; t += opts.testChunk) {
      const X: number[][] = [], y: number[] = [];
      for (let i = 0; i < t - h; i++) if (F[i]) { X.push(F[i]!); y.push(labelUp(c, i, h)); }
      if (X.length < 500) continue;
      const m = fitLogit(X, y);
      for (let i = t; i < Math.min(t + opts.testChunk, c.length - h); i++) if (F[i]) preds.push({ i, p: predictLogit(m, F[i]!), y: labelUp(c, i, h), r: ((c[i + h].close - c[i].close) / c[i].close) * 100 });
    }
    if (h === opts.tradeHorizon) tradePreds = preds.map(({ i, p }) => ({ i, p }));
    byH[`next${h}Bars`] = directionStats(preds, 2 * (costs.feePctPerSide + costs.slippagePctPerSide));
  }
  const allBars = tradePreds.map((x) => x.i);
  const baselineLong = summarizeTrades(runBrackets(c, atrS, allBars.map((i) => ({ i, side: "long" as const })), rule, costs));
  const baselineShort = summarizeTrades(runBrackets(c, atrS, allBars.map((i) => ({ i, side: "short" as const })), rule, costs));
  const byThreshold = opts.thresholds.map((th) => {
    const entries = tradePreds.filter((x) => x.p >= th || x.p <= 1 - th).map((x) => ({ i: x.i, side: (x.p >= th ? "long" : "short") as "long" | "short" }));
    const trades = runBrackets(c, atrS, entries, rule, costs);
    return {
      threshold: th,
      signalBarsPct: tradePreds.length ? round((entries.length / tradePreds.length) * 100, 1) : null,
      all: summarizeTrades(trades),
      longs: summarizeTrades(trades.filter((t) => t.side === "long")),
      shorts: summarizeTrades(trades.filter((t) => t.side === "short")),
    };
  });
  return {
    testedBars: tradePreds.length,
    testedFrom: tradePreds.length ? c[tradePreds[0].i].time : null,
    testedTo: tradePreds.length ? c[tradePreds[tradePreds.length - 1].i].time : null,
    direction: byH,
    brackets: { rule, costs, byThreshold, baselineEveryBarLong: baselineLong, baselineEveryBarShort: baselineShort },
  };
}

/**
 * Direction scores. With returns (r, % move over the horizon) and the round-trip cost, also the
 * average move in the called direction: a model can be right more often than not and still lose
 * if the moves it gets right are smaller than the fees.
 */
export function directionStats(preds: { p: number; y: number; r?: number }[], roundTripCostPct?: number) {
  const n = preds.length;
  if (!n) return null;
  const base = preds.reduce((s, x) => s + x.y, 0) / n;
  const acc = preds.filter((x) => (x.p > 0.5 ? 1 : 0) === x.y).length / n;
  const brier = preds.reduce((s, x) => s + (x.p - x.y) ** 2, 0) / n;
  const brierBase = preds.reduce((s, x) => s + (base - x.y) ** 2, 0) / n;
  const buckets = [[0, 0.4], [0.4, 0.45], [0.45, 0.5], [0.5, 0.55], [0.55, 0.6], [0.6, 1.01]].map(([lo, hi]) => {
    const b = preds.filter((x) => x.p >= lo && x.p < hi);
    return { predictedUp: `${round(lo * 100)}-${round(Math.min(hi, 1) * 100)}%`, bars: b.length, actuallyUpPct: b.length ? round((b.filter((x) => x.y).length / b.length) * 100, 1) : null };
  }).filter((b) => b.bars > 0);
  const confident = (th: number) => {
    const s = preds.filter((x) => x.p >= th || x.p <= 1 - th);
    const right = s.filter((x) => (x.p >= th ? 1 : 0) === x.y).length;
    const withR = s.filter((x) => x.r !== undefined && Number.isFinite(x.r));
    const avgMove = withR.length ? withR.reduce((a, x) => a + (x.p >= th ? 1 : -1) * (x.r as number), 0) / withR.length : null;
    return {
      threshold: th, coveragePct: round((s.length / n) * 100, 1), calls: s.length, hitRatePct: s.length ? round((right / s.length) * 100, 1) : null,
      ...(avgMove === null ? {} : { avgMoveInCallDirectionPct: round(avgMove, 4) }),
    };
  };
  return {
    bars: n,
    baseRateUpPct: round(base * 100, 1),
    accuracyPct: round(acc * 100, 1),
    /** What you'd get by always guessing the more common direction. */
    alwaysMajorityPct: round(Math.max(base, 1 - base) * 100, 1),
    auc: (() => { const v = auc(preds.map((x) => x.p), preds.map((x) => x.y)); return v === null ? null : round(v, 3); })(),
    brier: round(brier, 4),
    brierBaseRate: round(brierBase, 4),
    skillVsBaseRatePct: brierBase > 0 ? round((1 - brier / brierBase) * 100, 2) : null,
    calibration: buckets,
    ...(roundTripCostPct === undefined ? {} : { roundTripCostPct: round(roundTripCostPct, 4) }),
    whenConfident: [0.55, 0.58, 0.6].map(confident),
  };
}
