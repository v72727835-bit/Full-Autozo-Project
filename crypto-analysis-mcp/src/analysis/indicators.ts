import type { Candle } from "../lib/types.js";

/** Every series has the same length as its input; values before the warm-up are null. */
export type Series = (number | null)[];

export function lastValue(s: Series, back = 0): number | null {
  let seen = 0;
  for (let i = s.length - 1; i >= 0; i--) {
    if (s[i] !== null && Number.isFinite(s[i] as number)) {
      if (seen === back) return s[i];
      seen++;
    }
  }
  return null;
}

export function sma(values: number[], period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

/** EMA seeded with the SMA of the first `period` values. Accepts leading nulls. */
export function ema(values: (number | null)[], period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  const k = 2 / (period + 1);
  let start = values.findIndex((v) => v !== null);
  if (start < 0) return out;
  if (values.length - start < period) return out;
  let seed = 0;
  for (let i = start; i < start + period; i++) seed += values[i] as number;
  let prev = seed / period;
  out[start + period - 1] = prev;
  for (let i = start + period; i < values.length; i++) {
    const v = values[i];
    if (v === null) continue;
    prev = v * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

/** Wilder's RSI. */
export function rsi(closes: number[], period = 14): Series {
  const out: Series = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d >= 0) gain += d;
    else loss -= d;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  const calc = () => (avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - 100 / (1 + avgGain / avgLoss));
  out[period] = calc();
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(d, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-d, 0)) / period;
    out[i] = calc();
  }
  return out;
}

export function macd(closes: number[], fast = 12, slow = 26, signal = 9) {
  const f = ema(closes, fast);
  const s = ema(closes, slow);
  const line: Series = closes.map((_, i) => (f[i] !== null && s[i] !== null ? (f[i] as number) - (s[i] as number) : null));
  const sig = ema(line, signal);
  const hist: Series = line.map((v, i) => (v !== null && sig[i] !== null ? v - (sig[i] as number) : null));
  return { line, signal: sig, hist };
}

export function stdev(values: number[], period: number): Series {
  const m = sma(values, period);
  return values.map((_, i) => {
    if (m[i] === null) return null;
    let s = 0;
    for (let j = i - period + 1; j <= i; j++) s += (values[j] - (m[i] as number)) ** 2;
    return Math.sqrt(s / period);
  });
}

export function bollinger(closes: number[], period = 20, mult = 2) {
  const mid = sma(closes, period);
  const sd = stdev(closes, period);
  const upper: Series = mid.map((m, i) => (m === null ? null : m + mult * (sd[i] as number)));
  const lower: Series = mid.map((m, i) => (m === null ? null : m - mult * (sd[i] as number)));
  return { upper, mid, lower };
}

export function trueRange(c: Candle[]): number[] {
  return c.map((x, i) => (i === 0 ? x.high - x.low : Math.max(x.high - x.low, Math.abs(x.high - c[i - 1].close), Math.abs(x.low - c[i - 1].close))));
}

/** Wilder's ATR. */
export function atr(c: Candle[], period = 14): Series {
  const tr = trueRange(c);
  const out: Series = new Array(c.length).fill(null);
  if (c.length < period) return out;
  let prev = tr.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = prev;
  for (let i = period; i < c.length; i++) {
    prev = (prev * (period - 1) + tr[i]) / period;
    out[i] = prev;
  }
  return out;
}

/** Wilder's ADX with +DI / -DI. */
export function adx(c: Candle[], period = 14) {
  const n = c.length;
  const plusDI: Series = new Array(n).fill(null);
  const minusDI: Series = new Array(n).fill(null);
  const adxS: Series = new Array(n).fill(null);
  if (n < period * 2 + 1) return { adx: adxS, plusDI, minusDI };
  const tr = trueRange(c);
  const pdm: number[] = [0];
  const mdm: number[] = [0];
  for (let i = 1; i < n; i++) {
    const up = c[i].high - c[i - 1].high;
    const down = c[i - 1].low - c[i].low;
    pdm.push(up > down && up > 0 ? up : 0);
    mdm.push(down > up && down > 0 ? down : 0);
  }
  let trS = 0, pS = 0, mS = 0;
  for (let i = 1; i <= period; i++) {
    trS += tr[i];
    pS += pdm[i];
    mS += mdm[i];
  }
  const dx: Series = new Array(n).fill(null);
  const setAt = (i: number) => {
    const p = trS === 0 ? 0 : (100 * pS) / trS;
    const m = trS === 0 ? 0 : (100 * mS) / trS;
    plusDI[i] = p;
    minusDI[i] = m;
    dx[i] = p + m === 0 ? 0 : (100 * Math.abs(p - m)) / (p + m);
  };
  setAt(period);
  for (let i = period + 1; i < n; i++) {
    trS = trS - trS / period + tr[i];
    pS = pS - pS / period + pdm[i];
    mS = mS - mS / period + mdm[i];
    setAt(i);
  }
  const first = period * 2 - 1;
  let prev = 0;
  for (let i = period; i <= first; i++) prev += dx[i] as number;
  prev /= period;
  adxS[first] = prev;
  for (let i = first + 1; i < n; i++) {
    prev = (prev * (period - 1) + (dx[i] as number)) / period;
    adxS[i] = prev;
  }
  return { adx: adxS, plusDI, minusDI };
}

export function stochRsi(closes: number[], rsiPeriod = 14, stochPeriod = 14, kSmooth = 3, dSmooth = 3) {
  const r = rsi(closes, rsiPeriod);
  const raw: Series = r.map((v, i) => {
    if (v === null || i < rsiPeriod + stochPeriod - 1) return null;
    const win = r.slice(i - stochPeriod + 1, i + 1) as number[];
    const hi = Math.max(...win);
    const lo = Math.min(...win);
    return hi === lo ? 50 : ((v - lo) / (hi - lo)) * 100;
  });
  const smooth = (s: Series, p: number): Series =>
    s.map((_, i) => {
      const win = s.slice(Math.max(0, i - p + 1), i + 1);
      if (win.length < p || win.some((x) => x === null)) return null;
      return (win as number[]).reduce((a, b) => a + b, 0) / p;
    });
  const k = smooth(raw, kSmooth);
  const d = smooth(k, dSmooth);
  return { k, d };
}

export function obv(c: Candle[]): number[] {
  const out: number[] = [0];
  for (let i = 1; i < c.length; i++) {
    const prev = out[i - 1];
    out.push(c[i].close > c[i - 1].close ? prev + c[i].volume : c[i].close < c[i - 1].close ? prev - c[i].volume : prev);
  }
  return out;
}

/** VWAP anchored at the first candle given. */
export function vwap(c: Candle[]): number {
  let pv = 0, v = 0;
  for (const x of c) {
    pv += ((x.high + x.low + x.close) / 3) * x.volume;
    v += x.volume;
  }
  return v === 0 ? NaN : pv / v;
}

/** Least-squares slope of the last n values, as % of the mean per bar. */
export function slopePct(values: number[], n: number): number {
  const v = values.slice(-n);
  if (v.length < 2) return 0;
  const xs = v.map((_, i) => i);
  const mx = (v.length - 1) / 2;
  const my = v.reduce((a, b) => a + b, 0) / v.length;
  let num = 0, den = 0;
  xs.forEach((x, i) => {
    num += (x - mx) * (v[i] - my);
    den += (x - mx) ** 2;
  });
  if (den === 0 || my === 0) return 0;
  return ((num / den) / Math.abs(my)) * 100;
}
