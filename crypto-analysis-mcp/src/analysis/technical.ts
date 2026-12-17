import { adx, atr, bollinger, ema, lastValue, macd, obv, rsi, slopePct, sma, stochRsi, vwap } from "./indicators.js";
import { candlePatterns, classicPivots, detectDivergence, fibonacci, supportResistance } from "./levels.js";
import { px, round } from "../lib/http.js";
import { marketStructure } from "./structure.js";
import { volumeProfile } from "./volumeProfile.js";
import { volatilityRegime } from "./volatility.js";
import type { Candle, Timeframe } from "../lib/types.js";

export interface TimeframeAnalysis {
  timeframe: Timeframe;
  candles: number;
  lastCandleTime: string;
  close: number;
  trend: "bullish" | "bearish" | "sideways";
  strength: "strong" | "moderate" | "weak";
  score: number;
  indicators: Record<string, unknown>;
  levels: { supports: { price: number; touches: number; strength: number; distancePct: number }[]; resistances: { price: number; touches: number; strength: number; distancePct: number }[] };
  pivots: Record<string, number> | null;
  fibonacci: ReturnType<typeof fibonacci>;
  signals: string[];
  divergences: string[];
  patterns: string[];
  structure: ReturnType<typeof marketStructure>;
  volumeProfile: ReturnType<typeof volumeProfile>;
  volatility: ReturnType<typeof volatilityRegime>;
}

