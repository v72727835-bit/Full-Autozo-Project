import { describe, expect, it } from "vitest";
import { adx, atr, bollinger, ema, lastValue, macd, obv, rsi, sma, stochRsi, trueRange, vwap } from "../src/analysis/indicators.js";
import { makeCandles } from "./helpers.js";

describe("moving averages", () => {
  it("SMA", () => {
    expect(sma([1, 2, 3, 4, 5], 3)).toEqual([null, null, 2, 3, 4]);
  });
  it("EMA seeded with SMA then smoothed with k=2/(n+1)", () => {
    const e = ema([1, 2, 3, 4, 5], 3);
    expect(e.slice(0, 2)).toEqual([null, null]);
    expect(e[2]).toBeCloseTo(2);
    expect(e[3]).toBeCloseTo(4 * 0.5 + 2 * 0.5);
    expect(e[4]).toBeCloseTo(5 * 0.5 + 3 * 0.5);
  });
});

describe("RSI (Wilder)", () => {
  // Classic worked example (Wilder / StockCharts): first RSI(14) ~ 70.5
  const closes = [44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.1, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28, 46.0, 46.03, 46.41, 46.22, 45.64];
  const r = rsi(closes, 14);
  it("matches the reference values", () => {
    expect(r[13]).toBeNull();
    expect(r[14]!).toBeCloseTo(70.5, 0);
    expect(r[15]!).toBeCloseTo(66.3, 0);
    expect(r[19]!).toBeCloseTo(58.0, 0);
  });
  it("is 100 on a straight rise and between 0 and 100 otherwise", () => {
    expect(lastValue(rsi([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16], 14))).toBe(100);
    const rr = rsi(makeCandles(200).map((c) => c.close)).filter((x) => x !== null) as number[];
    expect(Math.min(...rr)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...rr)).toBeLessThanOrEqual(100);
  });
});

describe("MACD", () => {
  it("line = EMA12 - EMA26, hist = line - signal", () => {
    const closes = makeCandles(150).map((c) => c.close);
    const m = macd(closes);
    const e12 = ema(closes, 12), e26 = ema(closes, 26);
    const i = 120;
    expect(m.line[i]!).toBeCloseTo(e12[i]! - e26[i]!, 8);
    expect(m.hist[i]!).toBeCloseTo(m.line[i]! - m.signal[i]!, 8);
    expect(m.signal[25 + 7]).toBeNull();
    expect(m.signal[25 + 8]).not.toBeNull();
  });
});

describe("Bollinger", () => {
  it("bands are mid +/- 2 population stdev", () => {
    const b = bollinger([2, 4, 4, 4, 5, 5, 7, 9], 8, 2);
    expect(b.mid[7]).toBe(5);
    expect(b.upper[7]).toBeCloseTo(9);
    expect(b.lower[7]).toBeCloseTo(1);
  });
});

describe("ATR / true range", () => {
  it("true range uses the previous close", () => {
    const c = [
      { time: 0, open: 10, high: 11, low: 9, close: 10, volume: 1 },
      { time: 1, open: 12, high: 13, low: 12, close: 12.5, volume: 1 },
    ];
    expect(trueRange(c)).toEqual([2, 3]);
  });
  it("Wilder smoothing", () => {
    const c = makeCandles(40);
    const tr = trueRange(c);
    const a = atr(c, 14);
    const first = tr.slice(0, 14).reduce((x, y) => x + y) / 14;
    expect(a[13]).toBeCloseTo(first, 8);
    expect(a[14]).toBeCloseTo((first * 13 + tr[14]) / 14, 8);
  });
});

describe("ADX", () => {
  it("strong uptrend: +DI > -DI and ADX high", () => {
    const c = makeCandles(200, { drift: 0.006, seed: 9 });
    const a = adx(c, 14);
    expect(lastValue(a.plusDI)!).toBeGreaterThan(lastValue(a.minusDI)!);
    expect(lastValue(a.adx)!).toBeGreaterThan(25);
    expect(lastValue(a.adx)!).toBeLessThanOrEqual(100);
  });
  it("downtrend: -DI > +DI", () => {
    const c = makeCandles(200, { drift: -0.006, seed: 9 });
    const a = adx(c, 14);
    expect(lastValue(a.minusDI)!).toBeGreaterThan(lastValue(a.plusDI)!);
  });
});

describe("other", () => {
  it("Stoch RSI stays in 0..100", () => {
    const s = stochRsi(makeCandles(200).map((c) => c.close));
    const ks = s.k.filter((x) => x !== null) as number[];
    expect(ks.length).toBeGreaterThan(100);
    expect(Math.min(...ks)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ks)).toBeLessThanOrEqual(100);
  });
  it("OBV adds volume on up closes and subtracts on down closes", () => {
    const c = [10, 11, 10.5, 10.5].map((close, i) => ({ time: i, open: close, high: close, low: close, close, volume: 5 + i }));
    expect(obv(c)).toEqual([0, 6, -1, -1]);
  });
  it("VWAP of equal-volume candles is the mean typical price", () => {
    const c = [
      { time: 0, open: 1, high: 3, low: 1, close: 2, volume: 1 },
      { time: 1, open: 1, high: 6, low: 3, close: 3, volume: 1 },
    ];
    expect(vwap(c)).toBeCloseTo((2 + 4) / 2);
  });
});
