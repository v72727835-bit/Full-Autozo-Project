import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache } from "../src/lib/cache.js";
import { mockFetch, makeCandles } from "./helpers.js";
import { parseDeribitDate, parseFutureSummaries, parseOptionSummaries } from "../src/sources/deribit.js";
import { futuresBasis, maxPain, optionsSnapshot, summarizeExpiry } from "../src/analysis/options.js";
import { parseFlowKlines, type FlowCandle } from "../src/sources/binance.js";
import { cvdSeries, flowWindow, orderFlow, premiumSeries } from "../src/analysis/flow.js";
import { weightedFunding, aggregatedDerivatives } from "../src/analysis/aggregate.js";
import { parseHyperliquid } from "../src/sources/hyperliquid.js";
import { bucketLiquidations, buildLiquidationModel } from "../src/analysis/heatmap.js";
import { hourlyStats, weekdayStats } from "../src/analysis/sessions.js";
import { parseStablecoins } from "../src/sources/onchain.js";
import { stablecoinSummary } from "../src/analysis/onchain.js";
import { computeSignal } from "../src/analysis/signal.js";

beforeEach(() => clearCache());
afterEach(() => vi.unstubAllGlobals());

const DAY = 86_400_000;
const code = (t: number) => {
  const d = new Date(t);
  return `${d.getUTCDate()}${["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"][d.getUTCMonth()]}${String(d.getUTCFullYear()).slice(2)}`;
};

/** A Deribit-like option chain around price 100000 for one expiry. */
function chain(expiryCode: string, F = 100000) {
  const rows: Record<string, unknown>[] = [];
  for (const k of [80000, 90000, 95000, 100000, 105000, 110000, 120000]) {
    const m = (k - F) / F;
    rows.push({ instrument_name: `BTC-${expiryCode}-${k}-C`, mark_iv: 50 - m * 20, open_interest: k === 120000 ? 900 : 100, volume: 10, underlying_price: F, mark_price: 0.01 });
    rows.push({ instrument_name: `BTC-${expiryCode}-${k}-P`, mark_iv: 50 - m * 40, open_interest: k === 90000 ? 700 : 100, volume: 20, underlying_price: F, mark_price: 0.01 });
  }
  return rows;
}

