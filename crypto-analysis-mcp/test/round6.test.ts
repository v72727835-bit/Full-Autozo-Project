import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { config } from "../src/config.js";
import { logSignal, readSignals, resetSignalLogCache, MIN_GAP_MS } from "../src/lib/signalLog.js";
import { evaluateSignals } from "../src/analysis/trackRecord.js";
import { levelCloseCheck } from "../src/analysis/levelAlert.js";
import { calendarWithActuals, matchTvEvent, parseTvEvents, titleSimilarity } from "../src/sources/tvCalendar.js";
import { farsideNumber, parseFarside, parseSosoSummary, spotBtcEtfFlows, summarizeEtfFlows } from "../src/sources/etf.js";
import { computeInrPremium, inrPremium } from "../src/analysis/inrPremium.js";
import type { Candle } from "../src/lib/types.js";
import { mockFetch } from "./helpers.js";

const H = 3_600_000;
const T0 = Date.UTC(2026, 11, 1, 0, 0, 0);
function hourly(prices: number[], start = T0): Candle[] {
  return prices.map((p, i) => ({ time: start + i * H, open: p, high: p * 1.001, low: p * 0.999, close: p, volume: 1 }));
}

afterEach(() => vi.unstubAllGlobals());

describe("signal log", () => {
  beforeEach(() => {
    config.dataDir = mkdtempSync(join(tmpdir(), "mcp-sig-"));
    resetSignalLogCache();
  });

  it("saves signals as JSON lines and skips repeats for the same coin within 15 minutes", async () => {
    const base = { tool: "get_signal_score" as const, symbol: "BTCUSDT", price: 44000, probabilityUp24hPct: 42, bias: "bearish", compositeScore: -20, confidence: "low" };
    expect(await logSignal({ ...base, time: T0 })).toBe(true);
    expect(await logSignal({ ...base, time: T0 + 60_000 })).toBe(false);
    expect(await logSignal({ ...base, symbol: "ETHUSDT", time: T0 + 60_000 })).toBe(true);
    expect(await logSignal({ ...base, time: T0 + MIN_GAP_MS })).toBe(true);
    expect(await logSignal({ ...base, price: NaN, time: T0 + 10 * MIN_GAP_MS })).toBe(false);
    const all = await readSignals();
    expect(all.map((r) => r.symbol)).toEqual(["BTCUSDT", "ETHUSDT", "BTCUSDT"]);
    expect(readFileSync(join(config.dataDir, "signals.jsonl"), "utf8").trim().split("\n")).toHaveLength(3);
  });

  it("parallel calls do not both get saved", async () => {
    const base = { tool: "get_market_report" as const, symbol: "BTCUSDT", price: 44000, probabilityUp24hPct: 55, bias: "bullish", compositeScore: 10, confidence: "medium" };
    const r = await Promise.all([logSignal({ ...base, time: T0 }), logSignal({ ...base, time: T0 + 1000 })]);
    expect(r.filter(Boolean)).toHaveLength(1);
  });
});

describe("track record", () => {
  // Price rises 100 per hour for 72 hours.
  const candles = hourly(Array.from({ length: 72 }, (_, i) => 40000 + i * 100));
  const rec = (h: number, p: number, price = 40000 + h * 100) => ({ time: T0 + h * H, symbol: "BTCUSDT", tool: "get_signal_score" as const, price, probabilityUp24hPct: p, bias: p > 50 ? "bullish" : "bearish", compositeScore: 0, confidence: null });

  it("checks each signal against the price N hours later", () => {
    const r = evaluateSignals([rec(0, 65), rec(1, 40), rec(2, 50), rec(60, 70)], candles, 24, T0 + 80 * H);
    expect(r.evaluated).toBe(3);
    expect(r.waitingForHorizon).toBe(1); // 60h + 24h is beyond the data
    expect(r.directionCalls).toBe(2); // 50% is no call
    expect(r.hits).toBe(1);
    expect(r.hitRatePct).toBe(50);
    expect(r.recent[0].priceAfter).toBe(40000 + 26 * 100);
    expect(r.recent.find((x) => x.probabilityUpPct === 65)?.correct).toBe(true);
    expect(r.recent.find((x) => x.probabilityUpPct === 40)?.correct).toBe(false);
    expect(r.calibration.map((b) => b.predictedUpRange)).toEqual(["40-44%", "50-54%", "60+%"]);
    expect(r.brierScore).toBeCloseTo(((0.65 - 1) ** 2 + (0.4 - 1) ** 2 + (0.5 - 1) ** 2) / 3, 4);
    expect(r.read.join(" ")).toMatch(/too few/);
  });

  it("explains when there is nothing to check yet", () => {
    expect(evaluateSignals([], [], 24).read[0]).toMatch(/No signals saved yet/);
    expect(evaluateSignals([rec(70, 60)], candles, 24, T0 + 71 * H).read[0]).toMatch(/waiting/);
  });
});

