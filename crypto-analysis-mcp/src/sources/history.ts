import { num, qs, request, SourceError } from "../lib/http.js";
import { cached } from "../lib/cache.js";
import { aggregateCandles, sortAndDedupe } from "../lib/timeframes.js";
import { normalizeSymbol } from "../lib/symbols.js";
import { TF_MS, type Candle, type Timeframe } from "../lib/types.js";

/** A candle that may also carry aggressive (taker) buy volume, when the source has it. */
export interface HistCandle extends Candle {
  takerBuyVolume?: number;
}

export type HistorySource = "auto" | "binance" | "coindcx";

const BINANCE = "https://fapi.binance.com";
const COINDCX = "https://public.coindcx.com";

/** Binance USDT-M klines, paged backwards with endTime (1500 per page). Includes taker buy volume. */
export async function binanceHistory(linear: string, tf: Timeframe, bars: number): Promise<HistCandle[]> {
  const out: HistCandle[] = [];
  let endTime: number | undefined;
  for (let page = 0; page < 20 && out.length < bars; page++) {
    const limit = Math.min(1500, bars - out.length + 1);
    const rows = await request<unknown[][]>(`${BINANCE}/fapi/v1/klines?${qs({ symbol: linear, interval: tf, limit, endTime })}`, {
      source: "binance",
      ttlMs: endTime === undefined ? 20_000 : 600_000,
    });
    if (!Array.isArray(rows) || !rows.length) break;
    const chunk = rows.map((r) => ({
      time: num(r[0]), open: num(r[1]), high: num(r[2]), low: num(r[3]), close: num(r[4]), volume: num(r[5]), takerBuyVolume: num(r[9]),
    }));
    out.unshift(...chunk);
    const first = chunk[0].time;
    if (rows.length < limit) break;
    endTime = first - 1;
  }
  const clean = sortAndDedupe(out) as HistCandle[];
  return clean.slice(-bars);
}

/**
 * CoinDCX futures candles, paged backwards with from/to. The endpoint serves 1, 5 and 60
 * minute bars natively; 15m and 30m are built from 5m.
 */
export async function coindcxHistory(pair: string, tf: Timeframe, bars: number): Promise<HistCandle[]> {
  const native: Partial<Record<Timeframe, { res: string; from: Timeframe }>> = {
    "1m": { res: "1", from: "1m" }, "5m": { res: "5", from: "5m" }, "15m": { res: "5", from: "5m" }, "30m": { res: "5", from: "5m" },
    "1h": { res: "60", from: "1h" }, "2h": { res: "60", from: "1h" }, "4h": { res: "60", from: "1h" },
  };
  const m = native[tf];
  if (!m) throw new SourceError("coindcx", `history not supported for ${tf}`);
  const baseMs = TF_MS[m.from];
  const need = Math.ceil((bars + 2) * (TF_MS[tf] / baseMs));
  const pageBars = 1000;
  let to = Math.floor(Date.now() / 1000);
  const raw: Candle[] = [];
  for (let page = 0; page < 40 && raw.length < need; page++) {
    const from = to - Math.floor((pageBars * baseMs) / 1000);
    const r = await request<{ s?: string; data?: Record<string, unknown>[] }>(
      `${COINDCX}/market_data/candlesticks?${qs({ pair, from, to, resolution: m.res, pcode: "f" })}`,
      { source: "coindcx", ttlMs: page === 0 ? 20_000 : 600_000 },
    );
    if (!r.data || !r.data.length) break;
    raw.push(...r.data.map((d) => {
      let t = num(d.time);
      if (t < 1e12) t *= 1000;
      return { time: t, open: num(d.open), high: num(d.high), low: num(d.low), close: num(d.close), volume: num(d.volume) };
    }));
    to = from - 1;
  }
  let candles = sortAndDedupe(raw);
  if (m.from !== tf) candles = aggregateCandles(candles, tf, m.from);
  return candles.slice(-bars);
}

/**
 * Long candle history for backtests and the scalp model. "auto" tries Binance futures first
 * (deepest liquidity, has taker buy volume), then CoinDCX futures (what the user trades).
 */
export async function getHistory(symbol: string, tf: Timeframe, bars: number, source: HistorySource = "auto") {
  const s = normalizeSymbol(symbol);
  const order: [string, () => Promise<HistCandle[]>][] = [];
  if (source !== "coindcx") order.push(["binance-futures", () => binanceHistory(s.linear, tf, bars)]);
  if (source !== "binance") order.push(["coindcx-futures", () => coindcxHistory(s.coindcx, tf, bars)]);
  const errors: string[] = [];
  for (const [name, fn] of order) {
    try {
      const candles = await cached(`hist:${name}:${s.linear}:${tf}:${bars}`, 60_000, fn);
      if (candles.length >= Math.min(300, bars)) return { candles, source: name, errors };
      errors.push(`${name}: only ${candles.length} candles`);
    } catch (e) {
      errors.push(`${name}: ${(e as Error).message}`);
    }
  }
  throw new Error(`No candle history for ${s.linear} ${tf}. ${errors.join(" | ")}`);
}

/** Drops the last candle when it is still forming (its close time is in the future). */
export function closedOnly<T extends Candle>(c: T[], tf: Timeframe, now = Date.now()): T[] {
  if (!c.length) return c;
  const last = c[c.length - 1];
  return last.time + TF_MS[tf] > now ? c.slice(0, -1) : c;
}