describe("Deribit options", () => {
  it("parses instrument names and expiry dates", () => {
    expect(new Date(parseDeribitDate("18DEC26")).toISOString()).toBe("2026-12-18T08:00:00.000Z");
    expect(Number.isNaN(parseDeribitDate("PERPETUAL"))).toBe(true);
    const rows = parseOptionSummaries([{ instrument_name: "BTC-18DEC26-50000-C", mark_iv: 60, open_interest: 5, volume: 1, underlying_price: 90000, mark_price: 0.4 }, { instrument_name: "BTC-PERPETUAL" }]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ strike: 50000, type: "call", openInterest: 5, expiryCode: "18DEC26" });
  });

  it("max pain is the strike where option holders lose most", () => {
    const rows = parseOptionSummaries([
      { instrument_name: "BTC-18DEC26-95000-P", open_interest: 10, underlying_price: 100000 },
      { instrument_name: "BTC-18DEC26-100000-P", open_interest: 1, underlying_price: 100000 },
      { instrument_name: "BTC-18DEC26-100000-C", open_interest: 1, underlying_price: 100000 },
      { instrument_name: "BTC-18DEC26-105000-C", open_interest: 10, underlying_price: 100000 },
    ]);
    // Only at 100000 does nothing pay out.
    expect(maxPain(rows)).toBe(100000);
  });

  it("summarizes an expiry: ATM IV, skew, put/call, expected move, big strikes", () => {
    const exp = Date.now() + 30 * DAY;
    const s = summarizeExpiry(parseOptionSummaries(chain(code(exp))), Date.now());
    expect(s.atmIvPct).toBe(50);
    // 10% OTM put IV 54 vs 10% OTM call IV 48 -> +6 skew
    expect(s.skew10PctPts).toBe(6);
    expect(s.putCallOiRatio).toBeCloseTo(1300 / 1500, 3);
    expect(s.expectedMovePct).toBeGreaterThan(13);
    expect(s.expectedMovePct).toBeLessThan(15);
    expect(s.biggestCallStrikes[0].strike).toBe(120000);
    expect(s.biggestPutStrikes[0].strike).toBe(90000);
  });

  it("annualizes futures basis and skips the perpetual", () => {
    const now = Date.now();
    const rows = parseFutureSummaries([
      { instrument_name: "BTC-PERPETUAL", mark_price: 100050, estimated_delivery_price: 100000, open_interest: 1e9, funding_8h: 0.0001 },
      { instrument_name: `BTC-${code(now + 73 * DAY)}`, mark_price: 101000, estimated_delivery_price: 100000, open_interest: 5e8 },
    ]);
    expect(rows.find((r) => r.perpetual)?.funding8h).toBe(0.0001);
    const b = futuresBasis(rows, now);
    expect(b).toHaveLength(1);
    expect(b[0].premiumPct).toBe(1);
    expect(b[0].annualizedPct).toBeGreaterThan(4.5);
    expect(b[0].annualizedPct).toBeLessThan(5.5);
  });

  it("builds the options tool from mocked Deribit responses", async () => {
    const exp1 = Date.now() + 6 * DAY, exp2 = Date.now() + 33 * DAY;
    mockFetch([
      [/kind=option/, () => ({ result: [...chain(code(exp1)), ...chain(code(exp2))] })],
      [/kind=future/, () => ({ result: [{ instrument_name: "BTC-PERPETUAL", mark_price: 100000, estimated_delivery_price: 100000, open_interest: 1e9, funding_8h: 0.0002 }] })],
      [/resolution=1D/, () => ({ result: { data: Array.from({ length: 100 }, (_, i) => [Date.now() - (100 - i) * DAY, 0, 0, 0, 40 + (i % 30)]) } })],
      [/resolution=3600/, () => ({ result: { data: Array.from({ length: 48 }, (_, i) => [Date.now() - (48 - i) * 3_600_000, 0, 0, 0, 45 + i * 0.1]) } })],
    ]);
    const r = await optionsSnapshot("BTC");
    expect(r.dvol?.percentile1y).toBeTypeOf("number");
    expect(r.termStructure.length).toBeGreaterThan(0);
    expect(r.deribitPerp?.funding8hPct).toBe(0.02);
    expect(r.read.some((x) => x.includes("skew"))).toBe(true);
    await expect(optionsSnapshot("SOL")).rejects.toThrow(/only for BTC and ETH/);
  });
});

function flow(n: number, buyShare: (i: number) => number, drift = 0.001): FlowCandle[] {
  return makeCandles(n, { drift }).map((c, i) => ({ ...c, takerBuyVolume: c.volume * buyShare(i), quoteVolume: c.volume * c.close, trades: 100 }));
}

describe("order flow", () => {
  it("parses Binance klines with taker buy volume", () => {
    const k = parseFlowKlines([[1000, "1", "2", "0.5", "1.5", "10", 1999, "15", 7, "6", "9", "0"]]);
    expect(k[0]).toMatchObject({ volume: 10, takerBuyVolume: 6, quoteVolume: 15, trades: 7 });
  });

  it("computes CVD and flags absorption", () => {
    const c = flow(60, () => 0.6);
    const s = cvdSeries(c);
    expect(s[s.length - 1].cvd).toBeCloseTo(c.reduce((a, x) => a + 0.2 * x.volume, 0), 6);
    const rising = flowWindow(flow(60, () => 0.6, 0.003), 24)!;
    expect(rising.buyPressurePct).toBeCloseTo(20, 5);
    expect(rising.read).toMatch(/backed by buyers/);
    const absorbed = flowWindow(flow(60, () => 0.6, -0.003), 24)!;
    expect(absorbed.read).toMatch(/absorbed by passive sellers/);
  });

  it("Coinbase premium matches hours", () => {
    const p = premiumSeries([{ time: 1, close: 101 }, { time: 2, close: 100 }], [{ time: 1, close: 100 }, { time: 3, close: 1 }]);
    expect(p).toEqual([{ time: 1, premiumPct: 1 }]);
  });

  it("order flow tool reads spot, perp and the Coinbase premium", async () => {
    const T = 3_600_000, t0 = Math.floor(Date.now() / T) * T - 299 * T;
    const kl = (share: number) => Array.from({ length: 300 }, (_, i) => [t0 + i * T, "100", "101", "99", String(100 + i * 0.01), "10", 0, "1000", 5, String(10 * share), "0", "0"]);
    mockFetch([
      [/fapi\/v1\/klines/, () => kl(0.45)],
      [/api\/v3\/klines/, () => kl(0.6)],
      [/coinbase/, () => Array.from({ length: 300 }, (_, i) => [(t0 + i * T) / 1000, 99, 101, 100, 100 + i * 0.01 + 0.2, 5])],
    ]);
    const r = await orderFlow("BTC", "1h", 168);
    expect(r.perp?.last24?.buyPressurePct).toBeCloseTo(-10, 5);
    expect(r.spot?.last24?.buyPressurePct).toBeCloseTo(20, 5);
    expect(r.read.join(" ")).toMatch(/Spot buyers lead/);
    expect((r.coinbasePremium as { nowPct: number }).nowPct).toBeGreaterThan(0.05);
  });
});