/** Technical read of one timeframe. Score runs from -100 (strongly bearish) to +100 (strongly bullish). */
export function analyzeCandles(c: Candle[], timeframe: Timeframe): TimeframeAnalysis {
  if (c.length < 30) throw new Error(`Need at least 30 candles for ${timeframe}, got ${c.length}`);
  const closes = c.map((x) => x.close);
  const close = closes[closes.length - 1];
  const e9 = lastValue(ema(closes, 9));
  const e21 = lastValue(ema(closes, 21));
  const e50 = lastValue(ema(closes, 50));
  const e200 = lastValue(ema(closes, 200));
  const s20 = lastValue(sma(closes, 20));
  const s50 = lastValue(sma(closes, 50));
  const s200 = lastValue(sma(closes, 200));
  const rsiS = rsi(closes, 14);
  const r = lastValue(rsiS);
  const m = macd(closes);
  const mLine = lastValue(m.line), mSig = lastValue(m.signal), mHist = lastValue(m.hist), mHistPrev = lastValue(m.hist, 1);
  const bb = bollinger(closes);
  const bbU = lastValue(bb.upper), bbM = lastValue(bb.mid), bbL = lastValue(bb.lower);
  const atrV = lastValue(atr(c, 14)) ?? 0;
  const a = adx(c, 14);
  const adxV = lastValue(a.adx), pdi = lastValue(a.plusDI), mdi = lastValue(a.minusDI);
  const st = stochRsi(closes);
  const stK = lastValue(st.k), stD = lastValue(st.d);
  const obvS = obv(c);
  const obvSlope = slopePct(obvS.map((v) => v + 1e-9 + Math.abs(Math.min(...obvS)) + 1), 20);
  const vols = c.map((x) => x.volume);
  // the last candle is usually still forming; compare the last closed candle's volume
  const volAvg = lastValue(sma(vols.slice(0, -1), 20));
  const lastClosedVol = vols[vols.length - 2];
  const vw = vwap(c.slice(-Math.min(c.length, 100)));

  let score = 0;
  const signals: string[] = [];
  const add = (pts: number, msg: string) => { score += pts; signals.push(msg); };

  if (e200 !== null) add(close > e200 ? 15 : -15, close > e200 ? "price above EMA200 (long-term uptrend)" : "price below EMA200 (long-term downtrend)");
  if (e50 !== null) add(close > e50 ? 10 : -10, close > e50 ? "price above EMA50" : "price below EMA50");
  if (e21 !== null) add(close > e21 ? 5 : -5, close > e21 ? "price above EMA21" : "price below EMA21");
  if (e21 !== null && e50 !== null) add(e21 > e50 ? 10 : -10, e21 > e50 ? "EMA21 above EMA50" : "EMA21 below EMA50");
  if (e50 !== null && e200 !== null) add(e50 > e200 ? 10 : -10, e50 > e200 ? "EMA50 above EMA200 (golden-cross regime)" : "EMA50 below EMA200 (death-cross regime)");
  if (mHist !== null) {
    add(mHist > 0 ? 10 : -10, mHist > 0 ? "MACD above signal" : "MACD below signal");
    if (mHistPrev !== null && Math.sign(mHist) !== Math.sign(mHistPrev)) signals.push(mHist > 0 ? "fresh MACD bullish crossover" : "fresh MACD bearish crossover");
    else if (mHistPrev !== null) signals.push(Math.abs(mHist) > Math.abs(mHistPrev) ? "MACD momentum increasing" : "MACD momentum fading");
  }
  if (mLine !== null) score += mLine > 0 ? 5 : -5;
  if (r !== null) {
    if (r >= 55) add(10, `RSI ${round(r, 1)} bullish momentum`);
    else if (r <= 45) add(-10, `RSI ${round(r, 1)} bearish momentum`);
    else signals.push(`RSI ${round(r, 1)} neutral`);
    if (r >= 70) signals.push("RSI overbought (pullback risk)");
    if (r <= 30) signals.push("RSI oversold (bounce risk)");
  }
  if (pdi !== null && mdi !== null) add(pdi > mdi ? 10 : -10, pdi > mdi ? "+DI above -DI (buyers in control)" : "-DI above +DI (sellers in control)");
  if (obvSlope !== 0) add(obvSlope > 0 ? 5 : -5, obvSlope > 0 ? "OBV rising (volume supports buyers)" : "OBV falling (volume supports sellers)");

  const ms = marketStructure(c);
  if (ms.structure.startsWith("uptrend")) add(10, "market structure: higher highs and higher lows");
  else if (ms.structure.startsWith("downtrend")) add(-10, "market structure: lower highs and lower lows");
  if (ms.lastBreak && ms.lastBreak.barsAgo <= 5) signals.push(`recent ${ms.lastBreak.type} ${ms.lastBreak.direction} (${ms.lastBreak.barsAgo} bars ago at ${ms.lastBreak.level})`);
  const vp = volumeProfile(c.slice(-Math.min(c.length, 200)));
  const vol = volatilityRegime(c, timeframe);

  if (adxV !== null) {
    if (adxV < 20) {
      score *= 0.6;
      signals.push(`ADX ${round(adxV, 1)}: weak / ranging market`);
    } else if (adxV >= 25) signals.push(`ADX ${round(adxV, 1)}: trending market`);
  }
  if (bbU !== null && bbL !== null && bbM !== null) {
    if (close > bbU) signals.push("closed above upper Bollinger band (stretched up)");
    if (close < bbL) signals.push("closed below lower Bollinger band (stretched down)");
    if ((bbU - bbL) / bbM < 0.02) signals.push("Bollinger squeeze (volatility contraction, breakout likely)");
  }
  if (volAvg && lastClosedVol > volAvg * 1.8) signals.push(`volume spike: ${round(lastClosedVol / volAvg, 1)}x the 20-bar average`);

  score = Math.max(-100, Math.min(100, Math.round(score)));
  const trend = score >= 25 ? "bullish" : score <= -25 ? "bearish" : "sideways";
  const strength = Math.abs(score) >= 60 ? "strong" : Math.abs(score) >= 35 ? "moderate" : "weak";

  const sr = supportResistance(c, atrV);
  const fmt = (l: { price: number; touches: number; strength: number; distancePct: number }) => ({ price: px(l.price), touches: l.touches, strength: l.strength, distancePct: round(l.distancePct, 2) });
  const prev = c[c.length - 2];
  const piv = ["1d", "1w"].includes(timeframe) ? classicPivots(prev.high, prev.low, prev.close) : null;

  return {
    timeframe,
    candles: c.length,
    lastCandleTime: new Date(c[c.length - 1].time).toISOString(),
    close: px(close),
    trend,
    strength,
    score,
    indicators: {
      ema: { ema9: px(e9 ?? NaN), ema21: px(e21 ?? NaN), ema50: px(e50 ?? NaN), ema200: e200 === null ? null : px(e200) },
      sma: { sma20: px(s20 ?? NaN), sma50: s50 === null ? null : px(s50), sma200: s200 === null ? null : px(s200) },
      rsi14: r === null ? null : round(r, 2),
      macd: { macd: mLine === null ? null : px(mLine), signal: mSig === null ? null : px(mSig), histogram: mHist === null ? null : px(mHist) },
      bollinger: bbU === null ? null : { upper: px(bbU), middle: px(bbM!), lower: px(bbL!), widthPct: round(((bbU - bbL!) / bbM!) * 100, 2), percentB: round((close - bbL!) / (bbU - bbL!), 2) },
      atr14: px(atrV),
      atrPct: round((atrV / close) * 100, 3),
      adx14: adxV === null ? null : { adx: round(adxV, 1), plusDI: round(pdi!, 1), minusDI: round(mdi!, 1) },
      stochRsi: stK === null ? null : { k: round(stK, 1), d: stD === null ? null : round(stD, 1) },
      volume: { lastClosed: round(lastClosedVol, 3), avg20: volAvg === null ? null : round(volAvg, 3), ratio: volAvg ? round(lastClosedVol / volAvg, 2) : null },
      vwap100: px(vw),
      priceVsVwap: Number.isFinite(vw) ? (close > vw ? "above" : "below") : null,
    },
    levels: { supports: sr.supports.map(fmt), resistances: sr.resistances.map(fmt) },
    pivots: piv ? Object.fromEntries(Object.entries(piv).map(([k, v]) => [k, px(v)])) : null,
    fibonacci: (() => {
      const f = fibonacci(c.slice(-Math.min(c.length, 120)));
      return { ...f, swingHigh: px(f.swingHigh), swingLow: px(f.swingLow), levels: Object.fromEntries(Object.entries(f.levels).map(([k, v]) => [k, px(v)])) };
    })(),
    signals,
    divergences: detectDivergence(c, rsiS),
    patterns: candlePatterns(c),
    structure: ms,
    volumeProfile: vp,
    volatility: vol,
  };
}

