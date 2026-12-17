import { XMLParser } from "fast-xml-parser";
import { config } from "../config.js";
import { request } from "../lib/http.js";

export interface Feed {
  name: string;
  url: string;
  kind: "crypto" | "macro";
  /** Send a browser User-Agent. Decrypt stalls without one; CoinDesk answers 429 with one. */
  browserUa?: boolean;
  /** Used when the main URL fails, e.g. the same site's headlines through Google News. */
  fallbackUrl?: string;
}

/** Free RSS feeds. Override with NEWS_FEEDS="name|kind|url,..." in .env. */
export const DEFAULT_FEEDS: Feed[] = [
  {
    name: "CoinDesk",
    kind: "crypto",
    url: "https://www.coindesk.com/arc/outboundfeeds/rss/",
    fallbackUrl: "https://news.google.com/rss/search?q=site:coindesk.com+when:1d&hl=en-US&gl=US&ceid=US:en",
  },
  { name: "Cointelegraph", kind: "crypto", url: "https://cointelegraph.com/rss" },
  { name: "Decrypt", kind: "crypto", url: "https://decrypt.co/feed", browserUa: true },
  { name: "The Block", kind: "crypto", url: "https://www.theblock.co/rss.xml" },
  {
    name: "Google News: crypto",
    kind: "crypto",
    url: "https://news.google.com/rss/search?q=bitcoin+OR+crypto+OR+ethereum+when:1d&hl=en-US&gl=US&ceid=US:en",
  },
  {
    name: "Google News: US macro",
    kind: "macro",
    url: "https://news.google.com/rss/search?q=%22Federal+Reserve%22+OR+FOMC+OR+CPI+OR+inflation+OR+%22jobs+report%22+OR+%22rate+cut%22+OR+tariffs+when:1d&hl=en-US&gl=US&ceid=US:en",
  },
];

function feeds(): Feed[] {
  if (config.newsFeeds.length === 0) return DEFAULT_FEEDS;
  return config.newsFeeds.map((f) => {
    const [name, kind, ...rest] = f.split("|");
    return { name, kind: kind === "macro" ? "macro" : "crypto", url: rest.join("|") };
  });
}

export interface Headline {
  title: string;
  source: string;
  kind: "crypto" | "macro";
  link: string;
  publishedAt: number;
  tone: "positive" | "negative" | "neutral";
  impact: "high" | "medium" | "low";
}

const POS = /\b(surg\w*|soar\w*|rall(y|ies|ied)|jump\w*|gain\w*|bull\w*|record high|all-time high|ath|approv\w*|inflows?|adopt\w*|breakout|rebound\w*|recover\w*|rate cuts?|cool(s|ed|ing)?|eas(e|es|ed|ing)|beats?)\b/i;
const NEG = /\b(crash\w*|plung\w*|tumbl\w*|slump\w*|drops?|dropped|fall(s|ing)?|fell|bear\w*|sell-?offs?|outflows?|hack\w*|exploit\w*|bans?|banned|lawsuits?|sues?|sued|liquidat\w*|fraud\w*|collaps\w*|rate hikes?|hot(ter)? inflation|recession\w*|tariffs?|fears?|warn\w*|reject\w*)\b/i;

export function headlineTone(title: string): Headline["tone"] {
  const p = POS.test(title);
  const n = NEG.test(title);
  if (p && !n) return "positive";
  if (n && !p) return "negative";
  return "neutral";
}

const HIGH = /\b(SEC|ETFs?|Fed|FOMC|Powell|rate (cut|hike)s?|CPI|PCE|payrolls?|hack(ed|s)?|exploit(ed)?|bankrupt\w*|insolven\w*|bans?|banned|lawsuit|delist\w*|halt\w*|emergency|liquidation\w*|crash\w*|plung\w*|surg\w*|record high|all-time high|Trump|tariffs?|strategic (bitcoin )?reserve|BlackRock|MicroStrategy|Saylor|Tether|USDT depeg|depeg\w*|stablecoin (bill|law)|approv\w*|war|sanction\w*)\b/i;
const MEDIUM = /\b(list(s|ing|ed)|partnership|upgrade|hard fork|fork|unlocks?|inflows?|outflows?|whales?|regulat\w*|court|treasury|jobs|GDP|PMI|yields?|dollar|ETH|Solana|XRP|airdrop|mainnet|staking)\b/i;