describe("level close check", () => {
  it("uses only closed candles and spots a fresh break", () => {
    const c = hourly([44500, 44600, 44520, 44610, 46100]);
    // The last candle (46100) is still forming at `now`, so 44610 is the last closed close.
    const now = T0 + 4 * H + 10 * 60_000;
    const r = levelCloseCheck(c, "1h", { above: [44547, 45990], below: [43656] }, now);
    expect(r.lastClosedCandle.close).toBe(44610);
    expect(r.checks[0]).toMatchObject({ level: 44547, triggered: true, justCrossed: true });
    expect(r.checks[1]).toMatchObject({ level: 45990, triggered: false });
    expect(r.checks[2]).toMatchObject({ level: 43656, triggered: false });
    expect(r.anyFreshBreak).toBe(true);
    expect(r.alert).toMatch(/fresh break/);
  });
  it("a level already broken on the candle before is not fresh", () => {
    const c = hourly([44000, 43500, 43400]);
    const r = levelCloseCheck(c, "1h", { below: [43656] }, T0 + 3 * H);
    expect(r.checks[0]).toMatchObject({ triggered: true, justCrossed: false });
    expect(r.alert).toBeNull();
  });
});

const tvBody = {
  status: "ok",
  result: [
    { title: "Retail Sales MoM", country: "US", date: "2026-12-16T13:30:00.000Z", importance: 1, actual: -0.2, forecast: 0, previous: 0.2, unit: "%" },
    { title: "Retail Sales Ex Autos MoM", country: "US", date: "2026-12-16T13:30:00.000Z", importance: 0, actual: 0.1, forecast: 0.2, previous: 0.1, unit: "%" },
    { title: "Initial Jobless Claims", country: "US", date: "2026-12-18T13:30:00.000Z", importance: 1, actual: null, forecast: 225, previous: 230, scale: "K" },
  ],
};

describe("economic calendar actuals", () => {
  it("matches ForexFactory titles to TradingView events", () => {
    const tv = parseTvEvents(tvBody);
    expect(titleSimilarity("Non-Farm Employment Change", "Non Farm Payrolls")).toBeGreaterThan(0.5);
    expect(titleSimilarity("Unemployment Claims", "Initial Jobless Claims")).toBeGreaterThanOrEqual(0.34);
    const best = (ff: string, options: string[]) => options.map((o) => [o, titleSimilarity(ff, o)] as const).sort((p, q) => q[1] - p[1])[0][0];
    const cpi = ["Inflation Rate MoM", "Inflation Rate YoY", "Core Inflation Rate MoM", "Core Inflation Rate YoY"];
    expect(best("CPI m/m", cpi)).toBe("Inflation Rate MoM");
    expect(best("CPI y/y", cpi)).toBe("Inflation Rate YoY");
    expect(best("Core CPI m/m", cpi)).toBe("Core Inflation Rate MoM");
    expect(titleSimilarity("Federal Funds Rate", "Fed Interest Rate Decision")).toBe(1);
    expect(titleSimilarity("Advance GDP q/q", "GDP Growth Rate QoQ Adv")).toBeGreaterThanOrEqual(0.34);
    expect(matchTvEvent({ title: "Retail Sales m/m", country: "USD", time: "2026-12-16T13:30:00.000Z", forecast: "0.0%" }, tv)?.actual).toBe(-0.2);
    expect(matchTvEvent({ title: "Core Retail Sales m/m", country: "USD", time: "2026-12-16T13:30:00.000Z", forecast: "0.2%" }, tv)?.actual).toBe(0.1);
    expect(matchTvEvent({ title: "Retail Sales m/m", country: "USD", time: "2026-12-17T13:30:00.000Z", forecast: "0.0%" }, tv)).toBeNull();
  });

  it("adds actual and surprise to released ForexFactory events", async () => {
    vi.useFakeTimers({ now: Date.parse("2026-12-17T03:00:00Z"), toFake: ["Date"] });
    mockFetch([
      [/faireconomy/, () => [
        { title: "Retail Sales m/m", country: "USD", date: "2026-12-16T08:30:00-05:00", impact: "High", forecast: "0.0%", previous: "0.2%" },
        { title: "Unemployment Claims", country: "USD", date: "2026-12-18T08:30:00-05:00", impact: "High", forecast: "225K", previous: "230K" },
      ]],
      [/economic-calendar\.tradingview\.com/, () => tvBody],
    ]);
    const r = await calendarWithActuals();
    vi.useRealTimers();
    const rs = r.events.find((e) => e.title === "Retail Sales m/m")!;
    expect(rs.actual).toBe("-0.2%");
    expect(rs.surprise).toEqual({ vsForecast: "below forecast", difference: -0.2 });
    const claims = r.events.find((e) => e.title === "Unemployment Claims")!;
    expect(claims.actual).toBeNull();
    expect(claims.actualNote).toBeNull(); // not released yet
    expect(r.errors).toEqual([]);
  });
});

