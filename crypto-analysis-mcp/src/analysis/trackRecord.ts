import type { Candle } from "../lib/types.js";
import type { SignalRecord } from "../lib/signalLog.js";
import { px, round } from "../lib/http.js";

const HOUR = 3_600_000;
const ist = (t: number) => new Date(t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

export interface EvaluatedSignal extends SignalRecord {
  priceAfter: number;
  movePct: number;
  wentUp: boolean;
  calledUp: boolean | null;
  correct: boolean | null;
}

const BUCKETS: [number, number][] = [[0, 40], [40, 45], [45, 50], [50, 55], [55, 60], [60, 101]];

/**
 * Checks saved signals against what price did `horizonHours` later, using hourly candles
 * (price after = open of the first hourly candle starting at or after the target time).
 * A call is "up" above 50%, "down" below 50%; exactly 50% is no call.
 */
export function evaluateSignals(records: SignalRecord[], hourly: Candle[], horizonHours: number, now = Date.now()) {
  const h = horizonHours * HOUR;
  const first = hourly[0]?.time ?? Infinity;
  const last = hourly[hourly.length - 1]?.time ?? -Infinity;
  const evaluated: EvaluatedSignal[] = [];
  let pending = 0, tooOld = 0;
  for (const r of records) {
    const target = r.time + h;
    if (target > now || target > last) { pending++; continue; }
    if (target < first) { tooOld++; continue; }
    const c = hourly.find((k) => k.time >= target);
    if (!c) { pending++; continue; }
    const movePct = ((c.open - r.price) / r.price) * 100;
    const calledUp = r.probabilityUp24hPct > 50 ? true : r.probabilityUp24hPct < 50 ? false : null;
    const wentUp = c.open > r.price;
    evaluated.push({ ...r, priceAfter: c.open, movePct, wentUp, calledUp, correct: calledUp === null ? null : calledUp === wentUp });
  }

  const calls = evaluated.filter((e) => e.correct !== null);
  const hits = calls.filter((e) => e.correct).length;
  const pct = (a: number, b: number) => (b ? round((a / b) * 100, 1) : null);
  const strength = (p: number) => (Math.abs(p - 50) >= 10 ? "strong (60%+ either way)" : Math.abs(p - 50) >= 3 ? "mild (53-59% either way)" : "near coin flip (48-52%)");
  const byStrength: Record<string, { calls: number; hitRatePct: number | null }> = {};
  for (const e of calls) {
    const k = strength(e.probabilityUp24hPct);
    byStrength[k] ??= { calls: 0, hitRatePct: 0 };
    byStrength[k].calls++;
  }
  for (const k of Object.keys(byStrength)) byStrength[k].hitRatePct = pct(calls.filter((e) => strength(e.probabilityUp24hPct) === k && e.correct).length, byStrength[k].calls);

  const calibration = BUCKETS.map(([lo, hi]) => {
    const inB = evaluated.filter((e) => e.probabilityUp24hPct >= lo && e.probabilityUp24hPct < hi);
    return {
      predictedUpRange: `${lo === 0 ? "<" + hi : lo}${lo === 0 ? "" : hi > 100 ? "+" : "-" + (hi - 1)}%`,
      signals: inB.length,
      avgPredictedUpPct: inB.length ? round(inB.reduce((s, e) => s + e.probabilityUp24hPct, 0) / inB.length, 1) : null,
      actuallyUpPct: pct(inB.filter((e) => e.wentUp).length, inB.length),
    };
  }).filter((b) => b.signals > 0);

  const brier = evaluated.length ? evaluated.reduce((s, e) => s + (e.probabilityUp24hPct / 100 - (e.wentUp ? 1 : 0)) ** 2, 0) / evaluated.length : null;
  const right = calls.filter((e) => e.correct), wrong = calls.filter((e) => !e.correct);
  const avgAbs = (xs: EvaluatedSignal[]) => (xs.length ? round(xs.reduce((s, e) => s + Math.abs(e.movePct), 0) / xs.length, 2) : null);
  const days = new Set(evaluated.map((e) => new Date(e.time).toISOString().slice(0, 10))).size;
  const hitRatePct = pct(hits, calls.length);

  const read: string[] = [];
  if (!evaluated.length) read.push(pending ? `No signal is ${horizonHours}h old yet; ${pending} waiting to be checked.` : "No signals saved yet. Every get_signal_score and get_market_report call is saved from now on.");
  else {
    read.push(`${hits} of ${calls.length} direction calls were right after ${horizonHours}h (${hitRatePct}%).`);
    if (brier !== null) read.push(`Probability accuracy (Brier) ${round(brier, 3)} vs 0.25 for always saying 50%: ${brier < 0.25 ? "better than a coin flip" : "no better than a coin flip"} so far.`);
    if (calls.length < 30 || days < 10) read.push(`Only ${calls.length} calls over ${days} day(s): too few to trust the hit rate yet. Calls a few hours apart mostly see the same move, so they are not independent.`);
  }

  // Scalp signals also carry an action; check LONG/SHORT calls on their own (WAIT is no call).
  const acted = evaluated.filter((e) => e.action === "LONG" || e.action === "SHORT");
  const actions = acted.length || records.some((r) => r.action)
    ? {
        calls: acted.length,
        right: acted.filter((e) => (e.action === "LONG") === e.wentUp).length,
        hitRatePct: pct(acted.filter((e) => (e.action === "LONG") === e.wentUp).length, acted.length),
        avgMoveInCallDirectionPct: acted.length ? round(acted.reduce((s, e) => s + (e.action === "LONG" ? e.movePct : -e.movePct), 0) / acted.length, 3) : null,
        waits: evaluated.filter((e) => e.action === "WAIT").length,
        note: "LONG/SHORT calls checked by price direction at the horizon (not by stop/target).",
      }
    : undefined;
  if (actions && acted.length) read.push(`${actions.right} of ${actions.calls} LONG/SHORT scalp calls had price moving their way after ${horizonHours}h (${actions.hitRatePct}%).`);

  return {
    horizonHours,
    actions,
    savedSignals: records.length,
    evaluated: evaluated.length,
    waitingForHorizon: pending,
    olderThanCandleData: tooOld,
    distinctDays: days,
    directionCalls: calls.length,
    hits,
    hitRatePct,
    byStrength,
    calibration,
    brierScore: brier === null ? null : round(brier, 4),
    brierCoinFlip: 0.25,
    avgMoveWhenRightPct: avgAbs(right),
    avgMoveWhenWrongPct: avgAbs(wrong),
    recent: evaluated.slice(-10).reverse().map((e) => ({
      timeIST: ist(e.time),
      tool: e.tool,
      probabilityUpPct: e.probabilityUp24hPct,
      bias: e.bias,
      price: px(e.price),
      priceAfter: px(e.priceAfter),
      movePct: round(e.movePct, 2),
      correct: e.correct,
    })),
    read,
  };
}
