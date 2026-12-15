import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { config } from "../src/config.js";
import { clearCache } from "../src/lib/cache.js";
import { mockFetch } from "./helpers.js";
import { coindcxRt, fixtureRoutes } from "./fixtures.js";
import { getNews, headlineImpact } from "../src/sources/news.js";
import { classifyAnnouncement, exchangeAnnouncements } from "../src/sources/announcements.js";
import { _resetWhales, parseBlockchainUtx, recordWhale, whaleSummary } from "../src/sources/whales.js";
import { socialTrends } from "../src/sources/social.js";
import { whatChanged } from "../src/analysis/changes.js";
import { saveSnapshot, loadSnapshot } from "../src/lib/store.js";
import { marketReport } from "../src/analysis/report.js";

beforeEach(() => {
  clearCache();
  config.dataDir = mkdtempSync(join(tmpdir(), "mcp-snap-"));
});
afterEach(() => vi.unstubAllGlobals());

describe("breaking news", () => {
  it("tags impact", () => {
    expect(headlineImpact("SEC approves spot Solana ETF")).toBe("high");
    expect(headlineImpact("Fed holds rates, Powell hints at cuts")).toBe("high");
    expect(headlineImpact("Protocol announces mainnet date")).toBe("medium");
    expect(headlineImpact("Weekly community recap")).toBe("low");
  });
  it("filters by impact, newest first", async () => {
    mockFetch(fixtureRoutes);
    const r = await getNews({ hours: 6, minImpact: "high" });
    expect(r.headlines.length).toBeGreaterThan(0);
    expect(r.headlines.every((h) => h.impact === "high")).toBe(true);
  });
});

describe("exchange announcements", () => {
  it("classifies titles", () => {
    expect(classifyAnnouncement("Binance Will List Foo (FOO)")).toBe("listing");
    expect(classifyAnnouncement("Binance Will Delist BAR")).toBe("delisting");
    expect(classifyAnnouncement("New Listing: XYZUSDT Perpetual Contract")).toBe("futures");
    expect(classifyAnnouncement("Scheduled system maintenance")).toBe("maintenance");
    expect(classifyAnnouncement("Introducing FOO on Binance Launchpool")).toBe("launchpool/airdrop");
  });
  it("merges Binance and Bybit, newest first, with filters", async () => {
    mockFetch(fixtureRoutes);
    const all = await exchangeAnnouncements();
    expect(all.errors).toEqual([]);
    expect(all.announcements.map((a) => a.exchange)).toEqual(expect.arrayContaining(["binance", "bybit"]));
    expect(all.announcements[0].hoursAgo).toBeLessThanOrEqual(all.announcements[1].hoursAgo);
    const del = await exchangeAnnouncements({ category: "delisting" });
    expect(del.announcements).toHaveLength(1);
    expect((await exchangeAnnouncements({ coin: "FOO" })).announcements[0].title).toMatch(/FOO/);
  });
});

describe("whales", () => {
  it("keeps only big transactions and summarizes them", () => {
    _resetWhales();
    const msg = (hash: string, btc: number) => ({ op: "utx", x: { hash, time: Date.now() / 1000, out: [{ value: btc * 0.9 * 1e8 }, { value: btc * 0.1 * 1e8 }] } });
    expect(parseBlockchainUtx(msg("small", 3), 100)).toBeNull();
    const big = parseBlockchainUtx(msg("big", 500), 100)!;
    expect(big).toMatchObject({ btc: 500, outputs: 2, largestOutputBtc: 450 });
    recordWhale(big);
    recordWhale(big); // duplicate ignored
    recordWhale(parseBlockchainUtx(msg("big2", 150), 100)!);
    const s = whaleSummary(1);
    expect(s.count).toBe(2);
    expect(s.totalBtc).toBe(650);
    expect(s.largest[0].hash).toBe("big");
  });
});

