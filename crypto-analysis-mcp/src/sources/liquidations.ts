import { config } from "../config.js";

/**
 * Live liquidation collector. Binance and Bybit only publish liquidations over public
 * WebSocket streams (no REST history), so this keeps a rolling 24h buffer in memory
 * from the moment the server starts.
 *
 * Note: Binance's stream sends at most one liquidation per symbol per second (the
 * largest), so its totals are a lower bound.
 */
export interface LiqEvent {
  exchange: "binance" | "bybit";
  symbol: string;
  /** Which positions got liquidated. */
  side: "long" | "short";
  price: number;
  qty: number;
  usd: number;
  time: number;
}

export const BINANCE_FORCE_ORDER_URL = "wss://fstream.binance.com/market/ws/!forceOrder@arr";
const RETENTION_MS = 24 * 3_600_000;
const MAX_EVENTS = 200_000;
const events: LiqEvent[] = [];
const status: Record<string, { connected: boolean; since: number | null; lastMessage: number | null; lastError: string | null }> = {
  binance: { connected: false, since: null, lastMessage: null, lastError: null },
  bybit: { connected: false, since: null, lastMessage: null, lastError: null },
};
let startedAt: number | null = null;

export function recordLiquidation(e: LiqEvent): void {
  events.push(e);
  const cutoff = Date.now() - RETENTION_MS;
  while (events.length && (events[0].time < cutoff || events.length > MAX_EVENTS)) events.shift();
}

export function _resetLiquidations(): void {
  events.length = 0;
}

/** Events to save to disk, so a restart or deploy does not wipe the last 24h. */
export function liquidationEventsForSave(): LiqEvent[] {
  return events.slice(-50_000);
}

/** Loads saved events (older than 24h are dropped). Returns how many were kept. */
export function restoreLiquidations(saved: unknown): number {
  if (!Array.isArray(saved)) return 0;
  const cutoff = Date.now() - RETENTION_MS;
  const ok = (saved as LiqEvent[]).filter((e) => e && (e.exchange === "binance" || e.exchange === "bybit") && Number.isFinite(e.time) && e.time >= cutoff && e.usd > 0);
  const seen = new Set(events.map((e) => `${e.exchange}|${e.time}|${e.price}|${e.qty}`));
  for (const e of ok) if (!seen.has(`${e.exchange}|${e.time}|${e.price}|${e.qty}`)) events.push(e);
  events.sort((a, b) => a.time - b.time);
  if (ok.length && (restoredSince === null || ok[0].time < restoredSince)) restoredSince = ok[0].time;
  return ok.length;
}
let restoredSince: number | null = null;

/** Binance forceOrder: o.S is the liquidation ORDER side, SELL means a long was closed. */
export function parseBinanceForceOrder(msg: any): LiqEvent | null {
  const o = msg?.o ?? msg?.data?.o;
  if (!o) return null;
  const price = Number(o.ap) || Number(o.p);
  const qty = Number(o.z) || Number(o.q);
  if (!price || !qty) return null;
  return { exchange: "binance", symbol: String(o.s), side: o.S === "SELL" ? "long" : "short", price, qty, usd: price * qty, time: Number(o.T) || Date.now() };
}

/** Bybit allLiquidation: S is the POSITION side, "Buy" means a long position was liquidated. */
export function parseBybitLiquidations(msg: any): LiqEvent[] {
  if (!msg?.topic?.startsWith("allLiquidation") || !Array.isArray(msg.data)) return [];
  return msg.data
    .map((d: any) => {
      const price = Number(d.p);
      const qty = Number(d.v);
      return { exchange: "bybit" as const, symbol: String(d.s), side: d.S === "Buy" ? ("long" as const) : ("short" as const), price, qty, usd: price * qty, time: Number(d.T) || Date.now() };
    })
    .filter((e: LiqEvent) => e.price > 0 && e.qty > 0);
}

function connect(name: "binance" | "bybit", url: string, onOpen: (ws: WebSocket) => void, onMessage: (data: any) => void, attempt = 0): void {
  if (typeof WebSocket === "undefined") {
    status[name].lastError = "WebSocket not available in this Node version (need Node 22+)";
    return;
  }
  const ws = new WebSocket(url);
  let ping: NodeJS.Timeout | undefined;
  ws.addEventListener("open", () => {
    status[name] = { ...status[name], connected: true, since: Date.now(), lastError: null };
    attempt = 0;
    onOpen(ws);
    if (name === "bybit") ping = setInterval(() => ws.readyState === ws.OPEN && ws.send(JSON.stringify({ op: "ping" })), 20_000);
  });
  ws.addEventListener("message", (ev) => {
    status[name].lastMessage = Date.now();
    try {
      onMessage(JSON.parse(String(ev.data)));
    } catch {
      /* ignore malformed frames */
    }
  });
  ws.addEventListener("error", (ev) => {
    status[name].lastError = (ev as unknown as { message?: string }).message ?? "websocket error";
  });
  ws.addEventListener("close", () => {
    status[name].connected = false;
    if (ping) clearInterval(ping);
    const delay = Math.min(60_000, 2_000 * 2 ** attempt);
    setTimeout(() => connect(name, url, onOpen, onMessage, attempt + 1), delay).unref();
  });
}

