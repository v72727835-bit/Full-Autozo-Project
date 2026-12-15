import { binanceFlowCandles, type FlowCandle } from "../sources/binance.js";
import { coinbaseCandles } from "../sources/coinbase.js";
import { normalizeSymbol } from "../lib/symbols.js";
import { px, round, settle } from "../lib/http.js";
import type { Timeframe } from "../lib/types.js";

/** Cumulative volume delta: running total of (aggressive buys - aggressive sells). */
export function cvdSeries(c: FlowCandle[]) {
  let cum = 0;
  return c.map((x) => {
    const delta = 2 * x.takerBuyVolume - x.volume;
    cum += delta;
    return { time: x.time, close: x.close, delta, cvd: cum };
  });
}

export interface FlowWindow {
  bars: number;
  priceChangePct: number;
  netDeltaCoin: number;
  netDeltaUsd: number;
  /** Net delta as a share of all volume in the window, -100..100. */
  buyPressurePct: number;
  read: string;
}

export function flowWindow(c: FlowCandle[], bars: number): FlowWindow | null {
  if (c.length < bars + 1) return null;
  const w = c.slice(-bars);
  const start = c[c.length - bars - 1].close, end = w[w.length - 1].close;
  const vol = w.reduce((a, x) => a + x.volume, 0);
  const delta = w.reduce((a, x) => a + (2 * x.takerBuyVolume - x.volume), 0);
  const usd = w.reduce((a, x) => a + (2 * x.takerBuyVolume - x.volume) * x.close, 0);
  const pCh = ((end - start) / start) * 100;
  const bp = vol ? (delta / vol) * 100 : 0;
  const flat = Math.abs(bp) < 1.5;
  const read =
    flat ? (Math.abs(pCh) > 1 ? `price moved ${round(pCh, 2)}% with balanced aggressive flow: passive orders are driving it` : "balanced flow")
    : bp > 0 && pCh > 0 ? "price up on net aggressive buying: the move is backed by buyers"
    : bp < 0 && pCh < 0 ? "price down on net aggressive selling: sellers are in control"
    : bp > 0 && pCh <= 0 ? "aggressive buying but price not rising: buyers are being absorbed by passive sellers (bearish warning)"
    : "aggressive selling but price not falling: sellers are being absorbed by passive buyers (bullish warning)";
  return { bars, priceChangePct: round(pCh, 2), netDeltaCoin: round(delta, 2), netDeltaUsd: Math.round(usd), buyPressurePct: round(bp, 2), read };
}

/** Coinbase (US spot) price minus Binance spot price, in %, per matching hour. */
export function premiumSeries(cb: { time: number; close: number }[], bn: { time: number; close: number }[]) {
  const map = new Map(bn.map((x) => [x.time, x.close]));
  return cb.filter((x) => map.has(x.time)).map((x) => ({ time: x.time, premiumPct: ((x.close - map.get(x.time)!) / map.get(x.time)!) * 100 }));
}

export async function orderFlow(symbol: string, timeframe: Timeframe = "1h", limit = 168) {
  const s = normalizeSymbol(symbol);
  const { data, errors } = await settle({
    perp: () => binanceFlowCandles("futures", s.linear, timeframe, limit),
    spot: () => binanceFlowCandles("spot", s.linear, timeframe, limit),
    spotHourly: () => binanceFlowCandles("spot", s.linear, "1h", 300),
    coinbase: () => coinbaseCandles(s.base, 3600),
  });
  if (!data.perp && !data.spot) throw new Error(`No order-flow data for ${s.linear}. ${errors.join(" | ")}`);
  const wins = (c?: FlowCandle[]) => (c ? { last4: flowWindow(c, 4), last24: flowWindow(c, 24), full: flowWindow(c, c.length - 1) } : null);
  const perp = wins(data.perp), spot = wins(data.spot);
  const trail = (c?: FlowCandle[]) => (c ? cvdSeries(c).slice(-24).map((x) => ({ time: new Date(x.time).toISOString(), close: px(x.close), cvd: round(x.cvd, 1) })) : null);

  let coinbasePremium: Record<string, unknown> | null = null;
  if (data.coinbase && data.spotHourly) {
    const p = premiumSeries(data.coinbase, data.spotHourly);
    if (p.length >= 24) {
      const avg = (n: number) => round(p.slice(-n).reduce((a, x) => a + x.premiumPct, 0) / Math.min(n, p.length), 4);
      const now = p[p.length - 1].premiumPct;
      coinbasePremium = {
        nowPct: round(now, 4),
        avg24hPct: avg(24),
        avg7dPct: avg(168),
        read: now > 0.05 ? "Coinbase trades above Binance: US buyers (often institutions / ETF-related) are paying up, supportive" : now < -0.05 ? "Coinbase trades below Binance: US selling pressure, a headwind" : "no meaningful US premium or discount",
      };
    }
  }

  const read: string[] = [];
  if (perp?.last24) read.push(`Perp flow, last 24 bars: ${perp.last24.read} (buy pressure ${perp.last24.buyPressurePct}%, net ${round(perp.last24.netDeltaUsd / 1e6, 1)}M USD).`);
  if (spot?.last24) read.push(`Spot flow, last 24 bars: ${spot.last24.read} (buy pressure ${spot.last24.buyPressurePct}%).`);
  if (perp?.last24 && spot?.last24) {
    const a = perp.last24.buyPressurePct, b = spot.last24.buyPressurePct;
    if (b > 1.5 && a < -1.5) read.push("Spot buyers lead while perps sell: a healthier, spot-driven market.");
    else if (a > 1.5 && b < -1.5) read.push("Perp buying without spot support: leverage-driven move, fragile and prone to flushes.");
  }
  if (coinbasePremium) read.push(`Coinbase premium ${coinbasePremium.nowPct}% (24h avg ${coinbasePremium.avg24hPct}%): ${coinbasePremium.read}.`);

  return {
    symbol: s.linear,
    timeframe,
    perp,
    spot,
    perpCvdLast24: trail(data.perp),
    spotCvdLast24: trail(data.spot),
    coinbasePremium,
    read,
    errors,
    note: "Delta = taker buy volume minus taker sell volume on Binance (the largest venue). Coinbase premium compares Coinbase USD with Binance USDT, so a small USDT/USD gap is included.",
  };
}
