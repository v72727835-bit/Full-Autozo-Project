/**
 * Response fixtures shaped like each API's documented responses. Exchange hosts are not
 * reachable from the build environment, so these are hand-built from the documented
 * formats, not recordings.
 */
import { makeCandles } from "./helpers.js";
import type { Route } from "./helpers.js";

const TF: Record<string, number> = { "1m": 6e4, "5m": 3e5, "15m": 9e5, "30m": 18e5, "1h": 36e5, "2h": 72e5, "4h": 144e5, "1d": 864e5, "1w": 6048e5 };

export function binanceKlines(url: string) {
  const u = new URL(url);
  const tf = u.searchParams.get("interval")!;
  const limit = Number(u.searchParams.get("limit"));
  return makeCandles(Math.min(limit, 1000), { tfMs: TF[tf] }).map((c) => [c.time, String(c.open), String(c.high), String(c.low), String(c.close), String(c.volume), c.time + TF[tf] - 1, "0", 100, "0", "0", "0"]);
}

export function bybitKlines(url: string) {
  const u = new URL(url);
  const map: Record<string, string> = { "1": "1m", "5": "5m", "15": "15m", "30": "30m", "60": "1h", "120": "2h", "240": "4h", D: "1d", W: "1w" };
  const tf = map[u.searchParams.get("interval")!];
  const rows = makeCandles(300, { tfMs: TF[tf], seed: 7 }).map((c) => [String(c.time), String(c.open), String(c.high), String(c.low), String(c.close), String(c.volume), "0"]);
  return { retCode: 0, retMsg: "OK", result: { category: "linear", symbol: "BTCUSDT", list: rows.reverse() } };
}

export function coindcxCandlesticks(url: string) {
  const u = new URL(url);
  const res = u.searchParams.get("resolution")!;
  const tfMs = res === "1D" ? 864e5 : Number(res) * 6e4;
  const from = Number(u.searchParams.get("from")) * 1000;
  const to = Number(u.searchParams.get("to")) * 1000;
  const n = Math.min(Math.floor((to - from) / tfMs), 2000);
  return { s: "ok", data: makeCandles(n, { tfMs, seed: 3 }).map((c) => ({ open: c.open, high: c.high, low: c.low, volume: c.volume, close: c.close, time: c.time })) };
}

export const coindcxRt = {
  ts: Date.now(),
  vs: 1,
  prices: {
    "B-BTC_USDT": { fr: 0.0001, h: 101000, l: 97000, v: 123456, ls: 100000, pc: 1.5, mkt: "BTCUSDT", btST: Date.now(), ctRT: Date.now(), skw: 0, mp: 100010, efr: 0.00012, bmST: Date.now() },
  },
};

export function yahoo(url: string) {
  const days = 130;
  const now = Math.floor(Date.now() / 864e5) * 864e5;
  const seed = url.length;
  const c = makeCandles(days, { tfMs: 864e5, startTime: now - (days - 1) * 864e5, start: 5000, seed });
  return { chart: { result: [{ timestamp: c.map((x) => x.time / 1000), indicators: { quote: [{ close: c.map((x) => x.close) }] } }], error: null } };
}

export function ffCalendar() {
  const h = 3600e3;
  return [
    { title: "CPI m/m", country: "USD", date: new Date(Date.now() + 10 * h).toISOString(), impact: "High", forecast: "0.3%", previous: "0.4%" },
    { title: "FOMC Statement", country: "USD", date: new Date(Date.now() + 60 * h).toISOString(), impact: "High", forecast: "", previous: "" },
    { title: "Unemployment Claims", country: "USD", date: new Date(Date.now() - 5 * h).toISOString(), impact: "High", forecast: "220K", previous: "218K" },
    { title: "Retail Sales", country: "USD", date: new Date(Date.now() + 20 * h).toISOString(), impact: "Medium", forecast: "", previous: "" },
    { title: "ECB Press Conference", country: "EUR", date: new Date(Date.now() + 30 * h).toISOString(), impact: "High", forecast: "", previous: "" },
  ];
}

