import { binanceFundingHistory, binanceOpenInterestHist, binancePremium } from "../sources/binance.js";
import { bybitFundingHistory, bybitOpenInterestHist, bybitTicker } from "../sources/bybit.js";
import { okxFunding, okxFundingHistory, okxLongShort, okxOpenInterest, okxOpenInterestHist } from "../sources/okx.js";
import { binanceGlobalLongShort } from "../sources/binance.js";
import { bybitLongShort } from "../sources/bybit.js";
import { hyperliquidAsset } from "../sources/hyperliquid.js";
import { deribitFutures } from "../sources/deribit.js";
import { coindcxFuturesPrice } from "../sources/coindcx.js";
import { normalizeSymbol } from "../lib/symbols.js";
import { px, round, settle } from "../lib/http.js";

export interface Venue { venue: string; openInterestUsd: number | null; funding8hPct: number | null }

/** Open-interest-weighted funding across venues (8h-equivalent %). */
export function weightedFunding(v: Venue[]): number | null {
  const w = v.filter((x) => x.funding8hPct !== null && x.openInterestUsd);
  const tot = w.reduce((a, x) => a + (x.openInterestUsd as number), 0);
  if (!tot) {
    const f = v.filter((x) => x.funding8hPct !== null);
    return f.length ? round(f.reduce((a, x) => a + (x.funding8hPct as number), 0) / f.length, 4) : null;
  }
  return round(w.reduce((a, x) => a + (x.funding8hPct as number) * (x.openInterestUsd as number), 0) / tot, 4);
}

function changeOver(series: { time: number; v: number }[], hours: number): number | null {
  if (series.length < 2) return null;
  const last = series[series.length - 1];
  const past = [...series].reverse().find((x) => x.time <= last.time - hours * 3_600_000);
  return past && past.v ? round(((last.v - past.v) / past.v) * 100, 2) : null;
}

