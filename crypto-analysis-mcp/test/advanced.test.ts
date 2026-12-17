import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache } from "../src/lib/cache.js";
import { makeCandles, mockFetch } from "./helpers.js";
import { fixtureRoutes } from "./fixtures.js";
import { marketStructure } from "../src/analysis/structure.js";
import { volumeProfile } from "../src/analysis/volumeProfile.js";
import { volatilityRegime } from "../src/analysis/volatility.js";
import { atrBracketBacktest, similarSetups } from "../src/analysis/backtest.js";
import { fundingExtremes, liquidityMap, marketContext, oiPriceDivergence, positioningExtremes } from "../src/analysis/context.js";
import { returnCorrelation, economicCalendar } from "../src/sources/macro.js";
import { scanMarket, tradePlan } from "../src/analysis/plan.js";
import { marketReport } from "../src/analysis/report.js";
import type { Candle } from "../src/lib/types.js";

beforeEach(() => clearCache());
afterEach(() => vi.unstubAllGlobals());

const zigzag = (pts: number[], per = 6): Candle[] => {
  const out: Candle[] = [];
  for (let k = 0; k < pts.length - 1; k++)
    for (let j = 0; j < per; j++) {
      const p = pts[k] + ((pts[k + 1] - pts[k]) * j) / per;
      out.push({ time: out.length * 3_600_000, open: p, high: p + 0.5, low: p - 0.5, close: p, volume: 10 });
    }
  return out;
};

describe("market structure", () => {
  it("labels an uptrend of higher highs / higher lows and a bullish BOS", () => {
    const c = zigzag([100, 110, 104, 116, 108, 122, 113, 130, 120, 135]);
    const m = marketStructure(c, 2, 2);
    expect(m.structure).toMatch(/^uptrend/);
    expect(m.recentSwingHighs.every((s) => s.tag === "HH")).toBe(true);
    expect(m.lastBreak?.direction).toBe("bullish");
  });
  it("labels a downtrend and a CHoCH when an uptrend breaks down", () => {
    const down = marketStructure(zigzag([200, 190, 196, 182, 188, 172, 180, 160, 168, 150]), 2, 2);
    expect(down.structure).toMatch(/^downtrend/);
    const flip = marketStructure(zigzag([100, 110, 104, 116, 108, 122, 113, 95, 101, 90]), 2, 2);
    expect(flip.recentBreaks.some((b) => b.type === "CHoCH" && b.direction === "bearish")).toBe(true);
    expect(flip.lastBreak?.direction).toBe("bearish");
  });
});

describe("volume profile", () => {
  it("POC sits where most volume traded and the value area holds ~70%", () => {
    const c: Candle[] = [];
    for (let i = 0; i < 100; i++) c.push({ time: i, open: 100, high: 101, low: 99, close: 100, volume: 100 });
    for (let i = 0; i < 20; i++) c.push({ time: 100 + i, open: 110, high: 111, low: 109, close: 110, volume: 5 });
    const vp = volumeProfile(c, 24);
    expect(Math.abs(vp.poc - 100)).toBeLessThan(1.5);
    expect(vp.valueAreaLow).toBeLessThanOrEqual(100);
    expect(vp.valueAreaHigh).toBeLessThan(109);
    expect(vp.priceVsValueArea).toMatch(/above value/);
  });
});

describe("volatility regime", () => {
  it("detects compression after a quiet stretch", () => {
    const loud = makeCandles(250, { drift: 0 });
    const quiet = loud.concat(Array.from({ length: 40 }, (_, i) => {
      const p = loud[loud.length - 1].close * (1 + (i % 2 ? 0.0003 : -0.0003));
      return { time: loud[loud.length - 1].time + (i + 1) * 3_600_000, open: p, high: p * 1.0003, low: p * 0.9997, close: p, volume: 50 };
    }));
    const v = volatilityRegime(quiet, "1h");
    expect(v.regime).toMatch(/^compressed/);
    expect(v.atrPercentile).toBeLessThanOrEqual(20);
    expect(v.historicalVol20Pct).toBeLessThan(v.historicalVol50Pct);
  });
});

describe("backtests", () => {
  it("similar setups: counts matches and forward returns", () => {
    const s = similarSetups(makeCandles(1000, { drift: 0.001 }), [6, 12]);
    expect(s.matches).toBeGreaterThan(5);
    expect(s.forward.next6Bars!.samples).toBe(s.matches);
    expect(s.forward.next6Bars!.upPct).toBeGreaterThanOrEqual(0);
  });
  it("ATR bracket: longs win more in an uptrend than shorts", () => {
    const c = makeCandles(1000, { drift: 0.002 });
    const long = atrBracketBacktest(c, { side: "long", stopAtr: 1.5, targetAtr: 3, horizon: 48 });
    const short = atrBracketBacktest(c, { side: "short", stopAtr: 1.5, targetAtr: 3, horizon: 48 });
    expect(long.trades).toBeGreaterThan(20);
    expect(long.wins + long.losses + long.timeouts).toBe(long.trades);
    expect(long.winRatePct!).toBeGreaterThan(short.winRatePct!);
    expect(long.avgRPerTrade!).toBeGreaterThan(short.avgRPerTrade!);
    expect(long.breakevenWinRatePct).toBeCloseTo(33.3, 1);
  });
});