export const fixtureRoutes: Route[] = [
  [/api\.binance\.com\/api\/v3\/klines/, (url) => binanceKlines(url).map((r) => { const k = [...r]; for (let i = 1; i <= 4; i++) k[i] = String(Number(k[i]) / 1e6 * 0.05); return k; })],
  [/query1\.finance\.yahoo\.com/, yahoo],
  [/nfs\.faireconomy\.media/, ffCalendar],
  [/fapi\/v1\/klines/, binanceKlines],
  [/fapi\/v1\/ticker\/24hr/, () => ({ lastPrice: "100050", highPrice: "101000", lowPrice: "97500", priceChangePercent: "1.4", volume: "150000", quoteVolume: "15000000000" })],
  [/fapi\/v1\/premiumIndex/, () => ({ symbol: "BTCUSDT", markPrice: "100040", indexPrice: "100020", lastFundingRate: "0.00045", nextFundingTime: Date.now() + 3600e3 })],
  [/fapi\/v1\/fundingRate/, (url) => { const n = Number(new URL(url).searchParams.get("limit")); return Array.from({ length: n }, (_, i) => ({ fundingTime: Date.now() - (n - 1 - i) * 8 * 3600e3, fundingRate: i === n - 1 ? "0.0009" : String(0.0001 + (i % 5) * 0.00002) })); }],
  [/fapi\/v1\/openInterest\?/, () => ({ openInterest: "80000", symbol: "BTCUSDT", time: Date.now() })],
  [/openInterestHist/, (url) => { const n = Number(new URL(url).searchParams.get("limit")); return Array.from({ length: n }, (_, i) => ({ symbol: "BTCUSDT", sumOpenInterest: String(75000 + (i - n + 25) * 250), sumOpenInterestValue: String((75000 + (i - n + 25) * 250) * 100000), timestamp: Date.now() - (n - 1 - i) * 3600e3 })); }],
  [/globalLongShortAccountRatio/, () => [{ symbol: "BTCUSDT", longShortRatio: "2.3", longAccount: "0.697", shortAccount: "0.303", timestamp: Date.now() }]],
  [/topLongShortPositionRatio/, () => [{ symbol: "BTCUSDT", longShortRatio: "0.9", longAccount: "0.47", shortAccount: "0.53", timestamp: Date.now() }]],
  [/takerlongshortRatio/, () => [{ buySellRatio: "1.2", buyVol: "600", sellVol: "500", timestamp: Date.now() }]],
  [/fapi\/v1\/depth/, () => ({ bids: [["100000", "5"], ["99900", "40"], ["99000", "2"]], asks: [["100010", "3"], ["100200", "10"], ["101500", "1"]] })],
  [/api\.bybit\.com\/v5\/market\/kline/, bybitKlines],
  [/v5\/market\/tickers/, () => ({ retCode: 0, retMsg: "OK", result: { list: [{ symbol: "BTCUSDT", lastPrice: "100060", markPrice: "100055", indexPrice: "100020", highPrice24h: "101100", lowPrice24h: "97400", price24hPcnt: "0.015", volume24h: "90000", turnover24h: "9000000000", fundingRate: "0.0004", nextFundingTime: String(Date.now() + 3600e3), openInterest: "50000", openInterestValue: "5000000000" }] } })],
  [/v5\/market\/open-interest/, () => ({ retCode: 0, retMsg: "OK", result: { list: Array.from({ length: 25 }, (_, i) => ({ openInterest: String(50000 + i * 100), timestamp: String(Date.now() - i * 3600e3) })) } })],
  [/v5\/market\/account-ratio/, () => ({ retCode: 0, retMsg: "OK", result: { list: [{ symbol: "BTCUSDT", buyRatio: "0.68", sellRatio: "0.32", timestamp: String(Date.now()) }] } })],
  [/v5\/market\/funding\/history/, () => ({ retCode: 0, retMsg: "OK", result: { list: [{ symbol: "BTCUSDT", fundingRate: "0.0001", fundingRateTimestamp: String(Date.now()) }] } })],
  [/v5\/market\/orderbook/, () => ({ retCode: 0, retMsg: "OK", result: { s: "BTCUSDT", b: [["100000", "4"]], a: [["100010", "4"]] } })],
  [/market_data\/candlesticks/, coindcxCandlesticks],
  [/current_prices\/futures\/rt/, () => coindcxRt],
  [/market_data\/v3\/orderbook/, () => ({ ts: Date.now(), vs: 1, asks: { "100010": "2", "100100": "6" }, bids: { "99990": "3", "99800": "9" } })],
  [/active_instruments/, () => ["B-BTC_USDT", "B-ETH_USDT"]],
  [/api\.alternative\.me\/fng/, () => ({ name: "Fear and Greed Index", data: [{ value: "78", value_classification: "Extreme Greed", timestamp: String(Math.floor(Date.now() / 1000)) }, { value: "60", value_classification: "Greed", timestamp: String(Math.floor(Date.now() / 1000) - 86400) }] })],
  [/api\.coingecko\.com\/api\/v3\/global/, () => ({ data: { active_cryptocurrencies: 15000, total_market_cap: { usd: 3.5e12 }, total_volume: { usd: 1.2e11 }, market_cap_percentage: { btc: 58.2, eth: 11.1 }, market_cap_change_percentage_24h_usd: 1.2 } })],
  [/(coindesk|cointelegraph|decrypt|theblock|news\.google)/, (url) => rss(url)],
  [/bapi\/composite\/v1\/public\/cms\/article\/list/, (url) => binanceCms(url)],
  [/api\.bybit\.com\/v5\/announcements/, () => ({ retCode: 0, retMsg: "OK", result: { total: 2, list: [
    { title: "New Listing: XYZUSDT Perpetual Contract", description: "", type: { title: "New Listings", key: "new_crypto" }, tags: ["Derivatives"], url: "https://announcements.bybit.com/article/xyz", dateTimestamp: Date.now() - 3600e3, publishTime: Date.now() - 3600e3 },
    { title: "Scheduled system maintenance", description: "", type: { title: "Maintenance Updates", key: "maintenance" }, tags: [], url: "https://announcements.bybit.com/article/maint", dateTimestamp: Date.now() - 7200e3, publishTime: Date.now() - 7200e3 },
  ] } })],
  [/api\.coingecko\.com\/api\/v3\/search\/trending/, () => ({ coins: [{ item: { symbol: "btc", name: "Bitcoin", market_cap_rank: 1, data: { price_change_percentage_24h: { usd: 2.1 } } } }, { item: { symbol: "pepe", name: "Pepe", market_cap_rank: 30, data: { price_change_percentage_24h: { usd: 12 } } } }] })],
  [/reddit\.com\/r\//, () => ({ data: { children: [
    { data: { title: "Daily discussion", score: 10, num_comments: 900, created_utc: Date.now() / 1000, stickied: true } },
    { data: { title: "Bitcoin surges past resistance, bulls back", score: 5000, num_comments: 300, created_utc: Date.now() / 1000, stickied: false } },
    { data: { title: "Another exchange hack, stay safe", score: 2000, num_comments: 150, created_utc: Date.now() / 1000, stickied: false } },
    { data: { title: "BTC rally continues as ETF inflows jump", score: 1500, num_comments: 90, created_utc: Date.now() / 1000, stickied: false } },
  ] } })],
];