describe("social", () => {
  it("crowd mood from CoinGecko votes; Reddit off by default", async () => {
    mockFetch([[/api\/v3\/coins\/bitcoin/, () => ({ sentiment_votes_up_percentage: 78.4, watchlist_portfolio_users: 2000000 })], ...fixtureRoutes]);
    const s = await socialTrends("BTC");
    expect(s.community).toMatchObject({ coin: "bitcoin", bullishVotesPct: 78.4 });
    expect(s.crowdMood).toBe("optimistic");
    expect(s.redditMood).toBeUndefined();
  }, 20_000);
  it("trending + reddit mood when ENABLE_REDDIT is on, stickies dropped", async () => {
    mockFetch(fixtureRoutes);
    config.enableReddit = true;
    const s = (await socialTrends("BTC")) as any;
    config.enableReddit = false;
    expect(s.coinIsTrending).toBe(true);
    expect(s.trendingOnCoinGecko.map((t) => t.symbol)).toContain("PEPE");
    expect(s.topRedditPosts.some((p: { title: string }) => p.title === "Daily discussion")).toBe(false);
    expect(s.redditMood).toBe("optimistic");
    expect(s.coinMentionsInHotPosts).toBeGreaterThan(0);
  }, 20_000);
});

describe("what changed", () => {
  it("first call saves a baseline, second call reports only what is new", async () => {
    mockFetch(fixtureRoutes);
    const first = await whatChanged("BTC");
    expect(first.firstCheck).toBe(true);
    expect(first.newHeadlines.length).toBeGreaterThan(0);
    expect(await loadSnapshot("default:BTCUSDT")).toBeTruthy();

    clearCache();
    const second = await whatChanged("BTC");
    expect(second.firstCheck).toBe(false);
    expect(second.newHeadlines).toEqual([]); // nothing new since the first check
    expect(second.newAnnouncements).toEqual([]);
    expect(second.changes.some((c) => c.what.startsWith("US CPI"))).toBe(true); // calendar is always shown when due within 24h
  }, 30_000);
  it("detects a price move, funding flip, new futures and a level break", async () => {
    mockFetch(fixtureRoutes);
    await saveSnapshot("test:BTCUSDT", {
      at: Date.now() - 3600e3,
      price: 95000,
      fundingPct: -0.01,
      openInterest: 70000,
      fearGreed: 50,
      tf: { "4h": { trend: "bearish", score: -40, structure: "downtrend (lower highs and lower lows)", lastBreakTime: null, support: 90000, resistance: 97000 } },
      headlines: [],
      announcements: [],
      instruments: ["B-BTC_USDT"],
      whales: [],
    });
    const r = await whatChanged("BTC", { checkpoint: "test", save: false });
    const text = r.changes.map((c) => c.what).join(" | ");
    expect(text).toMatch(/Price up/);
    expect(text).toMatch(/flipped sign/);
    expect(text).toMatch(/Open interest up/);
    expect(text).toMatch(/New CoinDCX USDT futures: B-ETH_USDT/);
    expect(text).toMatch(/broke above the 4h resistance 97000/);
    expect(text).toMatch(/binance listing: Binance Will List Foo/);
    expect(r.changes[0].importance).toBe("high");
    expect(coindcxRt.prices["B-BTC_USDT"].ls).toBe(100000);
  }, 30_000);
});

describe("report", () => {
  it("includes the what's-new block", async () => {
    mockFetch(fixtureRoutes);
    const r = await marketReport("BTC", ["1h", "4h"]);
    expect(r.whatsNew.breakingNews.length).toBeGreaterThan(0);
    expect(r.whatsNew.exchangeAnnouncements.length).toBeGreaterThan(0);
    expect(r.whatsNew.social?.coinIsTrending).toBe(true);
    expect(r.summary.join(" ")).toMatch(/Breaking \(last 6h/);
    // Sources added later (options, OKX, Hyperliquid, Coinbase, stablecoins, community votes) are not in these fixtures.
    expect(r.errors.filter((e) => !/deribit|okx|hyperliquid|coinbase|defillama|coingecko|coinmetrics|bitcoindata|fed|treasury|nyfed|research|kraken/.test(e))).toEqual([]);
  }, 30_000);
});