const WEIGHTS: Record<Timeframe, number> = { "1m": 0.5, "5m": 0.75, "15m": 1, "30m": 1.25, "1h": 2, "2h": 2, "4h": 3, "1d": 3, "1w": 2 };

/** Weighted agreement of the timeframes. Higher timeframes count more. */
export function confluence(analyses: TimeframeAnalysis[]) {
  let w = 0, s = 0;
  for (const a of analyses) {
    w += WEIGHTS[a.timeframe];
    s += a.score * WEIGHTS[a.timeframe];
  }
  const score = w ? Math.round(s / w) : 0;
  const bullish = analyses.filter((a) => a.trend === "bullish").map((a) => a.timeframe);
  const bearish = analyses.filter((a) => a.trend === "bearish").map((a) => a.timeframe);
  const sideways = analyses.filter((a) => a.trend === "sideways").map((a) => a.timeframe);
  // Map the score to a rough lean. This is a reading of indicator agreement, not a forecast.
  const bullishLeanPct = Math.round(50 + score / 2);
  const bias = score >= 25 ? "bullish" : score <= -25 ? "bearish" : "neutral / mixed";
  const aligned = bullish.length === analyses.length || bearish.length === analyses.length;
  return {
    score,
    bias,
    bullishLeanPct,
    bearishLeanPct: 100 - bullishLeanPct,
    timeframesBullish: bullish,
    timeframesBearish: bearish,
    timeframesSideways: sideways,
    allAligned: aligned,
    note: "Lean % is how strongly the indicators agree, weighted toward higher timeframes. It is not a guaranteed probability of price direction.",
  };
}

/** Mechanical if/then scenarios from the key levels (not trade advice). */
export function scenarios(price: number, supports: { price: number }[], resistances: { price: number }[], atrValue: number) {
  const s1 = supports[0]?.price, s2 = supports[1]?.price;
  const r1 = resistances[0]?.price, r2 = resistances[1]?.price;
  const out: string[] = [];
  if (r1) out.push(`Bullish case: a close above ${px(r1)} opens room toward ${r2 ? px(r2) : px(r1 + 2 * atrValue)}.`);
  if (s1) out.push(`Bearish case: a close below ${px(s1)} opens room toward ${s2 ? px(s2) : px(s1 - 2 * atrValue)}.`);
  if (s1 && r1) out.push(`Range: between ${px(s1)} and ${px(r1)} price is in the middle of its levels; breakouts with volume matter more than moves inside the range.`);
  out.push(`Typical candle range (ATR) is about ${px(atrValue)} (${round((atrValue / price) * 100, 2)}% of price); stops tighter than this are easily hit by noise.`);
  return out;
}
