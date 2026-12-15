import { num, qs, request } from "../lib/http.js";
import { candleTtl, sortAndDedupe } from "../lib/timeframes.js";
import type { Candle, Timeframe } from "../lib/types.js";

/** Binance USDⓈ-M futures public REST API (no key needed). */
const BASE = "https://fapi.binance.com";
const src = "binance";

export async function binanceCandles(symbol: string, tf: Timeframe, limit = 500): Promise<Candle[]> {
  const rows = await request<unknown[][]>(`${BASE}/fapi/v1/klines?${qs({ symbol, interval: tf, limit: Math.min(limit, 1500) })}`, {
    source: src,
    ttlMs: candleTtl(tf),
  });
  return sortAndDedupe(
    rows.map((r) => ({ time: num(r[0]), open: num(r[1]), high: num(r[2]), low: num(r[3]), close: num(r[4]), volume: num(r[5]) })),
  );
}

export async function binanceTicker(symbol: string) {
  const t = await request<Record<string, string>>(`${BASE}/fapi/v1/ticker/24hr?${qs({ symbol })}`, { source: src, ttlMs: 5_000 });
  return {
    last: num(t.lastPrice),
    high24h: num(t.highPrice),
    low24h: num(t.lowPrice),
    changePct24h: num(t.priceChangePercent),
    volume24h: num(t.volume),
    quoteVolume24h: num(t.quoteVolume),
  };
}

export async function binancePremium(symbol: string) {
  const p = await request<Record<string, string | number>>(`${BASE}/fapi/v1/premiumIndex?${qs({ symbol })}`, { source: src, ttlMs: 10_000 });
  return {
    markPrice: num(p.markPrice),
    indexPrice: num(p.indexPrice),
    fundingRate: num(p.lastFundingRate),
    nextFundingTime: num(p.nextFundingTime),
  };
}

export async function binanceFundingHistory(symbol: string, limit = 21) {
  const rows = await request<Record<string, string | number>[]>(`${BASE}/fapi/v1/fundingRate?${qs({ symbol, limit })}`, {
    source: src,
    ttlMs: 300_000,
  });
  return rows.map((r) => ({ time: num(r.fundingTime), rate: num(r.fundingRate) }));
}

export async function binanceOpenInterest(symbol: string) {
  const r = await request<Record<string, string | number>>(`${BASE}/fapi/v1/openInterest?${qs({ symbol })}`, { source: src, ttlMs: 15_000 });
  return { openInterest: num(r.openInterest), time: num(r.time) };
}

type Period = "5m" | "15m" | "30m" | "1h" | "2h" | "4h" | "6h" | "12h" | "1d";

export async function binanceOpenInterestHist(symbol: string, period: Period = "1h", limit = 25) {
  const rows = await request<Record<string, string | number>[]>(
    `${BASE}/futures/data/openInterestHist?${qs({ symbol, period, limit })}`,
    { source: src, ttlMs: 60_000 },
  );
  return rows.map((r) => ({ time: num(r.timestamp), openInterest: num(r.sumOpenInterest), openInterestUsd: num(r.sumOpenInterestValue) }));
}

async function ratio(path: string, symbol: string, period: Period, limit: number) {
  const rows = await request<Record<string, string | number>[]>(`${BASE}${path}?${qs({ symbol, period, limit })}`, {
    source: src,
    ttlMs: 60_000,
  });
  return rows.map((r) => ({
    time: num(r.timestamp),
    ratio: num(r.longShortRatio ?? r.buySellRatio),
    long: num(r.longAccount ?? r.longPosition ?? r.buyVol),
    short: num(r.shortAccount ?? r.shortPosition ?? r.sellVol),
  }));
}

/** Share of all accounts that are net long vs short. */
export const binanceGlobalLongShort = (s: string, p: Period = "1h", l = 24) => ratio("/futures/data/globalLongShortAccountRatio", s, p, l);
/** Top 20% traders by margin, by position size. */
export const binanceTopTraderPositions = (s: string, p: Period = "1h", l = 24) => ratio("/futures/data/topLongShortPositionRatio", s, p, l);
/** Taker buy volume / taker sell volume. */
export const binanceTakerRatio = (s: string, p: Period = "1h", l = 24) => ratio("/futures/data/takerlongshortRatio", s, p, l);

export async function binanceOrderbook(symbol: string, limit = 500) {
  const d = await request<{ bids: string[][]; asks: string[][] }>(`${BASE}/fapi/v1/depth?${qs({ symbol, limit })}`, {
    source: src,
    ttlMs: 3_000,
  });
  return {
    bids: d.bids.map((b) => [num(b[0]), num(b[1])] as [number, number]),
    asks: d.asks.map((a) => [num(a[0]), num(a[1])] as [number, number]),
  };
}

/** Binance SPOT candles (used for ratio pairs such as ETHBTC). */
export async function binanceSpotCandles(symbol: string, tf: Timeframe, limit = 200): Promise<Candle[]> {
  const rows = await request<unknown[][]>(`https://api.binance.com/api/v3/klines?${qs({ symbol, interval: tf, limit: Math.min(limit, 1000) })}`, {
    source: src,
    ttlMs: candleTtl(tf),
  });
  return sortAndDedupe(
    rows.map((r) => ({ time: num(r[0]), open: num(r[1]), high: num(r[2]), low: num(r[3]), close: num(r[4]), volume: num(r[5]) })),
  );
}

/** A candle plus taker (aggressive) buy volume, from Binance klines field 9. */
export interface FlowCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  /** Base volume (coins). */
  volume: number;
  /** Base volume bought by aggressive buyers (market orders lifting the ask). */
  takerBuyVolume: number;
  quoteVolume: number;
  trades: number;
}

export function parseFlowKlines(rows: unknown[][]): FlowCandle[] {
  return rows
    .map((r) => ({
      time: num(r[0]), open: num(r[1]), high: num(r[2]), low: num(r[3]), close: num(r[4]), volume: num(r[5]),
      quoteVolume: num(r[7]), trades: num(r[8]), takerBuyVolume: num(r[9]),
    }))
    .filter((c) => Number.isFinite(c.close) && Number.isFinite(c.takerBuyVolume))
    .sort((a, b) => a.time - b.time);
}

/** Binance klines with taker buy volume, from futures (perp) or spot. */
export async function binanceFlowCandles(market: "futures" | "spot", symbol: string, tf: Timeframe, limit = 500): Promise<FlowCandle[]> {
  const url = market === "futures"
    ? `${BASE}/fapi/v1/klines?${qs({ symbol, interval: tf, limit: Math.min(limit, 1500) })}`
    : `https://api.binance.com/api/v3/klines?${qs({ symbol, interval: tf, limit: Math.min(limit, 1000) })}`;
  const rows = await request<unknown[][]>(url, { source: src, ttlMs: candleTtl(tf) });
  return parseFlowKlines(rows);
}
