import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { config } from "../src/config.js";
import { BINANCE_FORCE_ORDER_URL, _resetLiquidations, recordLiquidation, restoreLiquidations, summarizeLiquidations } from "../src/sources/liquidations.js";
import { _resetWhales, recordWhale, restoreWhales, whaleSummary } from "../src/sources/whales.js";
import { loadStreams, saveStreams } from "../src/lib/streamStore.js";
import { calendarWithActuals } from "../src/sources/tvCalendar.js";
import { analyzeOrderbook } from "../src/analysis/orderbook.js";
import { mockFetch } from "./helpers.js";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  _resetLiquidations();
  _resetWhales();
});

describe("live streams", () => {
  it("uses Binance's /market route for liquidations (the old /ws route sends nothing since 2026-04-23)", () => {
    expect(BINANCE_FORCE_ORDER_URL).toBe("wss://fstream.binance.com/market/ws/!forceOrder@arr");
  });

  it("saves and restores the last 24h of liquidations and whale transfers across a restart", async () => {
    config.dataDir = mkdtempSync(join(tmpdir(), "mcp-streams-"));
    const now = Date.now();
    recordLiquidation({ exchange: "binance", symbol: "BTCUSDT", side: "long", price: 45000, qty: 1, usd: 45000, time: now - 3_600_000 });
    recordLiquidation({ exchange: "bybit", symbol: "BTCUSDT", side: "short", price: 45100, qty: 0.5, usd: 22550, time: now - 60_000 });
    recordWhale({ hash: "abc", btc: 500, outputs: 2, largestOutputBtc: 499, time: now - 7_200_000 });
    await saveStreams();
    _resetLiquidations();
    _resetWhales();
    expect(summarizeLiquidations("BTCUSDT").windows["24h"].count).toBe(0);
    const r = await loadStreams();
    expect(r).toEqual({ liquidations: 2, whales: 1 });
    expect(summarizeLiquidations("BTCUSDT").windows["24h"]).toMatchObject({ count: 2, longUsd: 45000, shortUsd: 22550 });
    expect(whaleSummary(24, 5).count).toBe(1);
    // Loading twice does not double-count.
    await loadStreams();
    expect(summarizeLiquidations("BTCUSDT").windows["24h"].count).toBe(2);
  });

  it("drops saved events older than 24h and junk", () => {
    const old = Date.now() - 25 * 3_600_000;
    expect(restoreLiquidations([{ exchange: "binance", symbol: "BTCUSDT", side: "long", price: 1, qty: 1, usd: 1, time: old }, { foo: 1 }, null])).toBe(0);
    expect(restoreWhales([{ hash: "x", btc: 200, outputs: 1, largestOutputBtc: 200, time: old }])).toBe(0);
    expect(restoreLiquidations("nope")).toBe(0);
  });
});

describe("calendar fixes", () => {
  it("judges the surprise against the forecast it shows, not TradingView's", async () => {
    vi.useFakeTimers({ now: Date.parse("2026-12-17T03:00:00Z"), toFake: ["Date"] });
    mockFetch([
      [/faireconomy/, () => [{ title: "PPI m/m", country: "USD", date: "2026-12-15T08:30:00-05:00", impact: "High", forecast: "-0.1%", previous: "0.3%" }]],
      [/economic-calendar\.tradingview\.com/, () => ({ status: "ok", result: [{ title: "PPI MoM", country: "US", date: "2026-12-15T13:30:00.000Z", importance: 1, actual: -0.1, forecast: -0.2, previous: 0.3, unit: "%" }] })],
    ]);
    const r = await calendarWithActuals();
    expect(r.events[0].actual).toBe("-0.1%");
    expect(r.events[0].surprise).toEqual({ vsForecast: "in line", difference: 0 });
  });
});

describe("order book coverage", () => {
  it("marks bands the returned book does not reach", () => {
    const bids: [number, number][] = Array.from({ length: 50 }, (_, i) => [45000 - i * 0.5, 1]);
    const asks: [number, number][] = Array.from({ length: 50 }, (_, i) => [45001 + i * 0.5, 1]);
    const r = analyzeOrderbook({ bids, asks });
    expect(r.bookReachPct).toBeLessThan(0.1);
    expect(r.depth.every((d) => d.complete === false)).toBe(true);
    expect(r.note).toMatch(/only reaches about/);
    const deep = analyzeOrderbook({ bids: [[45000, 1], [40000, 1]], asks: [[45001, 1], [50000, 1]] });
    expect(deep.depth.every((d) => d.complete)).toBe(true);
  });
});
