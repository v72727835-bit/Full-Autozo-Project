import { describe, expect, it } from "vitest";
import { buildTrendSignal, donchianState, trendBacktest, trendSides, trendStats, TREND_RULE } from "../src/analysis/trend.js";
import { directionStats } from "../src/analysis/scalpModel.js";
import type { HistCandle } from "../src/sources/history.js";

const H1 = 3_600_000;

/** 1h candles following a path of drifts (per-bar % move) with small noise. */
function path(legs: { bars: number; drift: number }[], seed = 5): HistCandle[] {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5;
  const out: HistCandle[] = [];
  let p = 100, t = Date.UTC(2025, 0, 1);
  for (const leg of legs) for (let k = 0; k < leg.bars; k++) {
    const o = p;
    p = p * (1 + leg.drift / 100 + rnd() * 0.004);
    out.push({ time: t, open: o, high: Math.max(o, p) * 1.001, low: Math.min(o, p) * 0.999, close: p, volume: 1000 });
    t += H1;
  }
  return out;
}

describe("trend signal", () => {
  it("is flat until the slow EMA has history, then follows the trend", () => {
    const c = path([{ bars: 1500, drift: 0.05 }, { bars: 1500, drift: -0.05 }]);
    const s = trendSides(c);
    expect(s.slice(0, TREND_RULE.slow).every((v) => v === 0)).toBe(true);
    expect(s[1400]).toBe(1);
    expect(s.at(-1)).toBe(-1);
  });

  it("never looks ahead: the side on a bar is the same with or without later candles", () => {
    const c = path([{ bars: 1200, drift: 0.03 }, { bars: 900, drift: -0.04 }, { bars: 900, drift: 0.04 }]);
    const full = trendSides(c);
    for (const k of [900, 1500, 2100, 2700]) expect(trendSides(c.slice(0, k))).toEqual(full.slice(0, k));
  });

  it("makes money on clean trends, pays costs on every switch, and beats buy-and-hold on up-down-up", () => {
    const c = path([{ bars: 1200, drift: 0.04 }, { bars: 1200, drift: -0.04 }, { bars: 1200, drift: 0.04 }]);
    const s = trendSides(c);
    const bt = trendBacktest(c, s, TREND_RULE.slow);
    expect(bt.closedTrades.trades).toBeGreaterThanOrEqual(2);
    expect(bt.strategyReturnPct).toBeGreaterThan(bt.buyHoldReturnPct);
    const free = trendBacktest(c, s, TREND_RULE.slow, { feePctPerSide: 0, slippagePctPerSide: 0 });
    expect(free.strategyReturnPct).toBeGreaterThan(bt.strategyReturnPct);
    expect(bt.maxDrawdownPct).toBeLessThanOrEqual(0);
    const t = bt.trades[0];
    const dir = t.side === "long" ? 1 : -1;
    expect(t.netPct).toBeCloseTo(((t.exitPrice - t.entryPrice) * dir / t.entryPrice) * 100 - 2 * 0.069, 2);
  });

  it("summarises wins, losses and payoff", () => {
    const mk = (netPct: number) => ({ side: "long" as const, entryTime: 0, entryPrice: 1, exitTime: 1, exitPrice: 1, netPct, bars: 48, open: false });
    const st = trendStats([mk(10), mk(-2), mk(-2), mk(-2), mk(6)]);
    expect(st.winRatePct).toBe(40);
    expect(st.payoff).toBe(4);
    expect(st.profitFactor).toBeCloseTo(16 / 6, 2);
    expect(st.maxLosingStreak).toBe(3);
    expect(st.avgHoldDays).toBe(2);
  });

  it("builds a readable signal with the current side and a 20-day breakout check", () => {
    const c = path([{ bars: 1500, drift: 0.04 }, { bars: 700, drift: -0.08 }]);
    const r = buildTrendSignal(c);
    expect(r.fittedToData).toBe(false);
    expect(r.now.side).toBe("SHORT");
    expect(r.now.donchian20d.side).toBe("short");
    expect(r.now.donchian20d.agrees).toBe(true);
    expect(r.read.join(" ")).toMatch(/Trend is SHORT/);
    expect(donchianState(c).low20d).toBeLessThan(donchianState(c).high20d!);
  });
});

describe("direction stats with returns", () => {
  it("reports the average move in the called direction next to the cost", () => {
    const preds = [
      { p: 0.7, y: 1, r: 0.05 }, { p: 0.7, y: 1, r: 0.03 }, { p: 0.7, y: 0, r: -0.5 }, { p: 0.3, y: 0, r: -0.02 },
    ];
    const d = directionStats(preds, 0.138)!;
    expect(d.roundTripCostPct).toBe(0.138);
    const w = d.whenConfident.find((x) => x.threshold === 0.6)!;
    expect(w.hitRatePct).toBe(75);
    expect(w.avgMoveInCallDirectionPct).toBeCloseTo((0.05 + 0.03 - 0.5 + 0.02) / 4, 4);
  });
});
