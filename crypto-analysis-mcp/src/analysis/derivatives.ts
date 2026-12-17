import {
  binanceFundingHistory,
  binanceGlobalLongShort,
  binanceOpenInterest,
  binanceOpenInterestHist,
  binancePremium,
  binanceTakerRatio,
  binanceTopTraderPositions,
} from "../sources/binance.js";
import { bybitFundingHistory, bybitLongShort, bybitOpenInterestHist, bybitTicker } from "../sources/bybit.js";
import { coindcxFuturesPrice } from "../sources/coindcx.js";
import { normalizeSymbol } from "../lib/symbols.js";
import { round, settle } from "../lib/http.js";

const pct = (r: number) => (Number.isFinite(r) ? round(r * 100, 4) : null);

function change(series: { openInterest: number }[]): number | null {
  if (series.length < 2) return null;
  const a = series[0].openInterest, b = series[series.length - 1].openInterest;
  return a ? round(((b - a) / a) * 100, 2) : null;
}

/** Funding, open interest, long/short ratios and taker flow, with a plain-language read. */
export async function derivativesSnapshot(symbol: string) {
  const s = normalizeSymbol(symbol);
  const { data, errors } = await settle({
    coindcx: () => coindcxFuturesPrice(s.coindcx),
    binancePremium: () => binancePremium(s.linear),
    binanceFunding: () => binanceFundingHistory(s.linear, 21),
    binanceOI: () => binanceOpenInterest(s.linear),
    binanceOIHist: () => binanceOpenInterestHist(s.linear, "1h", 25),
    binanceGlobalLS: () => binanceGlobalLongShort(s.linear, "1h", 24),
    binanceTopLS: () => binanceTopTraderPositions(s.linear, "1h", 24),
    binanceTaker: () => binanceTakerRatio(s.linear, "1h", 24),
    bybit: () => bybitTicker(s.linear),
    bybitOIHist: () => bybitOpenInterestHist(s.linear, "1h", 25),
    bybitLS: () => bybitLongShort(s.linear, "1h", 24),
    bybitFunding: () => bybitFundingHistory(s.linear, 21),
  });

  const funding: Record<string, unknown> = {};
  if (data.coindcx) funding.coindcx = { currentPct: pct(data.coindcx.fundingRate), estimatedNextPct: pct(data.coindcx.estimatedFundingRate) };
  if (data.binancePremium) funding.binance = { currentPct: pct(data.binancePremium.fundingRate), nextFundingTime: new Date(data.binancePremium.nextFundingTime).toISOString() };
  if (data.bybit) funding.bybit = { currentPct: pct(data.bybit.fundingRate), nextFundingTime: new Date(data.bybit.nextFundingTime).toISOString() };
  const avg = (rows?: { rate: number }[]) => (rows && rows.length ? pct(rows.reduce((a, r) => a + r.rate, 0) / rows.length) : null);
  funding.avgLast7DaysPct = { binance: avg(data.binanceFunding), bybit: avg(data.bybitFunding) };

  const lastOf = <T,>(a?: T[]) => (a && a.length ? a[a.length - 1] : undefined);
  const oiChange24h = { binance: data.binanceOIHist ? change(data.binanceOIHist) : null, bybit: data.bybitOIHist ? change(data.bybitOIHist) : null };
  const openInterest = {
    binance: data.binanceOI?.openInterest ?? null,
    binanceUsd: lastOf(data.binanceOIHist)?.openInterestUsd ?? null,
    bybit: data.bybit?.openInterest ?? null,
    bybitUsd: data.bybit?.openInterestUsd ?? null,
    changePct24h: oiChange24h,
  };
  const ls = {
    binanceAllAccounts: lastOf(data.binanceGlobalLS) ? round(lastOf(data.binanceGlobalLS)!.ratio, 3) : null,
    binanceTopTraders: lastOf(data.binanceTopLS) ? round(lastOf(data.binanceTopLS)!.ratio, 3) : null,
    bybitAllAccounts: lastOf(data.bybitLS) ? round(lastOf(data.bybitLS)!.ratio, 3) : null,
    binanceTakerBuySell: lastOf(data.binanceTaker) ? round(lastOf(data.binanceTaker)!.ratio, 3) : null,
  };

  // Plain-language read
  const reads: string[] = [];
  const rates = [data.binancePremium?.fundingRate, data.bybit?.fundingRate, data.coindcx?.fundingRate].filter((x): x is number => Number.isFinite(x));
  if (rates.length) {
    const f = rates.reduce((a, b) => a + b, 0) / rates.length;
    if (f > 0.0005) reads.push(`Funding is very high (${pct(f)}% per period): longs are crowded and paying heavily; long-squeeze risk if price stalls.`);
    else if (f > 0.0002) reads.push(`Funding is elevated (${pct(f)}%): bullish positioning, a bit crowded.`);
    else if (f < -0.0002) reads.push(`Funding is negative (${pct(f)}%): shorts are paying; a short squeeze can follow if price holds up.`);
    else reads.push(`Funding is near neutral (${pct(f)}%): no extreme crowding.`);
  }
  const oiCh = oiChange24h.binance ?? oiChange24h.bybit;
  const priceCh = data.bybit?.changePct24h ?? data.coindcx?.changePct24h;
  if (oiCh !== null && oiCh !== undefined && Number.isFinite(priceCh)) {
    const up = (priceCh as number) > 0;
    if (oiCh > 2 && up) reads.push(`Open interest up ${oiCh}% with price up: new longs are entering, the move has participation.`);
    else if (oiCh > 2 && !up) reads.push(`Open interest up ${oiCh}% with price down: new shorts are pressing the move.`);
    else if (oiCh < -2 && up) reads.push(`Open interest down ${oiCh}% with price up: mostly short covering, which tends to fade.`);
    else if (oiCh < -2 && !up) reads.push(`Open interest down ${oiCh}% with price down: longs are closing or being liquidated.`);
    else reads.push(`Open interest roughly flat over 24h (${oiCh}%).`);
  }
  const r = ls.binanceAllAccounts ?? ls.bybitAllAccounts;
  if (r !== null) {
    if (r > 2) reads.push(`Long/short account ratio ${r}: most accounts are long, which often works as a contrarian warning.`);
    else if (r < 0.8) reads.push(`Long/short account ratio ${r}: most accounts are short, squeeze fuel if price rises.`);
  }
  if (ls.binanceTopTraders !== null && r !== null && Math.sign(ls.binanceTopTraders - 1) !== Math.sign(r - 1)) {
    reads.push(`Top traders (${ls.binanceTopTraders}) are positioned against the crowd (${r}).`);
  }
  if (ls.binanceTakerBuySell !== null) reads.push(ls.binanceTakerBuySell > 1.1 ? "Aggressive buyers dominate taker flow in the last hour." : ls.binanceTakerBuySell < 0.9 ? "Aggressive sellers dominate taker flow in the last hour." : "Taker buy and sell flow are balanced.");

  return { symbol: s.linear, funding, openInterest, longShortRatios: ls, read: reads, errors };
}