export function headlineImpact(title: string): Headline["impact"] {
  if (HIGH.test(title)) return "high";
  if (MEDIUM.test(title)) return "medium";
  return "low";
}

const parser = new XMLParser({ ignoreAttributes: true, processEntities: true, htmlEntities: true });

export function parseRss(xml: string, feed: Feed): Headline[] {
  const doc = parser.parse(xml) as Record<string, any>;
  const channel = doc?.rss?.channel ?? doc?.feed;
  let items = channel?.item ?? channel?.entry ?? [];
  if (!Array.isArray(items)) items = [items];
  return (items as Record<string, any>[])
    .map((it) => {
      const title = String(it.title?.["#text"] ?? it.title ?? "").replace(/\s+/g, " ").trim();
      const link = typeof it.link === "string" ? it.link : String(it.link?.href ?? it.guid ?? "");
      const date = Date.parse(String(it.pubDate ?? it.published ?? it.updated ?? ""));
      return { title, source: feed.name, kind: feed.kind, link, publishedAt: Number.isFinite(date) ? date : 0, tone: headlineTone(title), impact: headlineImpact(title) };
    })
    .filter((h) => h.title);
}

const ALIASES: Record<string, string[]> = {
  BTC: ["bitcoin", "btc"],
  ETH: ["ethereum", "ether", "eth"],
  SOL: ["solana", "sol"],
  XRP: ["xrp", "ripple"],
  DOGE: ["dogecoin", "doge"],
  BNB: ["bnb", "binance coin"],
};

export async function getNews(opts: { coin?: string; kind?: "crypto" | "macro" | "all"; hours?: number; limit?: number; minImpact?: Headline["impact"] }) {
  const kind = opts.kind ?? "all";
  const since = Date.now() - (opts.hours ?? 24) * 3_600_000;
  const selected = feeds().filter((f) => kind === "all" || f.kind === kind);
  const notes: string[] = [];
  const fetchFeed = (url: string, browserUa?: boolean) =>
    request<string>(url, {
      source: "news",
      ttlMs: 300_000,
      as: "text",
      retries: 1,
      // Some feeds (Decrypt) are slow from servers or stall for non-browser agents.
      timeoutMs: 20_000,
      init: {
        headers: {
          ...(browserUa ? { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36" } : {}),
          Accept: "application/rss+xml, application/xml, text/xml, */*",
        },
      },
    });
  const results = await Promise.allSettled(
    selected.map(async (f) => {
      try {
        return parseRss(await fetchFeed(f.url, f.browserUa), f);
      } catch (e) {
        if (!f.fallbackUrl) throw e;
        const items = parseRss(await fetchFeed(f.fallbackUrl), { ...f, name: `${f.name} (via Google News)` });
        notes.push(`${f.name}: direct feed failed (${(e as Error).message}); used its headlines from Google News`);
        return items;
      }
    }),
  );
  const errors: string[] = [...notes];
  let all: Headline[] = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled") all.push(...r.value);
    else errors.push(`${selected[i].name}: ${(r.reason as Error).message}`);
  });
  all = all.filter((h) => !h.publishedAt || h.publishedAt >= since);
  const rank = { low: 0, medium: 1, high: 2 };
  if (opts.minImpact) all = all.filter((h) => rank[h.impact] >= rank[opts.minImpact!]);
  if (opts.coin) {
    const c = opts.coin.toUpperCase();
    const words = ALIASES[c] ?? [c.toLowerCase()];
    const re = new RegExp(`\\b(${words.join("|")})\\b`, "i");
    all = all.filter((h) => h.kind === "macro" || re.test(h.title));
  }
  const seen = new Set<string>();
  all = all
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .filter((h) => {
      const k = h.title.toLowerCase().slice(0, 80);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, opts.limit ?? 25);
  const tone = { positive: 0, negative: 0, neutral: 0 };
  all.forEach((h) => tone[h.tone]++);
  return { headlines: all, toneCount: tone, errors };
}