describe("aggregated derivatives", () => {
  it("weights funding by open interest", () => {
    expect(weightedFunding([{ venue: "a", openInterestUsd: 3, funding8hPct: 0.01 }, { venue: "b", openInterestUsd: 1, funding8hPct: 0.05 }, { venue: "c", openInterestUsd: null, funding8hPct: 1 }])).toBe(0.02);
    expect(weightedFunding([{ venue: "c", openInterestUsd: null, funding8hPct: 0.02 }])).toBe(0.02);
  });
  it("parses Hyperliquid asset contexts", () => {
    const a = parseHyperliquid([{ universe: [{ name: "BTC" }, { name: "ETH" }] }, [{ funding: "0.0000125", openInterest: "100", markPx: "100000", oraclePx: "99990", dayNtlVlm: "5" }, {}]]);
    expect(a[0]).toMatchObject({ name: "BTC", fundingHourly: 0.0000125, openInterestCoin: 100, markPrice: 100000 });
  });
  it("combines venues and survives failing ones", async () => {
    mockFetch([
      [/premiumIndex/, () => ({ markPrice: "100000", indexPrice: "100000", lastFundingRate: "0.0001", nextFundingTime: Date.now() })],
      [/openInterestHist/, () => Array.from({ length: 73 }, (_, i) => ({ timestamp: Date.now() - (72 - i) * 3_600_000, sumOpenInterest: String(1000 + i), sumOpenInterestValue: String((1000 + i) * 100000) }))],
      [/fapi\/v1\/fundingRate/, () => Array.from({ length: 21 }, (_, i) => ({ fundingTime: i, fundingRate: "0.0001" }))],
      [/okx.*open-interest\?/, () => ({ code: "0", data: [{ oiCcy: "500", oiUsd: "50000000", ts: "1" }] })],
      [/okx.*funding-rate\?/, () => ({ code: "0", data: [{ fundingRate: "0.0003", fundingTime: "1" }] })],
      [/hyperliquid/, () => [{ universe: [{ name: "BTC" }] }, [{ funding: "0.00005", openInterest: "100", markPx: "100000", oraclePx: "100000", dayNtlVlm: "1" }]]],
    ]);
    const r = await aggregatedDerivatives("BTC");
    const names = r.venues.map((v) => v.venue);
    expect(names).toEqual(expect.arrayContaining(["binance", "okx", "hyperliquid"]));
    expect(r.venues.find((v) => v.venue === "hyperliquid")?.funding8hPct).toBe(0.04);
    expect(r.openInterestChange.binance.change24hPct).toBeGreaterThan(2);
    expect(r.errors.length).toBeGreaterThan(0); // bybit etc. are blocked in tests
    expect(r.oiWeightedFunding8hPct).not.toBeNull();
  });
});

