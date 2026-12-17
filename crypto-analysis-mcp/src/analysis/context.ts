import { binanceFundingHistory, binanceOpenInterestHist, binanceSpotCandles, binanceOrderbook } from "../sources/binance.js";
import { bybitOrderbook } from "../sources/bybit.js";
import { coindcxFuturesOrderbook } from "../sources/coindcx.js";
import { okxOrderbook } from "../sources/okx.js";
import { coinbaseOrderbook, krakenOrderbook } from "../sources/coinbase.js";
import { globalMarket } from "../sources/sentiment.js";
import { MACRO_ASSETS, returnCorrelation, yahooDaily } from "../sources/macro.js";
import { getCandles } from "../sources/market.js";
import { analyzeCandles } from "./technical.js";
import { estimateLiquidationZones } from "../sources/liquidations.js";
import { normalizeSymbol } from "../lib/symbols.js";
import { px, round, settle } from "../lib/http.js";
import type { Candle } from "../lib/types.js";

/** How extreme current funding is versus its own history (percentile and z-score). */
export function fundingExtremes(history: { time: number; rate: number }[]) {
  if (history.length < 10) throw new Error("not enough funding history");
  const rates = history.map((h) => h.rate);
  const cur = history[history.length - 1].rate;
  const mean = rates.reduce((a, b) => a + b, 0) / rates.length;
  const sd = Math.sqrt(rates.reduce((a, b) => a + (b - mean) ** 2, 0) / rates.length) || 1e-12;
  const pctile = (rates.filter((r) => r <= cur).length / rates.length) * 100;
  const z = (cur - mean) / sd;
  return {
    currentPct: round(cur * 100, 4),
    averagePct: round(mean * 100, 4),
    maxPct: round(Math.max(...rates) * 100, 4),
    minPct: round(Math.min(...rates) * 100, 4),
    percentile: round(pctile, 0),
    zScore: round(z, 2),
    periods: rates.length,
    read: z >= 2 ? "funding at an extreme high for this period: crowded longs, squeeze-down risk" : z <= -2 ? "funding at an extreme low: crowded shorts, squeeze-up risk" : "funding within its normal range",
  };
}

/** Classifies open interest vs price over several windows. */
export function oiPriceDivergence(oi: { time: number; openInterest: number }[], candles: Candle[], windowsHours = [4, 24, 72]) {
  const priceAt = (t: number) => {
    let best = candles[0];
    for (const c of candles) if (c.time <= t) best = c;
    return best.close;
  };
  const lastOi = oi[oi.length - 1];
  return windowsHours.map((h) => {
    const past = [...oi].reverse().find((x) => x.time <= lastOi.time - h * 3_600_000);
    if (!past) return { windowHours: h, read: "not enough data" };
    const oiCh = ((lastOi.openInterest - past.openInterest) / past.openInterest) * 100;
    const pCh = ((priceAt(lastOi.time) - priceAt(past.time)) / priceAt(past.time)) * 100;
    const read =
      Math.abs(oiCh) < 1 ? "OI flat: positioning unchanged"
      : oiCh > 0 && pCh > 0 ? "price up + OI up: new longs, trend backed by fresh money"
      : oiCh > 0 && pCh <= 0 ? "price down + OI up: new shorts pressing (or longs averaging down); squeeze fuel builds"
      : oiCh < 0 && pCh > 0 ? "price up + OI down: short covering, often weaker follow-through"
      : "price down + OI down: long liquidation / capitulation, selling may exhaust";
    return { windowHours: h, oiChangePct: round(oiCh, 2), priceChangePct: round(pCh, 2), read };
  });
}

