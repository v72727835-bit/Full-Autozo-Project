import { headlineImpact, headlineTone } from "./news.js";
import { num, request } from "../lib/http.js";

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

/** Hot posts in r/CryptoCurrency and r/Bitcoin (public JSON; Reddit may refuse some server IPs). */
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
  const [trend, cc, btc] = await Promise.allSettled([coingeckoTrending(), redditHot("CryptoCurrency"), redditHot("Bitcoin")]);
  const errors: string[] = [];
  const trending = trend.status === "fulfilled" ? trend.value : (errors.push((trend.reason as Error).message), []);
  const posts = [...(cc.status === "fulfilled" ? cc.value : (errors.push((cc.reason as Error).message), [])), ...(btc.status === "fulfilled" ? btc.value : (errors.push((btc.reason as Error).message), []))];
  const tone = { positive: 0, negative: 0, neutral: 0 };
  posts.forEach((p) => tone[p.tone]++);
  const mood = posts.length ? (tone.positive > tone.negative * 1.5 ? "optimistic" : tone.negative > tone.positive * 1.5 ? "pessimistic" : "mixed") : "unknown";
  const c = coin?.toUpperCase();
  return {
    trendingOnCoinGecko: trending,
    coinIsTrending: c ? trending.some((t) => t.symbol === c) : null,
    redditMood: mood,
    redditToneCount: tone,
    topRedditPosts: posts.sort((a, b) => b.score - a.score).slice(0, 10),
    coinMentionsInHotPosts: c ? posts.filter((p) => new RegExp(`\\b(${c}|${c === "BTC" ? "bitcoin" : c === "ETH" ? "ethereum" : c})\\b`, "i").test(p.title)).length : null,
    errors,
    note: "Social data is noisy and easy to game; extreme euphoria or despair often shows up near turning points.",
  };
}
