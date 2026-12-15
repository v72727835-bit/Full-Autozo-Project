import { num, qs, request } from "../lib/http.js";

/** Coinbase Exchange public candles (USD spot, the main US venue). Rows: [time s, low, high, open, close, volume]. */
export async function coinbaseCandles(base: string, granularity: 3600 | 900 | 86400 = 3600) {
  const rows = await request<number[][]>(`https://api.exchange.coinbase.com/products/${base.toUpperCase()}-USD/candles?${qs({ granularity })}`, {
    source: "coinbase",
    ttlMs: 60_000,
  });
  return rows.map((r) => ({ time: num(r[0]) * 1000, low: num(r[1]), high: num(r[2]), open: num(r[3]), close: num(r[4]), volume: num(r[5]) })).sort((a, b) => a.time - b.time);
}

/** Coinbase USD spot order book (aggregated level 2). */
export async function coinbaseOrderbook(base: string) {
  const d = await request<{ bids: string[][]; asks: string[][] }>(`https://api.exchange.coinbase.com/products/${base.toUpperCase()}-USD/book?level=2`, { source: "coinbase", ttlMs: 15_000, timeoutMs: 20_000 });
  return {
    bids: d.bids.map((x) => [num(x[0]), num(x[1])] as [number, number]),
    asks: d.asks.map((x) => [num(x[0]), num(x[1])] as [number, number]),
  };
}

/** Kraken USD spot order book. */
export async function krakenOrderbook(base: string, count = 500) {
  const pair = `${base.toUpperCase() === "BTC" ? "XBT" : base.toUpperCase()}USD`;
  const r = await request<{ error?: string[]; result?: Record<string, { bids: (string | number)[][]; asks: (string | number)[][] }> }>(`https://api.kraken.com/0/public/Depth?${qs({ pair, count })}`, { source: "kraken", ttlMs: 5_000 });
  if (r.error?.length) throw new Error(`kraken: ${r.error.join(", ")}`);
  const b = Object.values(r.result ?? {})[0];
  if (!b) throw new Error(`kraken: no book for ${pair}`);
  return {
    bids: b.bids.map((x) => [num(x[0]), num(x[1])] as [number, number]),
    asks: b.asks.map((x) => [num(x[0]), num(x[1])] as [number, number]),
  };
}
