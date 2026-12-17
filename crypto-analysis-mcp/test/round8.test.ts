import { afterEach, describe, expect, it, vi } from "vitest";
import { config } from "../src/config.js";
import { SOSO_BTC_ETFS, parseSosoFundSnapshot, spotBtcEtfFlows } from "../src/sources/etf.js";

afterEach(() => {
  vi.unstubAllGlobals();
  config.sosoApiKey = "";
});

describe("SoSoValue per-fund ETF flows", () => {
  it("parses a fund snapshot with a millisecond or string date", () => {
    expect(parseSosoFundSnapshot("IBIT", { code: 0, data: { date: Date.UTC(2026, 11, 15), ticker: "IBIT", net_inflow: -120_500_000, net_assets: 50e9, cum_inflow: 60e9 } })).toEqual({
      ticker: "IBIT", date: "2026-12-15", netInflowUsdM: -120.5, netAssetsUsdM: 50000, cumInflowUsdM: 60000,
    });
    expect(parseSosoFundSnapshot("FBTC", { code: 0, data: { date: "2026-12-15", net_inflow: null } }).netInflowUsdM).toBeNull();
    expect(() => parseSosoFundSnapshot("IBIT", { code: 401001, message: "invalid api key" })).toThrow(/IBIT: error 401001/);
  });

  it("adds each fund's flow and fills the biggest mover for the latest day", async () => {
    config.sosoApiKey = "k";
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: string) => {
      urls.push(input);
      if (input.includes("summary-history")) return new Response(JSON.stringify({ code: 0, data: [{ date: "2026-12-15", total_net_inflow: -250e6 }, { date: "2026-12-12", total_net_inflow: 10e6 }] }));
      const t = input.match(/etfs\/([A-Z]+)\/market-snapshot/)![1];
      if (t === "BTCW") return new Response("nope", { status: 500 });
      const flow = t === "IBIT" ? -200e6 : t === "FBTC" ? -40e6 : -1e6;
      return new Response(JSON.stringify({ code: 0, data: { date: "2026-12-15", ticker: t, net_inflow: flow, net_assets: 1e9, cum_inflow: 1e9 } }));
    }));
    const r = await spotBtcEtfFlows(5);
    expect(urls.filter((u) => u.includes("market-snapshot"))).toHaveLength(SOSO_BTC_ETFS.length);
    expect(r.byFund?.[0]).toMatchObject({ ticker: "IBIT", netInflowUsdM: -200 });
    expect(r.byFund).toHaveLength(SOSO_BTC_ETFS.length - 1);
    expect(r.read.join(" ")).toMatch(/Biggest mover on 2026-12-15: IBIT -200M/);
    expect(r.errors.some((e) => /BTCW/.test(e))).toBe(true);
  }, 20_000);
});