const farsideHtml = `<table class="etf">
<tr><th></th><th>IBIT</th><th>FBTC</th><th>GBTC</th><th>BTC</th><th>Total</th></tr>
<tr><td><span class="tabletext">12 Dec 2026</span></td><td>120.5</td><td>(30.0)</td><td>-</td><td>5.5</td><td>96.0</td></tr>
<tr><td><span class="tabletext">15 Dec 2026</span></td><td><span>(200.1)</span></td><td>10.0</td><td>(1,050.0)</td><td>0.0</td><td>(1,240.1)</td></tr>
<tr><td><span class="tabletext">16 Dec 2026</span></td><td></td><td></td><td></td><td></td><td></td></tr>
<tr><td>Total</td><td>50,000</td><td>10,000</td><td>(20,000)</td><td>1,000</td><td>41,000</td></tr>
</table>`;

describe("ETF flows", () => {
  it("parses Farside's table, negatives in brackets, skips unfilled days", () => {
    expect(farsideNumber("(1,050.0)")).toBe(-1050);
    expect(farsideNumber("-")).toBe(0);
    const d = parseFarside(farsideHtml);
    expect(d.map((x) => x.date)).toEqual(["2026-12-12", "2026-12-15"]);
    expect(d[1]).toMatchObject({ totalUsdM: -1240.1, funds: { IBIT: -200.1, FBTC: 10, GBTC: -1050, BTC: 0 } });
    const s = summarizeEtfFlows(d, 10);
    expect(s.latestDay?.date).toBe("2026-12-15");
    expect(s.last5DaysUsdM).toBe(-1144.1);
    expect(s.read[0]).toMatch(/-1240.1M US\$ net out of/);
    expect(s.read.join(" ")).toMatch(/GBTC -1050M/);
  });

  it("reads SoSoValue's summary history, newest first, skipping an unsettled day", () => {
    const body = { code: 0, message: "success", data: [
      { date: "2026-12-16", total_net_inflow: null, cum_net_inflow: null },
      { date: "2026-12-15", total_net_inflow: -277400000.0, total_value_traded: 1, total_net_assets: 1, cum_net_inflow: 1 },
      { date: "2026-12-12", total_net_inflow: "150250000.0000", total_value_traded: 1, total_net_assets: 1, cum_net_inflow: 1 },
    ] };
    expect(parseSosoSummary(body)).toEqual([
      { date: "2026-12-12", totalUsdM: 150.3, funds: {} },
      { date: "2026-12-15", totalUsdM: -277.4, funds: {} },
    ]);
    expect(parseSosoSummary([{ date: "2026-12-15", total_net_inflow: 1e6 }])).toHaveLength(1);
    expect(() => parseSosoSummary({ code: 401001, message: "invalid api key" })).toThrow(/401001: invalid api key/);
  });

  it("uses SoSoValue first when the key is set, sending it only as a header", async () => {
    config.sosoApiKey = "test-key";
    const seen: { url: string; key: string | null }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
      seen.push({ url: input, key: new Headers(init?.headers).get("x-soso-api-key") });
      return new Response(JSON.stringify({ code: 0, message: "success", data: [{ date: "2026-12-15", total_net_inflow: -100e6 }, { date: "2026-12-12", total_net_inflow: 50e6 }] }), { status: 200 });
    }));
    try {
      const r = await spotBtcEtfFlows(5);
      expect(r.source).toMatch(/SoSoValue/);
      expect(r.latestDay).toMatchObject({ date: "2026-12-15", totalUsdM: -100 });
      expect(r.last5DaysUsdM).toBe(-50);
      expect(seen.filter((x) => x.url.includes("summary-history"))).toHaveLength(1);
      expect(seen.every((x) => x.key === "test-key")).toBe(true);
      expect(seen[0].url).toBe("https://openapi.sosovalue.com/openapi/v1/etfs/summary-history?symbol=BTC&country_code=US&limit=40");
      expect(seen[0].key).toBe("test-key");
    } finally {
      config.sosoApiKey = "";
    }
  }, 20_000);

  it("falls back to Coin Metrics when Farside refuses", async () => {
    mockFetch([
      [/community-api\.coinmetrics\.io/, () => ({ data: [
        { asset: "btc", time: "2026-12-14T00:00:00.000000000Z", FlowNetBLKUSD: "150000000", FlowNetGSCUSD: "-50000000" },
        { asset: "btc", time: "2026-12-15T00:00:00.000000000Z", FlowNetBLKUSD: "-80000000", FlowNetGSCUSD: "-20000000" },
      ] })],
    ]);
    const r = await spotBtcEtfFlows(5);
    expect(r.coversAllFunds).toBe(false);
    expect(r.latestDay).toMatchObject({ date: "2026-12-15", totalUsdM: -100 });
    expect(r.errors[0]).toMatch(/no SOSO_API_KEY/);
    expect(r.errors[1]).toMatch(/farside/);
  });
});

