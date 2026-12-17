import { createHash } from "node:crypto";
import { getCandles, getPrices } from "../sources/market.js";
import { analyzeCandles } from "./technical.js";
import { binanceOpenInterest } from "../sources/binance.js";
import { coindcxActiveInstruments } from "../sources/coindcx.js";
import { fearGreed } from "../sources/sentiment.js";
import { getNews } from "../sources/news.js";
import { exchangeAnnouncements } from "../sources/announcements.js";
import { economicCalendar } from "../sources/macro.js";
import { whaleSummary } from "../sources/whales.js";
import { loadSnapshot, saveSnapshot } from "../lib/store.js";
import { normalizeSymbol } from "../lib/symbols.js";
import { px, round, settle } from "../lib/http.js";

export interface Snapshot {
  at: number;
  price: number | null;
  fundingPct: number | null;
  openInterest: number | null;
  fearGreed: number | null;
  tf: Record<string, { trend: string; score: number; structure: string; lastBreakTime: string | null; support: number | null; resistance: number | null }>;
  headlines: string[];
  announcements: string[];
  instruments: string[];
  whales: string[];
}

const h = (s: string) => createHash("sha1").update(s.toLowerCase().trim()).digest("hex").slice(0, 12);

async function takeSnapshot(symbol: string, timeframes: ("1h" | "4h" | "1d")[]) {
  const s = normalizeSymbol(symbol);
  const { data, errors } = await settle({
    prices: () => getPrices(symbol),
    oi: () => binanceOpenInterest(s.linear),
    fg: () => fearGreed(1),
    news: () => getNews({ coin: s.base, hours: 48, limit: 60 }),
    ann: () => exchangeAnnouncements({ hours: 168 }),
    instruments: () => coindcxActiveInstruments("USDT"),
    calendar: () => economicCalendar({ country: "USD", minImpact: "High" }),
    ...Object.fromEntries(timeframes.map((tf) => [`tf_${tf}`, () => getCandles(symbol, tf, 300).then((r) => analyzeCandles(r.candles, tf))])),
  } as Record<string, () => Promise<any>>);
  const p = data.prices as Awaited<ReturnType<typeof getPrices>> | undefined;
  const dcx = p?.prices.coindcx as { last: number; fundingRate: number } | undefined;
  const byb = p?.prices.bybit as { last: number; fundingRate: number } | undefined;
  const bin = p?.prices.binance as { last: number } | undefined;
  const snap: Snapshot = {
    at: Date.now(),
    price: dcx?.last ?? bin?.last ?? byb?.last ?? null,
    fundingPct: dcx ? round(dcx.fundingRate * 100, 4) : byb ? round(byb.fundingRate * 100, 4) : null,
    openInterest: data.oi?.openInterest ?? null,
    fearGreed: data.fg?.[0]?.value ?? null,
    tf: {},
    headlines: (data.news?.headlines ?? []).map((x: { title: string }) => h(x.title)),
    announcements: (data.ann?.announcements ?? []).map((a: { id: string }) => a.id),
    instruments: data.instruments ?? [],
    whales: whaleSummary(24, 1000).largest.map((w) => w.hash),
  };
  for (const tf of timeframes) {
    const a = data[`tf_${tf}`];
    if (a) snap.tf[tf] = { trend: a.trend, score: a.score, structure: a.structure.structure, lastBreakTime: a.structure.lastBreak?.time ?? null, support: a.levels.supports[0]?.price ?? null, resistance: a.levels.resistances[0]?.price ?? null };
  }
  return { snap, data, errors };
}

/**
 * Compares the market now with the snapshot saved at the previous check and reports only
 * what is new: price/funding/OI/sentiment moves, trend or structure flips, levels broken,
 * unseen headlines and exchange announcements, new or removed CoinDCX futures, new whale
 * transfers and US data due soon. Then saves the new snapshot (unless save=false).
 */
