import { atr, ema, macd, rsi } from "./indicators.js";
import { round } from "../lib/http.js";
import type { Candle } from "../lib/types.js";

/** Features that describe the "setup" on each bar, so similar past bars can be found. */
export function barFeatures(c: Candle[]) {
  const closes = c.map((x) => x.close);
  const e50 = ema(closes, 50), e200 = ema(closes, 200), e21 = ema(closes, 21);
  const r = rsi(closes, 14);
  const m = macd(closes);
  return c.map((x, i) => {
    if (r[i] === null || m.hist[i] === null || e50[i] === null || e21[i] === null) return null;
    const rv = r[i] as number;
    return {
      aboveEma200: e200[i] === null ? null : x.close > (e200[i] as number),
      aboveEma50: x.close > (e50[i] as number),
      emaStack: (e21[i] as number) > (e50[i] as number) ? "up" : "down",
      rsiZone: rv >= 70 ? "overbought" : rv >= 55 ? "bullish" : rv > 45 ? "neutral" : rv > 30 ? "bearish" : "oversold",
      macdUp: (m.hist[i] as number) > 0,
    };
  });
}

type Features = NonNullable<ReturnType<typeof barFeatures>[number]>;

function same(a: Features, b: Features) {
  return a.aboveEma50 === b.aboveEma50 && a.emaStack === b.emaStack && a.rsiZone === b.rsiZone && a.macdUp === b.macdUp && (a.aboveEma200 === null || b.aboveEma200 === null || a.aboveEma200 === b.aboveEma200);
}

function stats(xs: number[]) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return {
    samples: xs.length,
    upPct: round((xs.filter((x) => x > 0).length / xs.length) * 100, 1),
    avgReturnPct: round(mean, 3),
    medianReturnPct: round(s[Math.floor(s.length / 2)], 3),
    worstPct: round(s[0], 3),
    bestPct: round(s[s.length - 1], 3),
  };
}

/**
 * Finds past bars whose setup matches the current one (trend stack, RSI zone, MACD side,
 * price vs EMAs) and measures what price did over the next N bars. Matches closer than the
 * horizon to each other are skipped so one move is not counted many times.
 */
export function similarSetups(c: Candle[], horizons = [6, 12, 24]) {
  const f = barFeatures(c);
  const now = f[f.length - 1];
  if (!now) throw new Error("Not enough candles to describe the current setup (need 60+)");
  const maxH = Math.max(...horizons);
  const matches: number[] = [];
  let lastTaken = -Infinity;
  for (let i = 0; i < c.length - 1 - maxH; i++) {
    const fi = f[i];
    if (fi && same(fi, now) && i - lastTaken >= Math.min(...horizons)) {
      matches.push(i);
      lastTaken = i;
    }
  }
  const forward = Object.fromEntries(
    horizons.map((h) => [`next${h}Bars`, stats(matches.map((i) => ((c[i + h].close - c[i].close) / c[i].close) * 100))]),
  );
  // Worst move against a long / short within the longest horizon
  const mae = matches.map((i) => {
    const win = c.slice(i + 1, i + 1 + maxH);
    return { down: ((Math.min(...win.map((x) => x.low)) - c[i].close) / c[i].close) * 100, up: ((Math.max(...win.map((x) => x.high)) - c[i].close) / c[i].close) * 100 };
  });
  return {
    currentSetup: now,
    matches: matches.length,
    forward,
    typicalDipPct: mae.length ? round(mae.reduce((a, b) => a + b.down, 0) / mae.length, 3) : null,
    typicalRallyPct: mae.length ? round(mae.reduce((a, b) => a + b.up, 0) / mae.length, 3) : null,
    reliability: matches.length >= 30 ? "decent sample" : matches.length >= 10 ? "small sample, treat with care" : "too few matches to rely on",
  };
}

/**
 * Simulates a trade from every bar (or only setup-matching bars) with a stop and target set
 * in ATR multiples, and counts which is hit first within the horizon. If both are inside
 * one candle we count the stop first (conservative).
 */
export function atrBracketBacktest(
  c: Candle[],
  opts: { side: "long" | "short"; stopAtr: number; targetAtr: number; horizon: number; onlySimilar?: boolean; feeRate?: number; slippageRate?: number },
) {
  const a = atr(c, 14);
  const f = opts.onlySimilar ? barFeatures(c) : null;
  const now = f ? f[f.length - 1] : null;
  const dir = opts.side === "long" ? 1 : -1;
  let wins = 0, losses = 0, timeouts = 0, sumR = 0, n = 0;
  const rs: number[] = [];
  // Default costs per side: CoinDCX futures taker fee 0.05% + 18% GST, plus 0.01% slippage.
  const perSide = (opts.feeRate ?? 0.00059) + (opts.slippageRate ?? 0.0001);
  const feeR = (atrV: number, price: number) => (2 * perSide * price) / (opts.stopAtr * atrV);
  let lastExit = -1;
  for (let i = 200; i < c.length - 1; i++) {
    if (i <= lastExit) continue;
    const atrV = a[i];
    if (atrV === null) continue;
    if (f && now) {
      const fi = f[i];
      if (!fi || !same(fi, now)) continue;
    }
    const entry = c[i].close;
    const stop = entry - dir * opts.stopAtr * atrV;
    const target = entry + dir * opts.targetAtr * atrV;
    let outcome: "win" | "loss" | "timeout" = "timeout";
    let exitIdx = Math.min(c.length - 1, i + opts.horizon);
    for (let j = i + 1; j <= Math.min(c.length - 1, i + opts.horizon); j++) {
      const hitStop = dir === 1 ? c[j].low <= stop : c[j].high >= stop;
      const hitTarget = dir === 1 ? c[j].high >= target : c[j].low <= target;
      if (hitStop) { outcome = "loss"; exitIdx = j; break; }
      if (hitTarget) { outcome = "win"; exitIdx = j; break; }
    }
    const fr = feeR(atrV, entry);
    n++;
    const r = outcome === "win" ? opts.targetAtr / opts.stopAtr - fr : outcome === "loss" ? -1 - fr : ((c[exitIdx].close - entry) * dir) / (opts.stopAtr * atrV) - fr;
    if (outcome === "win") wins++;
    else if (outcome === "loss") losses++;
    else timeouts++;
    sumR += r;
    rs.push(r);
    lastExit = exitIdx; // no overlapping trades
  }
  const rr = opts.targetAtr / opts.stopAtr;
  return {
    trades: n,
    wins,
    losses,
    timeouts,
    winRatePct: n ? round((wins / n) * 100, 1) : null,
    lossRatePct: n ? round((losses / n) * 100, 1) : null,
    /** Share of trades where neither stop nor target was hit in time (closed at market). */
    timeoutRatePct: n ? round((timeouts / n) * 100, 1) : null,
    breakevenWinRatePct: round((1 / (1 + rr)) * 100, 1),
    avgRPerTrade: n ? round(sumR / n, 3) : null,
    totalR: round(sumR, 2),
    rewardRisk: round(rr, 2),
    tStat: (() => {
      if (n < 2) return null;
      const m = sumR / n;
      const sd = Math.sqrt(rs.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1));
      return sd > 0 ? round(m / (sd / Math.sqrt(n)), 2) : null;
    })(),
    verdict: !n ? "no trades" : sumR / n > 0.1 ? "positive edge in this sample" : sumR / n < -0.1 ? "negative edge in this sample" : "roughly breakeven in this sample",
    note: "Past candles only, one sample period, fees and slippage taken off. Timeouts are trades closed at market after the horizon. A positive past result does not mean future profit; |tStat| under ~2 can easily be luck.",
  };
}
