import { num, qs, request } from "../lib/http.js";

export interface Announcement {
  exchange: "binance" | "bybit";
  id: string;
  title: string;
  category: "listing" | "delisting" | "maintenance" | "futures" | "launchpool/airdrop" | "other";
  publishedAt: number;
  url: string | null;
}

export function classifyAnnouncement(title: string, hint = ""): Announcement["category"] {
  const t = `${title} ${hint}`.toLowerCase();
  if (/delist|will remove|removal of|cease trading|termination/.test(t)) return "delisting";
  if (/maintenance|upgrade|suspend|downtime|wallet .*(halt|pause)/.test(t)) return "maintenance";
  if (/launchpool|launchpad|airdrop|hodler|megadrop|alpha/.test(t)) return "launchpool/airdrop";
  if (/(perpetual|futures|usd[sⓢ]?-m|contract)/.test(t) && /(launch|list|introduc|add)/.test(t)) return "futures";
  if (/will list|listing|lists |new (cryptocurrency|token|coin)|launch(es)? .*trading|now available/.test(t)) return "listing";
  return "other";
}

/** Binance announcements via the public CMS endpoint its website uses (unofficial). */
export async function binanceAnnouncements(limit = 20): Promise<Announcement[]> {
  const out: Announcement[] = [];
  // 48 = new listings, 161 = delistings, 49 = latest Binance news, 157 = maintenance
  for (const catalogId of [48, 161, 49]) {
    const r = await request<{ data?: { catalogs?: { catalogName?: string; articles?: Record<string, unknown>[] }[]; articles?: Record<string, unknown>[] } }>(
      `https://www.binance.com/bapi/composite/v1/public/cms/article/list/query?${qs({ type: 1, catalogId, pageNo: 1, pageSize: limit })}`,
      { source: "announcements", ttlMs: 300_000, retries: 1 },
    );
    const cats = r.data?.catalogs ?? [{ catalogName: "", articles: r.data?.articles ?? [] }];
    for (const c of cats)
      for (const a of c.articles ?? []) {
        const title = String(a.title ?? "");
        out.push({
          exchange: "binance",
          id: `binance:${a.code ?? a.id}`,
          title,
          category: classifyAnnouncement(title, String(c.catalogName ?? "")),
          publishedAt: num(a.releaseDate),
          url: a.code ? `https://www.binance.com/en/support/announcement/${a.code}` : null,
        });
      }
  }
  return out;
}

/** Bybit official v5 announcements API. */
export async function bybitAnnouncements(limit = 20): Promise<Announcement[]> {
  const r = await request<{ retCode: number; result?: { list?: Record<string, any>[] } }>(
    `https://api.bybit.com/v5/announcements/index?${qs({ locale: "en-US", limit })}`,
    { source: "bybit", ttlMs: 300_000, retries: 1 },
  );
  return (r.result?.list ?? []).map((a) => ({
    exchange: "bybit" as const,
    id: `bybit:${a.url ?? a.title}`,
    title: String(a.title ?? ""),
    category: classifyAnnouncement(String(a.title ?? ""), `${a.type?.title ?? ""} ${(a.tags ?? []).join(" ")}`),
    publishedAt: num(a.publishTime ?? a.dateTimestamp),
    url: typeof a.url === "string" ? a.url : null,
  }));
}

export async function exchangeAnnouncements(opts: { hours?: number; coin?: string; category?: Announcement["category"] } = {}) {
  const [b, y] = await Promise.allSettled([binanceAnnouncements(), bybitAnnouncements()]);
  const errors: string[] = [];
  let list: Announcement[] = [];
  if (b.status === "fulfilled") list.push(...b.value); else errors.push((b.reason as Error).message);
  if (y.status === "fulfilled") list.push(...y.value); else errors.push((y.reason as Error).message);
  const since = Date.now() - (opts.hours ?? 72) * 3_600_000;
  const seen = new Set<string>();
  list = list
    .filter((a) => a.publishedAt >= since && !seen.has(a.id) && seen.add(a.id))
    .filter((a) => !opts.category || a.category === opts.category)
    .filter((a) => !opts.coin || new RegExp(`\\b${opts.coin}\\b`, "i").test(a.title))
    .sort((a, b2) => b2.publishedAt - a.publishedAt);
  return { announcements: list.map((a) => ({ ...a, publishedAt: new Date(a.publishedAt).toISOString(), hoursAgo: Math.round(((Date.now() - a.publishedAt) / 3_600_000) * 10) / 10 })), errors };
}