export async function whatChanged(symbol: string, opts: { checkpoint?: string; save?: boolean; timeframes?: ("1h" | "4h" | "1d")[] } = {}) {
  const s = normalizeSymbol(symbol);
  const key = `${opts.checkpoint ?? "default"}:${s.linear}`;
  const prev = await loadSnapshot<Snapshot>(key);
  const { snap, data, errors } = await takeSnapshot(symbol, opts.timeframes ?? ["1h", "4h", "1d"]);
  const changes: { importance: "high" | "medium" | "low"; what: string }[] = [];
  const add = (importance: "high" | "medium" | "low", what: string) => changes.push({ importance, what });

  if (prev) {
    const pct = (a: number | null, b: number | null) => (a && b ? ((b - a) / a) * 100 : null);
    const pc = pct(prev.price, snap.price);
    if (pc !== null && Math.abs(pc) >= 0.3) add(Math.abs(pc) >= 3 ? "high" : Math.abs(pc) >= 1 ? "medium" : "low", `Price ${pc > 0 ? "up" : "down"} ${round(Math.abs(pc), 2)}% (${px(prev.price!)} to ${px(snap.price!)}).`);
    if (prev.fundingPct !== null && snap.fundingPct !== null && Math.abs(snap.fundingPct - prev.fundingPct) >= 0.005)
      add(Math.sign(prev.fundingPct) !== Math.sign(snap.fundingPct) ? "high" : "medium", `Funding moved from ${prev.fundingPct}% to ${snap.fundingPct}%${Math.sign(prev.fundingPct) !== Math.sign(snap.fundingPct) ? " (flipped sign)" : ""}.`);
    const oc = pct(prev.openInterest, snap.openInterest);
    if (oc !== null && Math.abs(oc) >= 2) add(Math.abs(oc) >= 7 ? "high" : "medium", `Open interest ${oc > 0 ? "up" : "down"} ${round(Math.abs(oc), 2)}% on Binance${pc !== null ? ` while price ${pc >= 0 ? "rose" : "fell"}` : ""}.`);
    if (prev.fearGreed !== null && snap.fearGreed !== null && Math.abs(snap.fearGreed - prev.fearGreed) >= 5) add("low", `Fear & Greed ${prev.fearGreed} to ${snap.fearGreed}.`);
    for (const [tf, cur] of Object.entries(snap.tf)) {
      const old = prev.tf[tf];
      if (!old) continue;
      if (old.trend !== cur.trend) add(tf === "1h" ? "medium" : "high", `${tf} trend changed: ${old.trend} to ${cur.trend} (score ${old.score} to ${cur.score}).`);
      if (old.structure !== cur.structure) add(tf === "1h" ? "low" : "medium", `${tf} structure now: ${cur.structure}.`);
      if (cur.lastBreakTime && cur.lastBreakTime !== old.lastBreakTime) add(tf === "1h" ? "medium" : "high", `New ${tf} structure break since last check.`);
      if (old.resistance && snap.price && prev.price && prev.price < old.resistance && snap.price > old.resistance) add("high", `Price broke above the ${tf} resistance ${old.resistance}.`);
      if (old.support && snap.price && prev.price && prev.price > old.support && snap.price < old.support) add("high", `Price broke below the ${tf} support ${old.support}.`);
    }
    const newCoins = snap.instruments.filter((i) => prev.instruments.length && !prev.instruments.includes(i));
    const gone = prev.instruments.filter((i) => snap.instruments.length && !snap.instruments.includes(i));
    if (newCoins.length) add("medium", `New CoinDCX USDT futures: ${newCoins.join(", ")}.`);
    if (gone.length) add("medium", `Removed from CoinDCX USDT futures: ${gone.join(", ")}.`);
  }

  const seenH = new Set(prev?.headlines ?? []);
  const newHeadlines = (data.news?.headlines ?? [])
    .filter((x: { title: string }) => !seenH.has(h(x.title)))
    .map((x: { title: string; source: string; impact: string; tone: string; publishedAt: number; link: string }) => ({ title: x.title, source: x.source, impact: x.impact, tone: x.tone, publishedAt: new Date(x.publishedAt).toISOString(), link: x.link }));
  const seenA = new Set(prev?.announcements ?? []);
  const newAnnouncements = (data.ann?.announcements ?? []).filter((a: { id: string }) => !seenA.has(a.id));
  const seenW = new Set(prev?.whales ?? []);
  const newWhales = whaleSummary(24, 1000).largest.filter((w) => !seenW.has(w.hash)).slice(0, 10);
  if (prev) {
    for (const n of newHeadlines.filter((x: { impact: string }) => x.impact === "high")) add("high", `News: ${n.title} (${n.source}).`);
    for (const a of newAnnouncements.filter((x: { category: string }) => x.category !== "other")) add(a.category === "delisting" ? "high" : "medium", `${a.exchange} ${a.category}: ${a.title}.`);
    if (newWhales.length) add("medium", `${newWhales.length} new large BTC transfers (largest ${newWhales[0].btc} BTC).`);
  }
  const soon = (data.calendar ?? []).filter((e: { hoursFromNow: number | null }) => e.hoursFromNow !== null && e.hoursFromNow >= 0 && e.hoursFromNow <= 24);
  for (const e of soon) add("high", `US ${e.title} due in ${e.hoursFromNow}h (${e.timeIST} IST).`);

  const order = { high: 0, medium: 1, low: 2 };
  changes.sort((a, b) => order[a.importance] - order[b.importance]);
  if (opts.save !== false) await saveSnapshot(key, snap);
  return {
    symbol: s.linear,
    checkpoint: opts.checkpoint ?? "default",
    firstCheck: !prev,
    previousCheckAt: prev ? new Date(prev.at).toISOString() : null,
    minutesSinceLastCheck: prev ? Math.round((snap.at - prev.at) / 60_000) : null,
    nothingImportant: prev ? !changes.some((c) => c.importance !== "low") : null,
    changes,
    newHeadlines: newHeadlines.slice(0, prev ? 15 : 8),
    newAnnouncements: newAnnouncements.slice(0, prev ? 10 : 5),
    newWhaleTransfers: newWhales,
    now: snap,
    errors,
    note: prev ? "Compared with the saved snapshot from the previous check; this check is now saved." : "First check for this symbol: baseline saved. Next call will show only what changed.",
  };
}
