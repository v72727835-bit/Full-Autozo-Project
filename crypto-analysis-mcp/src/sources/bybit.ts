import { SourceError, num, qs, request } from "../lib/http.js";
import { candleTtl, sortAndDedupe } from "../lib/timeframes.js";
import type { Candle, Timeframe } from "../lib/types.js";

/** Bybit v5 public market API, linear (USDT) perpetuals. */
const BASE = "https://api.bybit.com";
const src = "bybit";

const INTERVAL: Record<Timeframe, string> = {
  "1m": "1", "5m": "5", "15m": "15", "30m": "30", "1h": "60", "2h": "120", "4h": "240", "1d": "D", "1w": "W",
};

interface BybitResp<T> {
  retCode: number;
  retMsg: string;
  result: T;
}

async function get<T>(path: string, params: Record<string, string | number | undefined>, ttlMs: number): Promise<T> {
  const r = await request<BybitResp<T>>(`${BASE}${path}?${qs({ category: "linear", ...params })}`, { source: src, ttlMs });
  if (r.retCode !== 0) throw new SourceError(src, `${r.retMsg} (code ${r.retCode})`);
  return r.result;
}

export async function bybitCandles(symbol: string, tf: Timeframe, limit = 500): Promise<Candle[]> {
  const r = await get<{ list: string[][] }>("/v5/market/kline", { symbol, interval: INTERVAL[tf], limit: Math.min(limit, 1000) }, candleTtl(tf));
  return sortAndDedupe(
    r.list.map((k) => ({ time: num(k[0]), open: num(k[1]), high: num(k[2]), low: num(k[3]), close: num(k[4]), volume: num(k[5]) })),
  );
}

export async function bybitTicker(symbol: string) {
  const r = await get<{ list: Record<string, string>[] }>("/v5/market/tickers", { symbol }, 5_000);
  const t = r.list[0];
  if (!t) throw new SourceError(src, `no ticker for ${symbol}`);
  return {
    last: num(t.lastPrice),
    markPrice: num(t.markPrice),
    indexPrice: num(t.indexPrice),
    high24h: num(t.highPrice24h),
    low24h: num(t.lowPrice24h),
    changePct24h: num(t.price24hPcnt) * 100,
    volume24h: num(t.volume24h),
    quoteVolume24h: num(t.turnover24h),
    fundingRate: num(t.fundingRate),
    nextFundingTime: num(t.nextFundingTime),
    openInterest: num(t.openInterest),
    openInterestUsd: num(t.openInterestValue),
  };
}

export async function bybitOpenInterestHist(symbol: string, intervalTime: "5min" | "15min" | "30min" | "1h" | "4h" | "1d" = "1h", limit = 25) {
  const r = await get<{ list: Record<string, string>[] }>("/v5/market/open-interest", { symbol, intervalTime, limit }, 60_000);
  return r.list.map((x) => ({ time: num(x.timestamp), openInterest: num(x.openInterest) })).sort((a, b) => a.time - b.time);
}

export async function bybitLongShort(symbol: string, period: "5min" | "15min" | "30min" | "1h" | "4h" | "1d" = "1h", limit = 24) {
  const r = await get<{ list: Record<string, string>[] }>("/v5/market/account-ratio", { symbol, period, limit }, 60_000);
  return r.list
    .map((x) => ({ time: num(x.timestamp), long: num(x.buyRatio), short: num(x.sellRatio), ratio: num(x.buyRatio) / num(x.sellRatio) }))
    .sort((a, b) => a.time - b.time);
}

export async function bybitFundingHistory(symbol: string, limit = 21) {
  const r = await get<{ list: Record<string, string>[] }>("/v5/market/funding/history", { symbol, limit }, 300_000);
  return r.list.map((x) => ({ time: num(x.fundingRateTimestamp), rate: num(x.fundingRate) })).sort((a, b) => a.time - b.time);
}

export async function bybitOrderbook(symbol: string, limit = 200) {
  const r = await get<{ b: string[][]; a: string[][] }>("/v5/market/orderbook", { symbol, limit }, 3_000);
  return {
    bids: r.b.map((b) => [num(b[0]), num(b[1])] as [number, number]),
    asks: r.a.map((a) => [num(a[0]), num(a[1])] as [number, number]),
  };
}