export function binanceCms(url: string) {
  const id = new URL(url).searchParams.get("catalogId");
  const name = id === "48" ? "New Cryptocurrency Listing" : id === "161" ? "Delisting" : "Latest Binance News";
  const title = id === "48" ? "Binance Will List Foo (FOO) with Seed Tag Applied" : id === "161" ? "Binance Will Delist BAR on 2026-12-20" : "Binance Completes Integration of Something";
  return { code: "000000", data: { catalogs: [{ catalogId: Number(id), catalogName: name, articles: [{ id: Number(id), code: `code${id}`, title, releaseDate: Date.now() - 2 * 3600e3 }] }] } };
}

export function rss(url: string) {
  const now = new Date().toUTCString();
  const macro = url.includes("Federal");
  const items = macro
    ? [["Fed signals rate cut as inflation cools", now], ["CPI comes in hotter than expected, recession fears grow", now]]
    : [["Bitcoin surges to record high as ETF inflows jump", now], ["Ethereum developers schedule upgrade", now], ["Crypto exchange hack drains $40M", now]];
  return `<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>${items.map(([t, d]) => `<item><title><![CDATA[${t}]]></title><link>https://example.com/${encodeURIComponent(t)}</link><pubDate>${d}</pubDate></item>`).join("")}</channel></rss>`;
}
