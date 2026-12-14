import { findSwings } from "./levels.js";
import { px } from "../lib/http.js";
import type { Candle } from "../lib/types.js";

/**
 * Market structure from swing points: higher highs / higher lows (uptrend), lower highs /
 * lower lows (downtrend), the latest break of structure (BOS, continuation) and change of
 * character (CHoCH, first break against the prior structure).
 */
export function marketStructure(c: Candle[], left = 3, right = 3) {
  const swings = findSwings(c, left, right);
  const highs = swings.filter((s) => s.type === "high");
  const lows = swings.filter((s) => s.type === "low");
  const label = (arr: typeof swings, kind: "high" | "low") =>
    arr.slice(1).map((s, i) => ({ index: s.index, time: new Date(s.time).toISOString(), price: px(s.price), tag: kind === "high" ? (s.price > arr[i].price ? "HH" : "LH") : s.price > arr[i].price ? "HL" : "LL" }));
  const hl = label(highs, "high");
  const ll = label(lows, "low");
  const recentHighs = hl.slice(-3).map((x) => x.tag);
  const recentLows = ll.slice(-3).map((x) => x.tag);
  const upVotes = recentHighs.filter((t) => t === "HH").length + recentLows.filter((t) => t === "HL").length;
  const downVotes = recentHighs.filter((t) => t === "LH").length + recentLows.filter((t) => t === "LL").length;
  const structure = upVotes >= downVotes + 2 ? "uptrend (higher highs and higher lows)" : downVotes >= upVotes + 2 ? "downtrend (lower highs and lower lows)" : "range / transition";

  // Walk candles and record breaks of the most recent confirmed swing high / low.
  type Brk = { type: "BOS" | "CHoCH"; direction: "bullish" | "bearish"; level: number; index: number; time: string };
  const breaks: Brk[] = [];
  let bias: "bullish" | "bearish" | null = null;
  let lastHigh: number | null = null;
  let lastLow: number | null = null;
  let usedHigh = -1, usedLow = -1;
  const confirmedHighs: { price: number; index: number }[] = [];
  const confirmedLows: { price: number; index: number }[] = [];
  for (let i = 0; i < c.length; i++) {
    for (const s of swings) if (s.index + right === i) (s.type === "high" ? confirmedHighs : confirmedLows).push({ price: s.price, index: s.index });
    lastHigh = confirmedHighs.length ? confirmedHighs[confirmedHighs.length - 1].price : null;
    lastLow = confirmedLows.length ? confirmedLows[confirmedLows.length - 1].price : null;
    const hIdx = confirmedHighs.length - 1, lIdx = confirmedLows.length - 1;
    if (lastHigh !== null && hIdx !== usedHigh && c[i].close > lastHigh) {
      breaks.push({ type: bias === "bearish" ? "CHoCH" : "BOS", direction: "bullish", level: px(lastHigh), index: i, time: new Date(c[i].time).toISOString() });
      bias = "bullish";
      usedHigh = hIdx;
    } else if (lastLow !== null && lIdx !== usedLow && c[i].close < lastLow) {
      breaks.push({ type: bias === "bullish" ? "CHoCH" : "BOS", direction: "bearish", level: px(lastLow), index: i, time: new Date(c[i].time).toISOString() });
      bias = "bearish";
      usedLow = lIdx;
    }
  }
  const last = breaks[breaks.length - 1] ?? null;
  return {
    structure,
    recentSwingHighs: hl.slice(-4),
    recentSwingLows: ll.slice(-4),
    lastBreak: last ? { ...last, barsAgo: c.length - 1 - last.index } : null,
    recentBreaks: breaks.slice(-5).map((b) => ({ ...b, barsAgo: c.length - 1 - b.index })),
    currentBias: bias,
    invalidation: {
      bullishBelow: lastLow === null ? null : px(lastLow),
      bearishAbove: lastHigh === null ? null : px(lastHigh),
    },
  };
}