describe("liquidation heatmap model", () => {
  it("adds positions on OI growth, removes liquidated ones, scales on OI drop", () => {
    const T = 3_600_000;
    const bars: FlowCandle[] = [100, 100, 100, 100].map((p, i) => ({ time: i * T, open: p, high: p + 0.2, low: p - 0.2, close: p, volume: 10, takerBuyVolume: 5, quoteVolume: 1000, trades: 1 }));
    const oi = [{ time: 0, openInterest: 100 }, { time: T, openInterest: 200 }, { time: 2 * T, openInterest: 150 }, { time: 3 * T, openInterest: 150 }];
    const m = buildLiquidationModel(oi, bars);
    // 100 coins added, then scaled by 150/200
    expect(m.reduce((a, p) => a + p.size, 0)).toBeCloseTo(75, 6);
    const l100 = m.find((p) => p.side === "long" && p.liq > 99 * 0.99 && p.liq < 100)!;
    expect(l100).toBeTruthy();
    // a wick down through the 100x long liquidation removes it
    const wick = [...bars, { ...bars[3], time: 4 * T, low: 98 }];
    const m2 = buildLiquidationModel([...oi, { time: 4 * T, openInterest: 150 }], wick);
    expect(m2.some((p) => p.side === "long" && p.liq > 98)).toBe(false);
    const b = bucketLiquidations(m2, 100, 30, 1);
    expect(b.some((x) => x.shortLiqUsd > 0 && x.price > 100)).toBe(true);
    expect(b.every((x) => x.price < 100 || x.longLiqUsd === 0)).toBe(true);
  });
});

describe("sessions", () => {
  it("groups by IST hour, session and weekday", () => {
    const h = hourlyStats(makeCandles(500));
    expect(h.byHour).toHaveLength(24);
    expect(h.byHour[5].istHour).toBe("05:30");
    expect(h.sessions.map((s) => s.session)).toContain("US");
    expect(h.byHour.reduce((a, x) => a + (x.samples ?? 0), 0)).toBe(499);
    const w = weekdayStats(makeCandles(100, { tfMs: DAY }));
    expect(w.byDay).toHaveLength(7);
    expect(w.weekendVsWeekday.weekend?.samples).toBeGreaterThan(20);
  });
});

describe("stablecoins", () => {
  it("sums USD stablecoins and reads the trend", () => {
    const rows = parseStablecoins({ peggedAssets: [
      { symbol: "USDT", name: "Tether", pegType: "peggedUSD", circulating: { peggedUSD: 101 }, circulatingPrevDay: { peggedUSD: 100.5 }, circulatingPrevWeek: { peggedUSD: 100 }, circulatingPrevMonth: { peggedUSD: 95 } },
      { symbol: "EURC", name: "Euro", pegType: "peggedEUR", circulating: { peggedEUR: 5 } },
    ] });
    expect(rows).toHaveLength(1);
    const s = stablecoinSummary(rows);
    expect(s.change7dPct).toBe(1);
    expect(s.read).toMatch(/growing fast/);
  });
});

describe("signal score", () => {
  it("is bullish when independent factors agree, and stays inside 22-78%", () => {
    const bull = computeSignal({
      technicalScore: 60,
      setup: { matches: 80, forward: { next24Bars: { upPct: 70, samples: 80 } } },
      fundingWeighted8hPct: -0.01, longShortRatio: 0.9, perpBuyPressurePct: 5, spotBuyPressurePct: 6, coinbasePremiumPct: 0.08,
      optionsSkew30d: -2, putCallOi: 0.5, fearGreed: 25, dxyChange5dPct: -1, spxChange5dPct: 2, spxCorrelation30d: 0.5,
      stablecoinChange7dPct: 0.6, liqAboveUsd3pct: 3e8, liqBelowUsd3pct: 1e8,
    });
    expect(bull.bias).toBe("bullish");
    expect(bull.confidence).toBe("high");
    expect(bull.probabilityUp24hPct).toBeGreaterThan(60);
    expect(bull.probabilityUp24hPct).toBeLessThanOrEqual(78);
    expect(bull.dataCoveragePct).toBe(100);
    const bear = computeSignal({ technicalScore: -70, fundingWeighted8hPct: 0.06, longShortRatio: 3, fearGreed: 90, perpBuyPressurePct: -8, spotBuyPressurePct: -6 });
    expect(bear.bias).toBe("bearish");
    expect(bear.probabilityUp24hPct).toBeGreaterThanOrEqual(22);
    expect(bear.probabilityUp24hPct).toBeLessThan(45);
    expect(bear.strongestAgainst.length).toBeGreaterThan(0);
    const none = computeSignal({});
    expect(none).toMatchObject({ compositeScore: 0, probabilityUp24hPct: 50, confidence: "low" });
  });
});
