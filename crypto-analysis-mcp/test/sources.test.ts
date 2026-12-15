import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearCache } from "../src/lib/cache.js";
import { mockFetch } from "./helpers.js";
import { fixtureRoutes } from "./fixtures.js";
import { binanceCandles } from "../src/sources/binance.js";
import { bybitCandles } from "../src/sources/bybit.js";
import { coindcxFuturesCandles, coindcxFuturesOrderbook, coindcxFuturesPrice } from "../src/sources/coindcx.js";
import { fearGreed, globalMarket } from "../src/sources/sentiment.js";
import { getNews, headlineTone } from "../src/sources/news.js";
import { getCandles, getPrices } from "../src/sources/market.js";
import { derivativesSnapshot } from "../src/analysis/derivatives.js";
import { marketReport } from "../src/analysis/report.js";
import { _resetLiquidations, estimateLiquidationZones, parseBinanceForceOrder, parseBybitLiquidations, recordLiquidation, summarizeLiquidations } from "../src/sources/liquidations.js";

beforeEach(() => clearCache());
afterEach(() => vi.unstubAllGlobals());

describe("exchange parsers", () => {
  it("Binance klines -> ascending candles", async () => {
    mockFetch(fixtureRoutes);
    const c = await binanceCandles("BTCUSDT", "1h", 100);
    expect(c).toHaveLength(100);
    expect(c[1].time).toBeGreaterThan(c[0].time);
    expect(typeof c[0].close).toBe("number");
  });
  it("Bybit klines (newest first) are reversed", async () => {
    mockFetch(fixtureRoutes);
    const c = await bybitCandles("BTCUSDT", "4h", 200);
    expect(c[c.length - 1].time).toBeGreaterThan(c[0].time);
  });
  it("CoinDCX futures 4h candles are built from 1h", async () => {
    const calls = mockFetch(fixtureRoutes);
    const c = await coindcxFuturesCandles("B-BTC_USDT", "4h", 50);
    expect(calls[0]).toContain("resolution=60");
    expect(calls[0]).toContain("pcode=f");
    expect(c.length).toBeLessThanOrEqual(50);
    expect(c[1].time - c[0].time).toBe(4 * 3_600_000);
  });
  it("CoinDCX rt prices and order book", async () => {
    mockFetch(fixtureRoutes);
    const p = await coindcxFuturesPrice("B-BTC_USDT");
    expect(p).toMatchObject({ last: 100000, markPrice: 100010, fundingRate: 0.0001 });
    const ob = await coindcxFuturesOrderbook("B-BTC_USDT");
    expect(ob.bids[0][0]).toBe(99990);
    expect(ob.asks[0][0]).toBe(100010);
  });
  it("sentiment", async () => {
    mockFetch(fixtureRoutes);
    expect((await fearGreed(2))[0]).toMatchObject({ value: 78, label: "Extreme Greed" });
    expect((await globalMarket()).btcDominancePct).toBe(58.2);
  });
  it("news: RSS parse, coin filter keeps macro, tone", async () => {
    mockFetch(fixtureRoutes);
    const n = await getNews({ coin: "BTC" });
    expect(n.headlines.some((h) => h.title.startsWith("Bitcoin surges"))).toBe(true);
    expect(n.headlines.some((h) => h.title.startsWith("Ethereum"))).toBe(false);
    expect(n.headlines.some((h) => h.kind === "macro")).toBe(true);
    expect(headlineTone("Bitcoin plunges after hack")).toBe("negative");
    expect(headlineTone("Bitcoin surges")).toBe("positive");
  });
});

describe("fallbacks and errors", () => {
  it("auto falls back to Binance when CoinDCX fails", async () => {
    mockFetch(fixtureRoutes.filter(([re]) => !re.source.includes("candlesticks")));
    const r = await getCandles("BTC", "1h", 100);
    expect(r.source).toBe("binance-futures");
    expect(r.errors[0]).toContain("coindcx");
  });
  it("blocked exchange gives a readable error, others still answer", async () => {
    mockFetch(fixtureRoutes.filter(([re]) => !re.source.includes("fapi")));
    const p = await getPrices("BTC");
    expect(p.prices.coindcx).toBeTruthy();
    expect(p.prices.bybit).toBeTruthy();
    expect(p.errors.join(" ")).toMatch(/binance: HTTP 451/);
  });
});

describe("derivatives and full report", () => {
  it("derivatives read", async () => {
    mockFetch(fixtureRoutes);
    const d = await derivativesSnapshot("BTC");
    expect(d.openInterest.changePct24h.binance).toBeCloseTo(8, 0);
    expect(d.longShortRatios.binanceAllAccounts).toBe(2.3);
    expect(d.read.join(" ")).toMatch(/Funding is elevated/);
    expect(d.read.join(" ")).toMatch(/new longs are entering/);
    expect(d.read.join(" ")).toMatch(/contrarian/);
    expect(d.errors).toEqual([]);
  });
  it("market report combines every source", async () => {
    mockFetch(fixtureRoutes);
    const r = await marketReport("BTC", ["15m", "1h", "4h", "1d"]);
    expect(r.timeframes).toHaveLength(4);
    expect(r.confluence).toBeTruthy();
    expect(r.keyLevels!.supports.length).toBeGreaterThan(0);
    expect(r.derivatives).toBeTruthy();
    expect(r.orderbook?.exchange).toBe("binance");
    expect(r.sentiment.fearGreed?.[0].value).toBe(78);
    expect(r.news!.headlines.length).toBeGreaterThan(0);
    expect(r.summary.length).toBeGreaterThan(4);
    expect(r.scenarios.length).toBeGreaterThan(1);
    expect(r.errors.filter((e) => !/deribit|okx|hyperliquid|coinbase|defillama|coingecko|coinmetrics|bitcoindata|fed|treasury|nyfed|research|kraken/.test(e))).toEqual([]);
    expect(r.disclaimer).toMatch(/not financial advice/);
  }, 30_000);
});

describe("liquidations", () => {
  it("parses both streams with the correct side", () => {
    _resetLiquidations();
    const b = parseBinanceForceOrder({ e: "forceOrder", o: { s: "BTCUSDT", S: "SELL", q: "0.5", p: "99000", ap: "99100", z: "0.5", T: Date.now() } });
    expect(b).toMatchObject({ side: "long", symbol: "BTCUSDT", usd: 49550 });
    const y = parseBybitLiquidations({ topic: "allLiquidation.BTCUSDT", data: [{ T: Date.now(), s: "BTCUSDT", S: "Sell", v: "1", p: "101000" }] });
    expect(y[0]).toMatchObject({ side: "short", usd: 101000 });
    recordLiquidation(b!);
    recordLiquidation(y[0]);
    const s = summarizeLiquidations("BTCUSDT");
    expect(s.windows["1h"]).toMatchObject({ longUsd: 49550, shortUsd: 101000, count: 2 });
    expect(s.largest[0].usd).toBe(101000);
  });
  it("estimated zones sit on the right side of price", () => {
    const z = estimateLiquidationZones({ recentHigh: 105, recentLow: 95, price: 100 });
    expect(z.longLiquidationsBelow.every((l) => l.liqPrice < 100)).toBe(true);
    expect(z.shortLiquidationsAbove.every((l) => l.liqPrice > 100)).toBe(true);
  });
});
