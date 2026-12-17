import { describe, expect, it } from "vitest";
import { candlePatterns, classicPivots, fibonacci, findSwings, supportResistance } from "../src/analysis/levels.js";
import { liquidationPrice, tradeRisk } from "../src/analysis/risk.js";
import { analyzeCandles, confluence } from "../src/analysis/technical.js";
import { analyzeOrderbook } from "../src/analysis/orderbook.js";
import { aggregateCandles, parseTimeframe } from "../src/lib/timeframes.js";
import { normalizeSymbol } from "../src/lib/symbols.js";
import { makeCandles } from "./helpers.js";

const mk = (prices: number[]) => prices.map((p, i) => ({ time: i * 60_000, open: p, high: p + 1, low: p - 1, close: p, volume: 1 }));

describe("swings and levels", () => {
  it("finds a swing high and low", () => {
    const c = mk([10, 11, 12, 15, 12, 11, 10, 8, 5, 8, 10, 11, 12]);
    const s = findSwings(c, 3, 3);
    expect(s.find((x) => x.type === "high")?.price).toBe(16);
    expect(s.find((x) => x.type === "low")?.price).toBe(4);
  });
  it("clusters repeated touches into one stronger level", () => {
    const prices = [100, 105, 110, 105, 100, 105, 110, 105, 100, 105, 110, 105, 100, 103, 106];
    const sr = supportResistance(mk(prices), 2, { left: 2, right: 2 });
    expect(sr.supports[0].touches).toBeGreaterThanOrEqual(2);
    expect(Math.round(sr.supports[0].price)).toBe(99);
    expect(Math.round(sr.resistances[0].price)).toBe(111);
  });
  it("classic pivots", () => {
    const p = classicPivots(110, 90, 100);
    expect(p.pivot).toBe(100);
    expect(p.r1).toBe(110);
    expect(p.s1).toBe(90);
    expect(p.r2).toBe(120);
    expect(p.s2).toBe(80);
  });
  it("fibonacci of an up-move", () => {
    const f = fibonacci(mk([100, 120, 150, 200]));
    expect(f.direction).toBe("up-move");
    expect(f.levels["0.5"]).toBeCloseTo(201 - (201 - 99) * 0.5);
  });
  it("detects a bullish engulfing on the last closed candle", () => {
    const c = [
      { time: 0, open: 10, high: 10.5, low: 9, close: 10, volume: 1 },
      { time: 1, open: 10, high: 10.1, low: 9, close: 9.2, volume: 1 },
      { time: 2, open: 9.1, high: 10.6, low: 9, close: 10.5, volume: 1 },
      { time: 3, open: 10.5, high: 10.6, low: 10.4, close: 10.5, volume: 1 },
    ];
    expect(candlePatterns(c)).toContain("bullish engulfing");
  });
});

describe("technical analysis", () => {
  it("uptrend scores bullish, downtrend bearish", () => {
    const up = analyzeCandles(makeCandles(300, { drift: 0.003 }), "1h");
    const down = analyzeCandles(makeCandles(300, { drift: -0.003 }), "1h");
    expect(up.trend).toBe("bullish");
    expect(up.score).toBeGreaterThan(25);
    expect(down.trend).toBe("bearish");
    expect(down.score).toBeLessThan(-25);
    expect(up.levels.supports.every((l) => l.price < up.close)).toBe(true);
    expect(up.levels.resistances.every((l) => l.price > up.close)).toBe(true);
    const c = confluence([up, { ...down, timeframe: "15m" }]);
    expect(c.score).toBeGreaterThan(0); // the 1h counts double the 15m
    expect(c.bullishLeanPct + c.bearishLeanPct).toBe(100);
  });
  it("needs at least 30 candles", () => {
    expect(() => analyzeCandles(makeCandles(10), "1h")).toThrow();
  });
});

describe("risk", () => {
  it("long R:R, liquidation and sizing", () => {
    const r = tradeRisk({ side: "long", entry: 100, stopLoss: 95, takeProfits: [110], leverage: 10, accountBalance: 1000, riskPercent: 1, feeRate: 0.0005 });
    expect(r.targets[0].riskReward).toBe(2);
    expect(r.estimatedLiquidationPrice).toBeCloseTo(90.5);
    expect(r.sizing!.suggestedQuantity).toBeCloseTo(10 / (5 + 195 * 0.0005), 4);
    expect(r.targets[0].roiOnMarginPct).toBe(100);
    expect(r.warnings.some((w) => w.includes("beyond the estimated liquidation"))).toBe(false);
  });
  it("warns when the stop is beyond liquidation", () => {
    const r = tradeRisk({ side: "long", entry: 100, stopLoss: 95, takeProfits: [110], leverage: 25 });
    expect(r.warnings.some((w) => w.includes("beyond the estimated liquidation"))).toBe(true);
  });
  it("short side math", () => {
    expect(liquidationPrice("short", 100, 10)).toBeCloseTo(109.5);
    const r = tradeRisk({ side: "short", entry: 100, stopLoss: 102, takeProfits: [96, 94], currentPrice: 99 });
    expect(r.targets.map((t) => t.riskReward)).toEqual([2, 3]);
    expect(r.current!.unrealizedR).toBe(0.5);
  });
  it("rejects a stop on the wrong side", () => {
    expect(() => tradeRisk({ side: "long", entry: 100, stopLoss: 101 })).toThrow();
  });
});

describe("helpers", () => {
  it("normalizes symbols", () => {
    expect(normalizeSymbol("btc")).toMatchObject({ linear: "BTCUSDT", coindcx: "B-BTC_USDT" });
    expect(normalizeSymbol("B-ETH_USDT").linear).toBe("ETHUSDT");
    expect(normalizeSymbol("sol/usdt").coindcx).toBe("B-SOL_USDT");
    expect(normalizeSymbol("BTCINR").linear).toBe("BTCUSDT");
    expect(() => normalizeSymbol("bad symbol!!")).toThrow();
  });
  it("parses timeframes", () => {
    expect(parseTimeframe("60m")).toBe("1h");
    expect(parseTimeframe("1D")).toBe("1d");
    expect(() => parseTimeframe("3h")).toThrow();
  });
  it("aggregates 1h into aligned 4h candles", () => {
    const h = makeCandles(48, { tfMs: 3_600_000, startTime: Date.UTC(2026, 0, 1, 0) });
    const four = aggregateCandles(h, "4h", "1h");
    expect(four).toHaveLength(12);
    expect(four[0].open).toBe(h[0].open);
    expect(four[0].close).toBe(h[3].close);
    expect(four[0].high).toBe(Math.max(...h.slice(0, 4).map((c) => c.high)));
    expect(four[0].volume).toBeCloseTo(h.slice(0, 4).reduce((s, c) => s + c.volume, 0));
  });
  it("order book imbalance and walls", () => {
    const ob = analyzeOrderbook({ bids: [[99.9, 10], [99.5, 50]], asks: [[100.1, 5], [100.5, 5]] });
    expect(ob.mid).toBe(100);
    expect(ob.bidWalls[0].price).toBe(99.5);
    expect(ob.depth.find((d) => d.withinPct === 1)!.imbalance).toBeGreaterThan(0.2);
  });
});