describe("INR premium", () => {
  it("splits the INR premium into the USDT part and the rest", () => {
    const r = computeInrPremium({ coinInr: 4_150_000, usdtInr: 92, usdInr: 90, globalUsdt: 45000, coindcxFuturesUsdt: 45020 });
    expect(r.fairInrAtMarketRate).toBe(4_050_000);
    expect(r.inrPremiumPct).toBe(2.469);
    expect(r.usdtPremiumPct).toBe(2.222);
    expect(r.premiumBeyondUsdtPct).toBe(0.242);
    expect(r.coindcxFuturesVsGlobalPct).toBe(0.044);
  });

  it("fetches CoinDCX tickers, Binance and USD/INR", async () => {
    mockFetch([
      [/api\.coindcx\.com\/exchange\/ticker/, () => [{ market: "BTCINR", last_price: "4150000", bid: "4149000", ask: "4151000", volume: "3", timestamp: 1 }, { market: "USDTINR", last_price: "92", bid: "91.9", ask: "92.1", volume: "1000", timestamp: 1 }]],
      [/fapi\/v1\/ticker\/24hr/, () => ({ lastPrice: "45000", highPrice: "1", lowPrice: "1", priceChangePercent: "0", volume: "1", quoteVolume: "1" })],
      [/finance\.yahoo\.com.*INR%3DX/, () => ({ chart: { result: [{ timestamp: [1, 2], indicators: { quote: [{ close: [89.9, 90] }] } }] } })],
      [/public\.coindcx\.com\/market_data\/v3\/current_prices\/futures/, () => ({ prices: { "B-BTC_USDT": { ls: 45020, mp: 45019 } } })],
    ]);
    const r = await inrPremium("BTC");
    expect(r.inrPremiumPct).toBe(2.469);
    expect(r.globalPriceFrom).toBe("Binance perp");
  });
});

describe("new tools through MCP", () => {
  it("track record with nothing saved, and level check without levels", async () => {
    config.dataDir = mkdtempSync(join(tmpdir(), "mcp-sig-"));
    resetSignalLogCache();
    const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
    const { InMemoryTransport } = await import("@modelcontextprotocol/sdk/inMemory.js");
    const { createServer } = await import("../src/server.js");
    const server = createServer();
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    const client = new Client({ name: "t", version: "1" });
    await client.connect(b);
    const tr = await client.callTool({ name: "get_signal_track_record", arguments: {} });
    expect(JSON.parse((tr.content as { text: string }[])[0].text)).toMatchObject({ symbol: "BTCUSDT", savedSignals: 0, evaluated: 0 });
    const lv = await client.callTool({ name: "check_level_close", arguments: {} });
    expect(lv.isError).toBe(true);
  });
});