export function startLiquidationStreams(): void {
  if (startedAt || !config.enableLiquidationStream) return;
  startedAt = Date.now();
  const symbols = new Set(config.liquidationSymbols.map((s) => s.toUpperCase()));
  connect(
    "binance",
    // Binance moved market streams to /market on 2026-04-23; the old /ws path stays connected but sends nothing.
    BINANCE_FORCE_ORDER_URL,
    () => {},
    (m) => {
      const e = parseBinanceForceOrder(m);
      if (e && symbols.has(e.symbol)) recordLiquidation(e);
    },
  );
  connect(
    "bybit",
    "wss://stream.bybit.com/v5/public/linear",
    (ws) => ws.send(JSON.stringify({ op: "subscribe", args: [...symbols].map((s) => `allLiquidation.${s}`) })),
    (m) => parseBybitLiquidations(m).forEach(recordLiquidation),
  );
}

export function liquidationStatus() {
  const coversSince = restoredSince !== null && startedAt !== null ? Math.min(restoredSince, startedAt) : startedAt;
  return { enabled: config.enableLiquidationStream, collectingSince: startedAt, historyFrom: coversSince, trackedSymbols: config.liquidationSymbols, streams: status, bufferedEvents: events.length };
}

export function summarizeLiquidations(symbol: string, now = Date.now()) {
  const sym = symbol.toUpperCase();
  const list = events.filter((e) => e.symbol === sym);
  const windows: Record<string, number> = { "5m": 300_000, "1h": 3_600_000, "4h": 14_400_000, "24h": 86_400_000 };
  const totals: Record<string, { longUsd: number; shortUsd: number; count: number; dominant: string }> = {};
  for (const [k, ms] of Object.entries(windows)) {
    const w = list.filter((e) => e.time >= now - ms);
    const longUsd = w.filter((e) => e.side === "long").reduce((s, e) => s + e.usd, 0);
    const shortUsd = w.filter((e) => e.side === "short").reduce((s, e) => s + e.usd, 0);
    totals[k] = {
      longUsd: Math.round(longUsd),
      shortUsd: Math.round(shortUsd),
      count: w.length,
      dominant: longUsd === shortUsd ? "none" : longUsd > shortUsd ? "longs liquidated more" : "shorts liquidated more",
    };
  }
  const largest = [...list].sort((a, b) => b.usd - a.usd).slice(0, 10).map((e) => ({ ...e, usd: Math.round(e.usd) }));
  // price clusters: where liquidations bunched up (bucket = 0.25% of last price)
  const lastPrice = list.length ? list[list.length - 1].price : 0;
  const bucket = lastPrice * 0.0025 || 1;
  const clusters = new Map<number, { long: number; short: number }>();
  for (const e of list) {
    const k = Math.round(e.price / bucket) * bucket;
    const c = clusters.get(k) ?? { long: 0, short: 0 };
    c[e.side] += e.usd;
    clusters.set(k, c);
  }
  const topClusters = [...clusters.entries()]
    .map(([price, c]) => ({ price: Math.round(price * 100) / 100, longUsd: Math.round(c.long), shortUsd: Math.round(c.short), totalUsd: Math.round(c.long + c.short) }))
    .sort((a, b) => b.totalUsd - a.totalUsd)
    .slice(0, 8);
  return { symbol: sym, windows: totals, largest, clusters: topClusters };
}

/**
 * Rough map of where liquidation levels likely sit for positions opened near recent
 * swing prices at common leverages (isolated margin, 0.5% maintenance). An estimate,
 * not exchange data.
 */
export function estimateLiquidationZones(reference: { recentHigh: number; recentLow: number; price: number }, leverages = [10, 25, 50, 100], mmr = 0.005) {
  const longs = leverages.map((lev) => ({ leverage: `${lev}x`, fromEntry: reference.recentHigh, liqPrice: reference.recentHigh * (1 - 1 / lev + mmr) }));
  const shorts = leverages.map((lev) => ({ leverage: `${lev}x`, fromEntry: reference.recentLow, liqPrice: reference.recentLow * (1 + 1 / lev - mmr) }));
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    note: "Estimated: where longs opened at the recent high and shorts opened at the recent low would be liquidated. Price is often drawn toward dense zones.",
    longLiquidationsBelow: longs.filter((l) => l.liqPrice < reference.price).map((l) => ({ ...l, liqPrice: round(l.liqPrice), distancePct: round(((l.liqPrice - reference.price) / reference.price) * 100) })),
    shortLiquidationsAbove: shorts.filter((s) => s.liqPrice > reference.price).map((s) => ({ ...s, liqPrice: round(s.liqPrice), distancePct: round(((s.liqPrice - reference.price) / reference.price) * 100) })),
  };
}
