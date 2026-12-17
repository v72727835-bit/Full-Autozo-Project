import { XMLParser } from "fast-xml-parser";
import { request } from "../lib/http.js";

/** Free RSS from analysts and research desks that professional traders read. */
export const RESEARCH_FEEDS = [
  { name: "Arthur Hayes (essays)", topic: "macro & liquidity", url: "https://medium.com/feed/@cryptohayes" },
  { name: "Glassnode Insights (Week On-chain)", topic: "on-chain", url: "https://insights.glassnode.com/rss/" },
  { name: "Checkmate / Checkonchain", topic: "on-chain", url: "https://newsletter.checkonchain.com/feed" },
];

const parser = new XMLParser({ ignoreAttributes: true, processEntities: true, htmlEntities: true });

const strip = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();

export interface ResearchPost { source: string; topic: string; title: string; link: string; publishedAt: string; summary: string }

export function parseResearch(xml: string, feed: { name: string; topic: string }): ResearchPost[] {
  const doc = parser.parse(xml) as Record<string, any>;
  let items = doc?.rss?.channel?.item ?? doc?.feed?.entry ?? [];
  if (!Array.isArray(items)) items = [items];
  return (items as Record<string, any>[])
    .map((it) => {
      const date = Date.parse(String(it.pubDate ?? it.published ?? it.updated ?? ""));
      const body = String(it.description ?? it["content:encoded"] ?? it.summary ?? "");
      return {
        source: feed.name,
        topic: feed.topic,
        title: String(it.title ?? "").replace(/\s+/g, " ").trim(),
        link: typeof it.link === "string" ? it.link : String(it.link?.href ?? it.guid ?? ""),
        publishedAt: Number.isFinite(date) ? new Date(date).toISOString() : "",
        summary: strip(body).slice(0, 320),
      };
    })
    .filter((p) => p.title);
}

export async function researchFeed(perSource = 3) {
  const results = await Promise.allSettled(
    RESEARCH_FEEDS.map(async (f) => parseResearch(await request<string>(f.url, { source: "research", ttlMs: 3_600_000, as: "text", retries: 1, timeoutMs: 20_000 }), f).slice(0, perSource)),
  );
  const posts: ResearchPost[] = [];
  const errors: string[] = [];
  results.forEach((r, i) => (r.status === "fulfilled" ? posts.push(...r.value) : errors.push(`${RESEARCH_FEEDS[i].name}: ${(r.reason as Error).message}`)));
  return {
    posts: posts.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    errors,
    note: "Latest posts only (title, date, link, opening lines). Deribit Insights, CryptoQuant Quicktake and Kaiko block servers; Glassnode/CryptoQuant data APIs and X (Twitter) need paid keys.",
  };
}
