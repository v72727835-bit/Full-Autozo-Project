import { num, qs, request } from "../lib/http.js";

/** Coinbase Exchange public candles (USD spot, the main US venue). Rows: [time s, low, high, open, close, volume]. */
export async function coinbaseCandles(base: string, granularity: 3600 | 900 | 86400 = 3600) {
  const rows = await request<number[][]>(`https://api.exchange.coinbase.com/products/${base.toUpperCase()}-USD/candles?${qs({ granularity })}`, {
    source: "coinbase",
    ttlMs: 60_000,
  });
  return rows.map((r) => ({ time: num(r[0]) * 1000, low: num(r[1]), high: num(r[2]), open: num(r[3]), close: num(r[4]), volume: num(r[5]) })).sort((a, b) => a.time - b.time);
}
