import { afterEach, describe, expect, it, vi } from "vitest";
import { SOSO_BTC_ETFS, alignFundsToDay, type EtfFundSnapshot } from "../src/sources/etf.js";
import { DEFAULT_FEEDS, getNews } from "../src/sources/news.js";

afterEach(() => vi.unstubAllGlobals());

const f = (ticker: string, date: string, netInflowUsdM: number | null): EtfFundSnapshot => ({ ticker, date, netInflowUsdM, netAssetsUsdM: null, cumInflowUsdM: null });

describe("ETF fund alignment", () => {
  it("counts a fund SoSoValue dates one day later when it makes the funds add up to the total", () => {
    const funds = [f("IBIT", "2026-12-16", -120.8), f("GBTC", "2026-12-16", -22.9), f("FBTC", "2026-12-17", -137.9), f("BTC", "2026-12-16", 0)];
    const got = alignFundsToDay(funds, { date: "2026-12-16", totalUsdM: -281.6, funds: {} });
    expect(got.map((p) => p.ticker).sort()).toEqual(["BTC", "FBTC", "GBTC", "IBIT"]);
  });

  it("leaves a next-day fund out when it does not match the total", () => {
    const funds = [f("IBIT", "2026-12-16", -120.8), f("GBTC", "2026-12-16", -22.9), f("FBTC", "2026-12-17", 300)];
    const got = alignFundsToDay(funds, { date: "2026-12-16", totalUsdM: -143.7, funds: {} });
    expect(got.map((p) => p.ticker)).toEqual(["IBIT", "GBTC"]);
  });

  it("asks SoSoValue for 21Shares' fund by its new ticker TBIT", () => {
    expect(SOSO_BTC_ETFS).toContain("TBIT");
    expect(SOSO_BTC_ETFS).not.toContain("ARKB");
  });
});

const rss = (title: string) => `<?xml version="1.0"?><rss><channel><item><title>${title}</title><link>https://x.test/a</link><pubDate>${new Date().toUTCString()}</pubDate></item></channel></rss>`;

describe("news feeds", () => {
  it("sends a browser User-Agent only to Decrypt", () => {
    expect(DEFAULT_FEEDS.filter((x) => x.browserUa).map((x) => x.name)).toEqual(["Decrypt"]);
  });

  it("falls back to CoinDesk's headlines on Google News when the direct feed is refused", async () => {
    const uas: Record<string, string | null> = {};
    vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
      uas[input] = new Headers(init?.headers).get("user-agent");
      if (input.includes("coindesk.com/arc")) return new Response("slow down", { status: 429 });
      if (input.includes("site:coindesk.com")) return new Response(rss("Bitcoin holds 45K - CoinDesk"));
      return new Response(rss(`Other headline ${input.length}`));
    }));
    const r = await getNews({ kind: "crypto", hours: 24, limit: 50 });
    const cd = r.headlines.find((h) => h.source === "CoinDesk (via Google News)");
    expect(cd?.title).toMatch(/CoinDesk/);
    expect(r.errors.some((e) => /CoinDesk: direct feed failed/.test(e))).toBe(true);
    expect(uas["https://decrypt.co/feed"]).toMatch(/Mozilla/);
    expect(uas["https://www.coindesk.com/arc/outboundfeeds/rss/"]).toBe("crypto-analysis-mcp/1.0");
  }, 20_000);
});
