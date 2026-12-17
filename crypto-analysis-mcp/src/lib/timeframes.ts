import { TF_MS, TIMEFRAMES, type Candle, type Timeframe } from "./types.js";

export function parseTimeframe(tf: string): Timeframe {
  const t = tf.trim().toLowerCase().replace("min", "m").replace(/^60m$/, "1h").replace(/^240m$/, "4h").replace(/^d$/, "1d").replace(/^w$/, "1w");
  if ((TIMEFRAMES as readonly string[]).includes(t)) return t as Timeframe;
  throw new Error(`Unsupported timeframe "${tf}". Use one of: ${TIMEFRAMES.join(", ")}`);
}

/** Cache TTL for candles of a timeframe: short for fast frames, longer for slow ones. */
export function candleTtl(tf: Timeframe): number {
  return Math.min(Math.max(TF_MS[tf] / 30, 5_000), 120_000);
}

/**
 * Builds higher-timeframe candles from lower ones (e.g. 4h from 1h). Buckets are aligned
 * to UTC (weeks to Monday 00:00 UTC, like the exchanges). Incomplete leading buckets are dropped.
 */
export function aggregateCandles(candles: Candle[], target: Timeframe, sourceTf: Timeframe): Candle[] {
  const size = TF_MS[target];
  const per = size / TF_MS[sourceTf];
  const weekOffset = target === "1w" ? 4 * 86_400_000 : 0; // 1970-01-01 was a Thursday
  const buckets = new Map<number, Candle[]>();
  for (const c of candles) {
    const key = Math.floor((c.time - weekOffset) / size) * size + weekOffset;
    const arr = buckets.get(key);
    if (arr) arr.push(c);
    else buckets.set(key, [c]);
  }
  const keys = [...buckets.keys()].sort((a, b) => a - b);
  const out: Candle[] = [];
  keys.forEach((k, i) => {
    const arr = buckets.get(k)!.sort((a, b) => a.time - b.time);
    // drop a partial first bucket; keep the last one (it is the current, still-forming candle)
    if (i === 0 && arr.length < per && keys.length > 1) return;
    out.push({
      time: k,
      open: arr[0].open,
      high: Math.max(...arr.map((c) => c.high)),
      low: Math.min(...arr.map((c) => c.low)),
      close: arr[arr.length - 1].close,
      volume: arr.reduce((s, c) => s + c.volume, 0),
    });
  });
  return out;
}

export function sortAndDedupe(candles: Candle[]): Candle[] {
  const m = new Map<number, Candle>();
  for (const c of candles) if ([c.open, c.high, c.low, c.close].every(Number.isFinite)) m.set(c.time, c);
  return [...m.values()].sort((a, b) => a.time - b.time);
}