/** Wider market context: BTC dominance, ETH/BTC, correlation with stocks, gold, dollar. */
export async function marketContext(symbol: string) {
  const s = normalizeSymbol(symbol);
  const vsCrypto = s.base === "BTC" ? "ETH" : "BTC";
  const { data, errors } = await settle({
    global: () => globalMarket(),
    ethbtc: () => binanceSpotCandles("ETHBTC", "1d", 300),
    coin: () => getCandles(s.base, "1d", 200).then((r) => r.candles),
    other: () => getCandles(vsCrypto, "1d", 200).then((r) => r.candles),
    ...Object.fromEntries(Object.entries(MACRO_ASSETS).map(([k, t]) => [k, () => yahooDaily(t, "6mo")])),
  } as Record<string, () => Promise<unknown>>);
  const coin = data.coin as Candle[] | undefined;
  const correlations: Record<string, unknown> = {};
  if (coin) {
    const series = coin.map((c) => ({ time: c.time, close: c.close }));
    const other = data.other as Candle[] | undefined;
    if (other) correlations[vsCrypto] = { last30d: returnCorrelation(series, other, 30).correlation, last90d: returnCorrelation(series, other, 90).correlation };
    for (const k of Object.keys(MACRO_ASSETS)) {
      const d = data[k] as { time: number; close: number }[] | undefined;
      if (d) correlations[k] = { last30d: returnCorrelation(series, d, 30).correlation, last90d: returnCorrelation(series, d, 90).correlation };
    }
  }
  const ethbtc = data.ethbtc as Candle[] | undefined;
  let ethBtc: Record<string, unknown> | null = null;
  if (ethbtc && ethbtc.length > 60) {
    const a = analyzeCandles(ethbtc, "1d");
    const ch = (n: number) => round(((ethbtc[ethbtc.length - 1].close - ethbtc[ethbtc.length - 1 - n].close) / ethbtc[ethbtc.length - 1 - n].close) * 100, 2);
    ethBtc = { ratio: ethbtc[ethbtc.length - 1].close, change7dPct: ch(7), change30dPct: ch(30), trend: a.trend, score: a.score, read: a.trend === "bullish" ? "ETH outperforming BTC: risk appetite rising, altcoins usually benefit" : a.trend === "bearish" ? "BTC outperforming ETH: money hiding in BTC, alts usually weaker" : "ETH/BTC sideways" };
  }
  const macroLevels: Record<string, unknown> = {};
  for (const k of Object.keys(MACRO_ASSETS)) {
    const d = data[k] as { time: number; close: number }[] | undefined;
    if (d && d.length > 6) macroLevels[k] = { last: round(d[d.length - 1].close, 3), change5dPct: round(((d[d.length - 1].close - d[d.length - 6].close) / d[d.length - 6].close) * 100, 2) };
  }
  const reads: string[] = [];
  const g = data.global as Awaited<ReturnType<typeof globalMarket>> | undefined;
  if (g) reads.push(`BTC dominance ${round(g.btcDominancePct, 1)}%: ${g.btcDominancePct > 55 ? "BTC-led market, alts lag" : g.btcDominancePct < 45 ? "altcoin-friendly market" : "balanced"}.`);
  const spx = correlations.SP500 as { last30d: number | null } | undefined;
  if (spx?.last30d !== null && spx?.last30d !== undefined) reads.push(`30-day correlation with the S&P 500 is ${spx.last30d}: ${Math.abs(spx.last30d) > 0.5 ? "US stocks are moving crypto, watch Wall Street and US data" : "crypto is moving mostly on its own"}.`);
  const dxy = macroLevels.DXY as { change5dPct: number } | undefined;
  if (dxy) reads.push(`Dollar index ${dxy.change5dPct > 0 ? "up" : "down"} ${Math.abs(dxy.change5dPct)}% in 5 days (${dxy.change5dPct > 0.5 ? "a strong dollar usually weighs on crypto" : dxy.change5dPct < -0.5 ? "a weaker dollar usually helps crypto" : "little pressure either way"}).`);
  return {
    symbol: s.linear,
    globalMarket: g ?? null,
    ethBtc,
    correlations,
    macroAssets: macroLevels,
    read: reads,
    errors,
    note: "Stock, gold, dollar and yield data comes from Yahoo Finance's public chart endpoint (unofficial).",
  };
}

