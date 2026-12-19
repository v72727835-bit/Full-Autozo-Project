import { atr, ema, rsi } from "./indicators.js";
import { DEFAULT_COSTS, DEFAULT_RULE, runBrackets, summarizeTrades, type BracketRule, type Costs, type TradeStats } from "./scalpModel.js";
import type { HistCandle } from "../sources/history.js";

/**
 * Classic short-term setups as fixed rules (no fitting, parameters chosen up front, not tuned on
 * the test data). Each is tested with the same scalp bracket and costs as the model, so the
 * numbers are comparable and honest.
 */
export const SETUPS = {
  trendPullback: "Trend pullback: EMA50 above EMA200 and price above EMA200, RSI dips under 40 and closes back above it (long; mirror for short)",
  rangeFade: "Range fade: close in the bottom 5% of the last 96 bars (24h on 15m) with RSI under 30 (long; mirror for short)",
  breakout: "Breakout: close above the last 96-bar high (24h on 15m) on volume 1.5x normal (long; mirror for short)",
} as const;
export type SetupName = keyof typeof SETUPS;

/** Bars where each setup fires, with its side. Uses only data up to the bar. */
export function setupSignals(c: HistCandle[]): Record<SetupName, { i: number; side: "long" | "short" }[]> {
  const closes = c.map((x) => x.close);
  const e50 = ema(closes, 50), e200 = ema(closes, 200);
  const r = rsi(closes, 14);
  const out: Record<SetupName, { i: number; side: "long" | "short" }[]> = { trendPullback: [], rangeFade: [], breakout: [] };
  const W = 96;
  for (let i = Math.max(200, W + 1); i < c.length; i++) {
    const x = c[i];
    const R = r[i], Rp = r[i - 1], E50 = e50[i], E200 = e200[i];
    if (R === null || Rp === null || E50 === null || E200 === null) continue;
    if (E50 > E200 && x.close > E200 && Rp < 40 && R >= 40) out.trendPullback.push({ i, side: "long" });
    if (E50 < E200 && x.close < E200 && Rp > 60 && R <= 60) out.trendPullback.push({ i, side: "short" });
    let hi = -Infinity, lo = Infinity, vol = 0;
    for (let k = i - W; k < i; k++) { hi = Math.max(hi, c[k].high); lo = Math.min(lo, c[k].low); vol += c[k].volume; }
    const pos = hi > lo ? (x.close - lo) / (hi - lo) : 0.5;
    if (pos <= 0.05 && R < 30) out.rangeFade.push({ i, side: "long" });
    if (pos >= 0.95 && R > 70) out.rangeFade.push({ i, side: "short" });
    const volOk = x.volume >= 1.5 * (vol / W);
    if (x.close > hi && volOk) out.breakout.push({ i, side: "long" });
    if (x.close < lo && volOk) out.breakout.push({ i, side: "short" });
  }
  return out;
}

export interface SetupResult {
  setup: SetupName;
  rule: string;
  all: TradeStats;
  longs: TradeStats;
  shorts: TradeStats;
  /** Passed the same bar as the model: 30+ trades, > +0.05R after costs, profit factor > 1.1, t >= 1.5. */
  testedEdge: boolean;
}

export function hasEdge(t: TradeStats) {
  return t.trades >= 30 && (t.avgNetR ?? -1) > 0.05 && (t.profitFactor ?? 0) > 1.1 && (t.tStat ?? 0) >= 1.5;
}

/** Tests every setup on bars from `fromIndex` on (so it covers the same period as the model test). */
export function testSetups(c: HistCandle[], fromIndex = 0, rule: BracketRule = DEFAULT_RULE, costs: Costs = DEFAULT_COSTS): SetupResult[] {
  const sig = setupSignals(c);
  const A = atr(c, 14);
  return (Object.keys(SETUPS) as SetupName[]).map((name) => {
    const trades = runBrackets(c, A, sig[name].filter((e) => e.i >= fromIndex), rule, costs);
    const all = summarizeTrades(trades);
    return {
      setup: name,
      rule: SETUPS[name],
      all,
      longs: summarizeTrades(trades.filter((t) => t.side === "long")),
      shorts: summarizeTrades(trades.filter((t) => t.side === "short")),
      testedEdge: hasEdge(all),
    };
  });
}

/** Setups firing on the last closed bar. */
export function setupsNow(c: HistCandle[]) {
  const sig = setupSignals(c);
  const last = c.length - 1;
  return (Object.keys(SETUPS) as SetupName[]).flatMap((name) => sig[name].filter((e) => e.i === last).map((e) => ({ setup: name, side: e.side })));
}
