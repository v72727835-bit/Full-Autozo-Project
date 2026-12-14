import { binanceCandles, binanceTicker } from "./binance.js";
import { bybitCandles, bybitTicker } from "./bybit.js";
import { coindcxFuturesCandles, coindcxFuturesPrice, coindcxSpotCandles } from "./coindcx.js";
import { normalizeSymbol } from "../lib/symbols.js";
import type { Candle, Exchange, Timeframe } from "../lib/types.js";

export type CandleSource = Exchange | "auto";

/**
 * Candles with fallback. "auto" prefers CoinDCX futures (what the user trades), then
 * Binance (deepest liquidity), then Bybit, then CoinDCX spot.
 */
export async function getCandles(symbol: string, tf: Timeframe, limit: number, source: CandleSource = "auto"): Promise<{ candles: Candle[]; source: string; errors: string[] }> {
  const s = normalizeSymbol(symbol);
  const order: [string, () => Promise<Candle[]>][] = [];
  const add = (name: string, fn: () => Promise<Candle[]>) => order.push([name, fn]);
  const dcx = () => add("coindcx-futures", () => coindcxFuturesCandles(s.coindcx, tf, limit));
  const bin = () => add("binance-futures", () => binanceCandles(s.linear, tf, limit));
  const byb = () => add("bybit-linear", () => bybitCandles(s.linear, tf, limit));
  const spot = () => add("coindcx-spot", () => coindcxSpotCandles(s.coindcx, tf, limit));
  if (source === "coindcx") { dcx(); spot(); }
  else if (source === "binance") bin();
  else if (source === "bybit") byb();
  else { dcx(); bin(); byb(); spot(); }
  const errors: string[] = [];
  for (const [name, fn] of order) {
    try {
      const candles = await fn();
      if (candles.length >= 20) return { candles, source: name, errors };
      errors.push(`${name}: only ${candles.length} candles`);
    } catch (e) {
      errors.push((e as Error).message);
    }
  }
  throw new Error(`No candle data for ${s.linear} ${tf}. ${errors.join(" | ")}`);
}

export async function getPrices(symbol: string) {
  const s = normalizeSymbol(symbol);
  const [dcx, bin, byb] = await Promise.allSettled([coindcxFuturesPrice(s.coindcx), binanceTicker(s.linear), bybitTicker(s.linear)]);
  const out: Record<string, unknown> = {};
  const errors: string[] = [];
  const lasts: number[] = [];
  if (dcx.status === "fulfilled") { out.coindcx = dcx.value; lasts.push(dcx.value.last); } else errors.push(dcx.reason.message);
  if (bin.status === "fulfilled") { out.binance = bin.value; lasts.push(bin.value.last); } else errors.push(bin.reason.message);
  if (byb.status === "fulfilled") { out.bybit = byb.value; lasts.push(byb.value.last); } else errors.push(byb.reason.message);
  const valid = lasts.filter((x) => Number.isFinite(x) && x > 0);
  const spreadPct = valid.length > 1 ? ((Math.max(...valid) - Math.min(...valid)) / Math.min(...valid)) * 100 : null;
  return { symbol: s, prices: out, crossExchangeSpreadPct: spreadPct === null ? null : Math.round(spreadPct * 1000) / 1000, errors };
}
