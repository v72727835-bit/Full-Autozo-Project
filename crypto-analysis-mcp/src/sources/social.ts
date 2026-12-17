import { headlineImpact, headlineTone } from "./news.js";
import { num, qs, request } from "../lib/http.js";
import { config } from "../config.js";

/** CoinGecko trending searches (free API): what retail is looking up right now. */
export async function coingeckoTrending() {
  const r = await request<{ coins?: { item: Record<string, any> }[] }>("https://api.coingecko.com/api/v3/search/trending", { source: "coingecko", ttlMs: 600_000 });
  return (r.coins ?? []).map(({ item }) => ({
    symbol: String(item.symbol ?? "").toUpperCase(),
    name: String(item.name ?? ""),
    marketCapRank: item.market_cap_rank ?? null,
    priceChange24hPct: item.data?.price_change_percentage_24h?.usd !== undefined ? Math.round(num(item.data.price_change_percentage_24h.usd) * 100) / 100 : null,
  }));
}

const GECKO_IDS: Record<string, string> = { BTC: "bitcoin", ETH: "ethereum", SOL: "solana", XRP: "ripple", DOGE: "dogecoin", BNB: "binancecoin", ADA: "cardano", AVAX: "avalanche-2", LINK: "chainlink", TON: "the-open-network", TRX: "tron", DOT: "polkadot", LTC: "litecoin", SUI: "sui", PEPE: "pepe" };

async function geckoId(base: string): Promise<string> {
  const b = base.toUpperCase();
  if (GECKO_IDS[b]) return GECKO_IDS[b];
  const r = await request<{ coins?: { id: string; symbol: string; market_cap_rank: number | null }[] }>(`https://api.coingecko.com/api/v3/search?${qs({ query: b })}`, { source: "coingecko", ttlMs: 86_400_000 });
  const hit = (r.coins ?? []).filter((c) => c.symbol.toUpperCase() === b).sort((a, z) => (a.market_cap_rank ?? 1e9) - (z.market_cap_rank ?? 1e9))[0];
  if (!hit) throw new Error(`coingecko: no coin for ${b}`);
  return hit.id;
}

/** CoinGecko community: share of users voting bullish today, and how many watch the coin. */
export async function coingeckoCommunity(base: string) {
  const id = await geckoId(base);
  const r = await request<Record<string, any>>(`https://api.coingecko.com/api/v3/coins/${id}?${qs({ localization: "false", tickers: "false", market_data: "false", community_data: "true", developer_data: "false", sparkline: "false" })}`, { source: "coingecko", ttlMs: 900_000 });
  const up = num(r.sentiment_votes_up_percentage);
  return {
    coin: id,
    bullishVotesPct: Number.isFinite(up) ? Math.round(up * 10) / 10 : null,
    watchlistUsers: Number.isFinite(num(r.watchlist_portfolio_users)) ? num(r.watchlist_portfolio_users) : null,
  };
}

/** Hot posts in a subreddit (public JSON). Off by default: Reddit refuses most server IPs. Set ENABLE_REDDIT=true to try. */
export async function redditHot(sub: "CryptoCurrency" | "Bitcoin" | "ethtrader" = "CryptoCurrency", limit = 25) {
  const r = await request<{ data?: { children?: { data: Record<string, any> }[] } }>(`https://www.reddit.com/r/${sub}/hot.json?limit=${limit}&raw_json=1`, {
    source: "reddit",
    ttlMs: 600_000,
    retries: 0,
  });
  return (r.data?.children ?? [])
    .map((c) => c.data)
    .filter((d) => !d.stickied)
    .map((d) => ({ title: String(d.title), score: num(d.score), comments: num(d.num_comments), created: new Date(num(d.created_utc) * 1000).toISOString(), tone: headlineTone(String(d.title)), impact: headlineImpact(String(d.title)) }));
}

export async function socialTrends(coin?: string) {
  const c = coin?.toUpperCase();
  const reddit = config.enableReddit;
  const [trend, comm, cc, btc] = await Promise.allSettled([
    coingeckoTrending(),
    coingeckoCommunity(c ?? "BTC"),
    reddit ? redditHot("CryptoCurrency") : Promise.resolve([]),
    reddit ? redditHot("Bitcoin") : Promise.resolve([]),
  ]);
  const errors: string[] = [];
  const trending = trend.status === "fulfilled" ? trend.value : (errors.push((trend.reason as Error).message), []);
  const community = comm.status === "fulfilled" ? comm.value : (errors.push((comm.reason as Error).message), null);
  const posts = [...(cc.status === "fulfilled" ? cc.value : (errors.push((cc.reason as Error).message), [])), ...(btc.status === "fulfilled" ? btc.value : (errors.push((btc.reason as Error).message), []))];
  const tone = { positive: 0, negative: 0, neutral: 0 };
  posts.forEach((p) => tone[p.tone]++);
  const v = community?.bullishVotesPct ?? null;
  const crowdMood = v === null ? "unknown" : v >= 85 ? "euphoric" : v >= 70 ? "optimistic" : v >= 50 ? "mixed" : v >= 35 ? "worried" : "fearful";
  const out: Record<string, unknown> = {
    trendingOnCoinGecko: trending,
    coinIsTrending: c ? trending.some((t) => t.symbol === c) : null,
    trendingRank: c ? (trending.findIndex((t) => t.symbol === c) + 1 || null) : null,
    community,
    crowdMood,
    errors,
    note: "Crowd mood comes from CoinGecko's daily bullish/bearish community votes (Reddit blocks this server). Social data is noisy; extreme euphoria or fear often shows up near turning points.",
  };
  if (reddit) {
    const mood = posts.length ? (tone.positive > tone.negative * 1.5 ? "optimistic" : tone.negative > tone.positive * 1.5 ? "pessimistic" : "mixed") : "unknown";
    Object.assign(out, {
      redditMood: mood,
      redditToneCount: tone,
      topRedditPosts: posts.sort((a, b) => b.score - a.score).slice(0, 10),
      coinMentionsInHotPosts: c ? posts.filter((p) => new RegExp(`\\b(${c}|${c === "BTC" ? "bitcoin" : c === "ETH" ? "ethereum" : c})\\b`, "i").test(p.title)).length : null,
    });
  }
  return out as {
    trendingOnCoinGecko: Awaited<ReturnType<typeof coingeckoTrending>>;
    coinIsTrending: boolean | null;
    trendingRank: number | null;
    community: Awaited<ReturnType<typeof coingeckoCommunity>> | null;
    crowdMood: string;
    errors: string[];
    redditMood?: string;
  };
}