describe("context math", () => {
  it("correlation of a series with itself is 1 and with its inverse is -1", () => {
    const a = makeCandles(120, { tfMs: 864e5 }).map((c) => ({ time: c.time, close: c.close }));
    const inv = a.map((x) => ({ time: x.time, close: 1e9 / x.close }));
    expect(returnCorrelation(a, a).correlation).toBeCloseTo(1, 5);
    expect(returnCorrelation(a, inv).correlation).toBeCloseTo(-1, 5);
  });
  it("funding extremes flags a spike", () => {
    const h = Array.from({ length: 90 }, (_, i) => ({ time: i, rate: 0.0001 + (i % 3) * 0.00001 }));
    h.push({ time: 91, rate: 0.001 });
    const f = fundingExtremes(h);
    expect(f.percentile).toBe(100);
    expect(f.zScore).toBeGreaterThan(2);
    expect(f.read).toMatch(/extreme high/);
  });
  it("OI vs price reads all four cases", () => {
    const t = (h: number) => h * 3_600_000;
    const candles = (p0: number, p1: number): Candle[] => [0, 24].map((h, i) => ({ time: t(h), open: 0, high: 0, low: 0, close: i ? p1 : p0, volume: 0 }));
    const oi = (a: number, b: number) => [{ time: t(0), openInterest: a }, { time: t(24), openInterest: b }];
    expect(oiPriceDivergence(oi(100, 110), candles(100, 105), [24])[0].read).toMatch(/new longs/);
    expect(oiPriceDivergence(oi(100, 110), candles(100, 95), [24])[0].read).toMatch(/new shorts/);
    expect(oiPriceDivergence(oi(110, 100), candles(100, 105), [24])[0].read).toMatch(/short covering/);
    expect(oiPriceDivergence(oi(110, 100), candles(100, 95), [24])[0].read).toMatch(/long liquidation/);
  });
});

describe("new data tools (fixtures)", () => {
  it("economic calendar: high-impact USD only, sorted, IST time", async () => {
    mockFetch(fixtureRoutes);
    const e = await economicCalendar();
    expect(e.map((x) => x.title)).toEqual(["Unemployment Claims", "CPI m/m", "FOMC Statement"]);
    expect(e[1].timeIST).toBeTruthy();
    expect(e[1].hoursFromNow).toBeCloseTo(10, 0);
  });
  it("market context", async () => {
    mockFetch(fixtureRoutes);
    const m = await marketContext("BTC");
    expect(Object.keys(m.correlations)).toEqual(expect.arrayContaining(["ETH", "SP500", "GOLD", "DXY"]));
    expect(m.ethBtc).toBeTruthy();
    expect(m.read.length).toBeGreaterThan(1);
    expect(m.errors).toEqual([]);
  });
  it("positioning extremes", async () => {
    mockFetch(fixtureRoutes);
    const p = await positioningExtremes("BTC");
    expect(p.funding90d!.periods).toBe(270);
    expect(p.funding90d!.read).toMatch(/extreme high/);
    expect(p.oiVsPrice!.length).toBe(3);
    expect(p.errors).toEqual([]);
  });
  it("liquidity map merges three books", async () => {
    mockFetch(fixtureRoutes);
    const l = await liquidityMap("BTC");
    expect(l.exchanges).toEqual(["binance", "bybit", "coindcx"]);
    expect(l.strongestBidZones[0].bidUsd).toBeGreaterThan(0);
    expect(l.estimatedLiquidationZones).toBeTruthy();
  });
  it("trade plan gives a long and a short with stops on the right side", async () => {
    mockFetch(fixtureRoutes);
    const p = await tradePlan("BTC", "1h", { leverage: 10, accountBalance: 1000, riskPercent: 1 });
    expect(p.long.stopLoss).toBeLessThan(p.long.entry);
    expect(p.short.stopLoss).toBeGreaterThan(p.short.entry);
    expect(p.long.targets[0]).toBeGreaterThan(p.long.entry);
    expect(p.short.targets[0]).toBeLessThan(p.short.entry);
    expect(p.long.pastResults.allBars.trades).toBeGreaterThan(0);
    expect(["long", "short"].includes(p.favoredSide) || p.favoredSide.startsWith("neither")).toBe(true);
  });
  it("scanner ranks coins", async () => {
    mockFetch(fixtureRoutes);
    const s = await scanMarket(["BTC", "ETH", "SOL"], "4h");
    expect(s.scanned).toBe(3);
    expect((s.strongest[0].score as number) >= (s.weakest[0].score as number)).toBe(true);
  });
  it("full report now includes structure, setups, positioning and calendar", async () => {
    mockFetch(fixtureRoutes);
    const r = await marketReport("BTC", ["1h", "4h"]);
    expect(r.similarSetups?.matches).toBeGreaterThan(0);
    expect(r.positioningExtremes?.funding90d).toBeTruthy();
    expect(r.economicCalendar?.[0].title).toBe("CPI m/m");
    expect(r.summary.join(" ")).toMatch(/structure/);
    expect(r.summary.join(" ")).toMatch(/US data within 48h: CPI m\/m \(High,/);
    expect(r.errors.filter((e) => !/deribit|okx|hyperliquid|coinbase|defillama|coingecko|coinmetrics|bitcoindata|fed|treasury|nyfed|research|kraken/.test(e))).toEqual([]);
  }, 30_000);
});
