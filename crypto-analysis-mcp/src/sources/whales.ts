import { config } from "../config.js";

/**
 * Large Bitcoin transfers, from blockchain.com's free unconfirmed-transaction websocket.
 * Only transactions moving at least WHALE_MIN_BTC are kept (24h, in memory).
 * The total includes change returned to the sender, so it overstates the real transfer.
 */
export interface WhaleTx {
  hash: string;
  btc: number;
  outputs: number;
  largestOutputBtc: number;
  time: number;
}

const RETENTION = 24 * 3_600_000;
const txs: WhaleTx[] = [];
const state = { connected: false, since: null as number | null, lastError: null as string | null, started: false };

export function parseBlockchainUtx(msg: any, minBtc = config.whaleMinBtc): WhaleTx | null {
  if (msg?.op !== "utx" || !msg.x) return null;
  const outs: { value?: number }[] = msg.x.out ?? [];
  const sats = outs.reduce((s, o) => s + (Number(o.value) || 0), 0);
  const btc = sats / 1e8;
  if (btc < minBtc) return null;
  return {
    hash: String(msg.x.hash),
    btc: Math.round(btc * 100) / 100,
    outputs: outs.length,
    largestOutputBtc: Math.round((Math.max(0, ...outs.map((o) => Number(o.value) || 0)) / 1e8) * 100) / 100,
    time: (Number(msg.x.time) || Date.now() / 1000) * 1000,
  };
}

export function recordWhale(t: WhaleTx): void {
  if (txs.some((x) => x.hash === t.hash)) return;
  txs.push(t);
  const cutoff = Date.now() - RETENTION;
  while (txs.length && txs[0].time < cutoff) txs.shift();
}

export function _resetWhales(): void {
  txs.length = 0;
}

/** Transfers to save to disk, so a restart or deploy does not wipe the last 24h. */
export function whalesForSave(): WhaleTx[] {
  return txs.slice(-20_000);
}

/** Loads saved transfers (older than 24h are dropped). Returns how many were kept. */
export function restoreWhales(saved: unknown): number {
  if (!Array.isArray(saved)) return 0;
  const cutoff = Date.now() - RETENTION;
  const ok = (saved as WhaleTx[]).filter((t) => t && typeof t.hash === "string" && Number.isFinite(t.time) && t.time >= cutoff && t.btc > 0);
  const seen = new Set(txs.map((t) => t.hash));
  for (const t of ok) if (!seen.has(t.hash)) txs.push(t);
  txs.sort((a, b) => a.time - b.time);
  return ok.length;
}

export function startWhaleStream(attempt = 0): void {
  if (!config.enableWhaleStream || typeof WebSocket === "undefined") return;
  state.started = true;
  const ws = new WebSocket("wss://ws.blockchain.info/inv");
  let ping: NodeJS.Timeout | undefined;
  ws.addEventListener("open", () => {
    state.connected = true;
    state.since = Date.now();
    attempt = 0;
    ws.send(JSON.stringify({ op: "unconfirmed_sub" }));
    ping = setInterval(() => ws.readyState === ws.OPEN && ws.send(JSON.stringify({ op: "ping" })), 30_000);
  });
  ws.addEventListener("message", (ev) => {
    try {
      const t = parseBlockchainUtx(JSON.parse(String(ev.data)));
      if (t) recordWhale(t);
    } catch {
      /* ignore */
    }
  });
  ws.addEventListener("error", (ev) => (state.lastError = (ev as unknown as { message?: string }).message ?? "websocket error"));
  ws.addEventListener("close", () => {
    state.connected = false;
    if (ping) clearInterval(ping);
    setTimeout(() => startWhaleStream(attempt + 1), Math.min(60_000, 2_000 * 2 ** attempt)).unref();
  });
}

export function whaleSummary(hours = 1, limit = 15) {
  const since = Date.now() - hours * 3_600_000;
  const recent = txs.filter((t) => t.time >= since).sort((a, b) => b.btc - a.btc);
  return {
    stream: { enabled: config.enableWhaleStream, ...state, minBtc: config.whaleMinBtc },
    windowHours: hours,
    count: recent.length,
    totalBtc: Math.round(recent.reduce((s, t) => s + t.btc, 0)),
    largest: recent.slice(0, limit).map((t) => ({ ...t, time: new Date(t.time).toISOString(), link: `https://mempool.space/tx/${t.hash}` })),
    note: "Unconfirmed BTC transactions above the threshold. Amounts include change outputs, and senders/receivers are not identified (no exchange labels in free data). Treat a burst of big transfers as a heads-up, not a signal.",
  };
}

export function allWhaleHashes(): string[] {
  return txs.map((t) => t.hash);
}