export async function aggregatedDerivatives(symbol: string) {
  const s = normalizeSymbol(symbol);
  const { data, errors } = await settle({
    binance: () => binancePremium(s.linear),
    binanceOI: () => binanceOpenInterestHist(s.linear, "1h", 73),
    binanceFunding: () => binanceFundingHistory(s.linear, 21),
    bybit: () => bybitTicker(s.linear),
    bybitOI: () => bybitOpenInterestHist(s.linear, "1h", 73),
    bybitFunding: () => bybitFundingHistory(s.linear, 21),
    okxOI: () => okxOpenInterest(s.base),
    okxFunding: () => okxFunding(s.base),
    okxFundingHist: () => okxFundingHistory(s.base, 21),
    okxOIHist: () => okxOpenInterestHist(s.base, "1H"),
    hyperliquid: () => hyperliquidAsset(s.base),
    deribit: async () => {
      if (s.base !== "BTC" && s.base !== "ETH") throw new Error("deribit: no perp for this coin");
      return deribitFutures(s.base);
    },
    coindcx: () => coindcxFuturesPrice(s.coindcx),
    lsBinance: () => binanceGlobalLongShort(s.linear, "1h", 24),
    lsBybit: () => bybitLongShort(s.linear, "1h", 24),
    lsOkx: () => okxLongShort(s.base),
  });
  const lsNow = (a?: { time: number; ratio: number }[]) => (a?.length ? round(a[a.length - 1].ratio, 3) : null);
  const ls24 = (a?: { time: number; ratio: number }[]) => (a && a.length > 24 ? round(a[a.length - 1].ratio - a[a.length - 25].ratio, 3) : a && a.length > 1 ? round(a[a.length - 1].ratio - a[0].ratio, 3) : null);
  const longShort = {
    binance: { now: lsNow(data.lsBinance), change24h: ls24(data.lsBinance) },
    bybit: { now: lsNow(data.lsBybit), change24h: ls24(data.lsBybit) },
    okx: { now: lsNow(data.lsOkx), change24h: ls24(data.lsOkx) },
  };
  const pct = (x: number | undefined | null) => (x === undefined || x === null || !Number.isFinite(x) ? null : round(x * 100, 4));
  const lastOf = <T,>(a?: T[]) => (a && a.length ? a[a.length - 1] : undefined);
  const price = data.bybit?.markPrice ?? data.binance?.markPrice ?? data.hyperliquid?.markPrice ?? NaN;
  const perp = data.deribit?.find((f) => f.perpetual);
  const venues: Venue[] = [
    { venue: "binance", openInterestUsd: lastOf(data.binanceOI)?.openInterestUsd ?? null, funding8hPct: pct(data.binance?.fundingRate) },
    { venue: "bybit", openInterestUsd: data.bybit?.openInterestUsd ?? null, funding8hPct: pct(data.bybit?.fundingRate) },
    { venue: "okx", openInterestUsd: data.okxOI?.openInterestUsd ?? null, funding8hPct: pct(data.okxFunding?.fundingRate) },
    { venue: "hyperliquid", openInterestUsd: data.hyperliquid ? Math.round(data.hyperliquid.openInterestCoin * data.hyperliquid.markPrice) : null, funding8hPct: data.hyperliquid ? pct(data.hyperliquid.fundingHourly * 8) : null },
    { venue: "deribit", openInterestUsd: perp ? Math.round(perp.openInterestUsd) : null, funding8hPct: perp?.funding8h !== undefined && perp?.funding8h !== null ? pct(perp.funding8h) : null },
    { venue: "coindcx", openInterestUsd: null, funding8hPct: pct(data.coindcx?.fundingRate) },
  ].filter((v) => v.openInterestUsd !== null || v.funding8hPct !== null);
  const totalOi = venues.reduce((a, v) => a + (v.openInterestUsd ?? 0), 0);
  const wf = weightedFunding(venues);

  const oiChanges: Record<string, { change4hPct: number | null; change24hPct: number | null; change72hPct: number | null }> = {};
  const addCh = (k: string, ser?: { time: number; v: number }[]) => { if (ser && ser.length > 1) oiChanges[k] = { change4hPct: changeOver(ser, 4), change24hPct: changeOver(ser, 24), change72hPct: changeOver(ser, 72) }; };
  addCh("binance", data.binanceOI?.map((x) => ({ time: x.time, v: x.openInterest })));
  addCh("bybit", data.bybitOI?.map((x) => ({ time: x.time, v: x.openInterest })));
  addCh("okx", data.okxOIHist?.map((x) => ({ time: x.time, v: x.openInterestUsd / (price || 1) })));
  const ch24 = Object.entries(oiChanges).map(([k, v]) => ({ k, v: v.change24hPct, w: venues.find((x) => x.venue === k)?.openInterestUsd ?? 0 })).filter((x) => x.v !== null && x.w);
  const agg24 = ch24.length ? round(ch24.reduce((a, x) => a + (x.v as number) * x.w, 0) / ch24.reduce((a, x) => a + x.w, 0), 2) : null;

  const avg = (r?: { rate: number }[]) => (r && r.length ? round((r.reduce((a, x) => a + x.rate, 0) / r.length) * 100, 4) : null);
  const funding7d = { binance: avg(data.binanceFunding), bybit: avg(data.bybitFunding), okx: avg(data.okxFundingHist) };
  const f7 = Object.values(funding7d).filter((x): x is number => x !== null);
  const avg7 = f7.length ? round(f7.reduce((a, b) => a + b, 0) / f7.length, 4) : null;

  const fundings = venues.map((v) => v.funding8hPct).filter((x): x is number => x !== null);
  const dispersion = fundings.length > 1 ? round(Math.max(...fundings) - Math.min(...fundings), 4) : null;

  const read: string[] = [];
  if (wf !== null) read.push(`OI-weighted funding across ${venues.filter((v) => v.funding8hPct !== null).length} venues: ${wf}% per 8h (${round(wf * 3 * 365, 1)}% a year). ${wf > 0.03 ? "Longs are paying heavily: crowded long, squeeze-down risk." : wf > 0.012 ? "Above the 0.01% baseline: longs a bit crowded." : wf < -0.005 ? "Negative: shorts are paying, squeeze-up fuel." : "Near the 0.01% baseline: balanced."}`);
  if (avg7 !== null && wf !== null) read.push(`7-day average funding ${avg7}%: current funding is ${wf > avg7 + 0.005 ? "rising, leverage building on the long side" : wf < avg7 - 0.005 ? "falling, longs cooling off" : "in line with the week"}.`);
  if (agg24 !== null) read.push(`Aggregated open interest ${agg24 > 0 ? "up" : "down"} ${Math.abs(agg24)}% in 24h across Binance/Bybit/OKX (total tracked ${round(totalOi / 1e9, 2)}B USD).`);
  if (dispersion !== null && dispersion > 0.02) read.push(`Funding differs by ${dispersion} pts between venues: positioning is uneven, watch the outlier venue.`);
  const lsVals = Object.values(longShort).map((x) => x.now).filter((x): x is number => x !== null);
  if (lsVals.length) {
    const avgLs = round(lsVals.reduce((a, b) => a + b, 0) / lsVals.length, 2);
    read.push(`Long/short account ratio across ${lsVals.length} exchanges about ${avgLs}: ${avgLs > 2 ? "retail is heavily long, a contrarian warning" : avgLs < 0.9 ? "retail is leaning short, squeeze fuel" : "no extreme"}.`);
  }
  const hl = venues.find((v) => v.venue === "hyperliquid");
  if (hl?.funding8hPct !== null && hl?.funding8hPct !== undefined && wf !== null && Math.abs(hl.funding8hPct - wf) > 0.01) read.push(`Hyperliquid (on-chain traders) funding ${hl.funding8hPct}% vs average ${wf}%: on-chain traders are ${hl.funding8hPct > wf ? "more bullish" : "more bearish"} than the CEX crowd.`);

  return {
    symbol: s.linear,
    price: px(price),
    venues,
    totalOpenInterestUsd: Math.round(totalOi),
    oiWeightedFunding8hPct: wf,
    fundingAnnualizedPct: wf !== null ? round(wf * 3 * 365, 2) : null,
    fundingAvg7dPct: { ...funding7d, average: avg7 },
    fundingSpreadPts: dispersion,
    openInterestChange: oiChanges,
    openInterestChange24hAggregatedPct: agg24,
    longShortAccountRatio: longShort,
    read,
    errors,
    note: "Funding is shown as an 8-hour equivalent (Hyperliquid pays hourly, multiplied by 8). CoinDCX shows funding only; its open interest is not public.",
  };
}