/** Funding extremes plus OI-vs-price divergence for one symbol. */
export async function positioningExtremes(symbol: string) {
  const s = normalizeSymbol(symbol);
  const { data, errors } = await settle({
    funding: () => binanceFundingHistory(s.linear, 270),
    oi1h: () => binanceOpenInterestHist(s.linear, "1h", 96),
    candles: (): Promise<Candle[]> => getCandles(s.base, "1h", 120, "binance").then((r) => r.candles),
  });
  return {
    symbol: s.linear,
    funding90d: data.funding ? fundingExtremes(data.funding.sort((a, b) => a.time - b.time)) : null,
    oiVsPrice: data.oi1h && data.candles ? oiPriceDivergence(data.oi1h.sort((a, b) => a.time - b.time), data.candles, [4, 24, 72]) : null,
    errors,
  };
}

/** Combined order-book liquidity from Binance, Bybit and CoinDCX, bucketed by price. */
export async function liquidityMap(symbol: string, rangePct = 3, bucketPct = 0.1) {
  const s = normalizeSymbol(symbol);
  const { data, errors } = await settle({
    binance: () => binanceOrderbook(s.linear, 1000),
    bybit: () => bybitOrderbook(s.linear, 200),
    coindcx: () => coindcxFuturesOrderbook(s.coindcx, 50),
    okx: () => okxOrderbook(s.base, 400),
    coinbase: () => coinbaseOrderbook(s.base),
    kraken: () => krakenOrderbook(s.base, 500),
    candles: (): Promise<Candle[]> => getCandles(s.base, "4h", 60).then((r) => r.candles),
  });
  const books = (["binance", "bybit", "okx", "coinbase", "kraken", "coindcx"] as const).filter((k) => data[k]).map((k) => ({ ex: k, book: data[k]! }));
  if (!books.length) throw new Error(`No order book data. ${errors.join(" | ")}`);
  const mids = books.map((b) => (b.book.bids[0][0] + b.book.asks[0][0]) / 2);
  const mid = mids.reduce((a, b) => a + b, 0) / mids.length;
  const step = mid * (bucketPct / 100);
  const buckets = new Map<number, { bid: number; ask: number; exchanges: Set<string> }>();
  for (const { ex, book } of books) {
    for (const [side, rows] of [["bid", book.bids], ["ask", book.asks]] as const) {
      for (const [p, q] of rows) {
        if (Math.abs(p - mid) / mid > rangePct / 100) continue;
        const k = Math.round(p / step) * step;
        const b = buckets.get(k) ?? { bid: 0, ask: 0, exchanges: new Set<string>() };
        b[side] += p * q;
        b.exchanges.add(ex);
        buckets.set(k, b);
      }
    }
  }
  const all = [...buckets.entries()].map(([price, b]) => ({ price: px(price), bidUsd: Math.round(b.bid), askUsd: Math.round(b.ask), exchanges: [...b.exchanges], distancePct: round(((price - mid) / mid) * 100, 2) }));
  const bidTotal = all.reduce((a, b) => a + b.bidUsd, 0), askTotal = all.reduce((a, b) => a + b.askUsd, 0);
  const candles = data.candles;
  const zones = candles && candles.length > 30
    ? estimateLiquidationZones({ recentHigh: Math.max(...candles.slice(-30).map((c) => c.high)), recentLow: Math.min(...candles.slice(-30).map((c) => c.low)), price: mid })
    : null;
  return {
    symbol: s.linear,
    mid: px(mid),
    exchanges: books.map((b) => b.ex),
    withinPct: rangePct,
    bidLiquidityUsd: bidTotal,
    askLiquidityUsd: askTotal,
    imbalance: bidTotal + askTotal ? round((bidTotal - askTotal) / (bidTotal + askTotal), 3) : 0,
    strongestBidZones: all.filter((x) => x.bidUsd > 0).sort((a, b) => b.bidUsd - a.bidUsd).slice(0, 6).map(({ askUsd, ...x }) => x),
    strongestAskZones: all.filter((x) => x.askUsd > 0).sort((a, b) => b.askUsd - a.askUsd).slice(0, 6).map(({ bidUsd, ...x }) => x),
    estimatedLiquidationZones: zones,
    errors,
    note: "Resting orders can be pulled at any time. Perps: Binance (1000 levels), Bybit (200), OKX (400), CoinDCX (50); spot USD: Coinbase (full book) and Kraken (500). Mid price is the average of all books.",
  };
}
