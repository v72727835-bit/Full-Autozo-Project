import { TF_MS, type Candle, type Timeframe } from "../lib/types.js";
import { px, round } from "../lib/http.js";

const ist = (t: number) => new Date(t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

/**
 * Did the last CLOSED candle close above / below the given levels? A forming candle is never
 * used, so a wick through a level does not count. "justCrossed" means the candle before it
 * closed on the other side, i.e. this is a fresh break rather than one already reported.
 */
export function levelCloseCheck(candles: Candle[], tf: Timeframe, levels: { above?: number[]; below?: number[] }, now = Date.now()) {
  const tfMs = TF_MS[tf];
  const closed = candles.filter((c) => c.time + tfMs <= now);
  if (closed.length < 2) throw new Error(`Not enough closed ${tf} candles to check levels.`);
  const last = closed[closed.length - 1];
  const prev = closed[closed.length - 2];
  const checks: { level: number; watch: "close above" | "close below"; triggered: boolean; justCrossed: boolean; distancePct: number; message: string }[] = [];
  for (const level of levels.above ?? []) {
    const triggered = last.close > level;
    const justCrossed = triggered && prev.close <= level;
    checks.push({
      level,
      watch: "close above",
      triggered,
      justCrossed,
      distancePct: round(((last.close - level) / level) * 100, 3),
      message: triggered
        ? `${tf} candle closed at ${px(last.close)}, above ${level}${justCrossed ? " (fresh break: the candle before closed below)" : " (already above on the candle before)"}.`
        : `No ${tf} close above ${level} yet; last close ${px(last.close)} is ${round(((level - last.close) / last.close) * 100, 2)}% below it.`,
    });
  }
  for (const level of levels.below ?? []) {
    const triggered = last.close < level;
    const justCrossed = triggered && prev.close >= level;
    checks.push({
      level,
      watch: "close below",
      triggered,
      justCrossed,
      distancePct: round(((last.close - level) / level) * 100, 3),
      message: triggered
        ? `${tf} candle closed at ${px(last.close)}, below ${level}${justCrossed ? " (fresh break: the candle before closed above)" : " (already below on the candle before)"}.`
        : `No ${tf} close below ${level} yet; last close ${px(last.close)} is ${round(((last.close - level) / last.close) * 100, 2)}% above it.`,
    });
  }
  const fresh = checks.filter((c) => c.justCrossed);
  return {
    timeframe: tf,
    lastClosedCandle: { openTimeIST: ist(last.time), closeTimeIST: ist(last.time + tfMs), open: px(last.open), high: px(last.high), low: px(last.low), close: px(last.close) },
    previousClose: px(prev.close),
    nextCloseIST: ist(last.time + 2 * tfMs),
    anyTriggered: checks.some((c) => c.triggered),
    anyFreshBreak: fresh.length > 0,
    alert: fresh.length ? fresh.map((c) => c.message).join(" ") : null,
    checks,
  };
}
