import { num, px, request, round, settle } from "../lib/http.js";
import { normalizeSymbol } from "../lib/symbols.js";
import { binanceTicker } from "../sources/binance.js";
import { bybitTicker } from "../sources/bybit.js";
import { coindcxFuturesPrice } from "../sources/coindcx.js";
import { yahooDaily } from "../sources/macro.js";

/** CoinDCX spot tickers (public), e.g. BTCINR and USDTINR. */
export async function coindcxSpotTickers(): Promise<Record<string, { last: number; bid: number; ask: number; volume: number; time: number }>> {
  const rows = await request<Record<string, unknown>[]>("https://api.coindcx.com/exchange/ticker", { source: "coindcx", ttlMs: 5_000 });
  const out: Record<string, { last: number; bid: number; ask: number; volume: number; time: number }> = {};
  for (const r of rows ?? []) {
    const m = String(r.market ?? "");
    if (m) out[m] = { last: num(r.last_price), bid: num(r.bid), ask: num(r.ask), volume: num(r.volume), time: num(r.timestamp) };
  }
  return out;
}

export interface PremiumInputs {
  coinInr: number | null;
  usdtInr: number | null;
  usdInr: number | null;
  globalUsdt: number | null;
  coindcxFuturesUsdt: number | null;
}

const pct = (a: number | null, b: number | null) => (a && b ? round((a / b - 1) * 100, 3) : null);

/** Pure math: how far CoinDCX's INR prices sit from global prices. */
export function computeInrPremium(i: PremiumInputs) {
  const fairAtUsdInr = i.globalUsdt && i.usdInr ? i.globalUsdt * i.usdInr : null;
  const fairAtDcxUsdt = i.globalUsdt && i.usdtInr ? i.globalUsdt * i.usdtInr : null;
  const coinPremiumPct = pct(i.coinInr, fairAtUsdInr);
  const usdtPremiumPct = pct(i.usdtInr, i.usdInr);
  const coinVsUsdtRoutePct = pct(i.coinInr, fairAtDcxUsdt);
  const futuresGapPct = pct(i.coindcxFuturesUsdt, i.globalUsdt);
  const read: string[] = [];
  if (coinPremiumPct !== null) read.push(`CoinDCX INR price is ${Math.abs(coinPremiumPct)}% ${coinPremiumPct >= 0 ? "above" : "below"} the global price converted at the market USD/INR rate.`);
  if (usdtPremiumPct !== null) read.push(`USDT costs ${Math.abs(usdtPremiumPct)}% ${usdtPremiumPct >= 0 ? "more" : "less"} on CoinDCX than the market dollar rate; most of the INR premium usually comes from this.`);
  if (coinVsUsdtRoutePct !== null) read.push(`Against CoinDCX's own USDT rate the coin is ${coinVsUsdtRoutePct >= 0 ? "+" : ""}${coinVsUsdtRoutePct}% (the part not explained by USDT).`);
  if (futuresGapPct !== null) read.push(`CoinDCX USDT futures last price is ${futuresGapPct >= 0 ? "+" : ""}${futuresGapPct}% vs the global perp${Math.abs(futuresGapPct) > 0.15 ? ": a noticeable gap, check before entering" : ": in line"}.`);
  read.push("INR-margined futures are priced in USDT; INR margin and PnL convert at CoinDCX's own USDT/INR rate, so a falling USDT premium shrinks INR value even when BTC is flat.");
  return {
    coindcxInrPrice: i.coinInr === null ? null : px(i.coinInr),
    globalPriceUsdt: i.globalUsdt === null ? null : px(i.globalUsdt),
    usdInrMarket: i.usdInr === null ? null : round(i.usdInr, 4),
    usdtInrCoindcx: i.usdtInr === null ? null : round(i.usdtInr, 4),
    fairInrAtMarketRate: fairAtUsdInr === null ? null : px(fairAtUsdInr),
    inrPremiumPct: coinPremiumPct,
    usdtPremiumPct,
    premiumBeyondUsdtPct: coinVsUsdtRoutePct,
    coindcxFuturesUsdt: i.coindcxFuturesUsdt === null ? null : px(i.coindcxFuturesUsdt),
    coindcxFuturesVsGlobalPct: futuresGapPct,
    read,
  };
}

export async function inrPremium(symbol: string) {
  const s = normalizeSymbol(symbol);
  const { data, errors } = await settle({
    tickers: () => coindcxSpotTickers(),
    usdInr: async () => {
      const d = await yahooDaily("INR=X", "5d");
      return d[d.length - 1].close;
    },
    binance: async () => (await binanceTicker(s.linear)).last,
    bybit: async () => (await bybitTicker(s.linear)).last,
    dcxFut: async () => (await coindcxFuturesPrice(s.coindcx)).last,
  });
  const t = data.tickers ?? {};
  const coin = t[`${s.base}INR`];
  const usdt = t.USDTINR;
  if (!coin) errors.push(`coindcx: no ${s.base}INR spot market`);
  const ok = (x: number | undefined | null) => (x !== undefined && x !== null && Number.isFinite(x) && x > 0 ? x : null);
  const globalUsdt = ok(data.binance) ?? ok(data.bybit);
  return {
    symbol: s.base,
    checkedAt: new Date().toISOString(),
    ...computeInrPremium({ coinInr: ok(coin?.last), usdtInr: ok(usdt?.last), usdInr: ok(data.usdInr), globalUsdt, coindcxFuturesUsdt: ok(data.dcxFut) }),
    globalPriceFrom: ok(data.binance) ? "Binance perp" : ok(data.bybit) ? "Bybit perp" : null,
    usdInrFrom: "Yahoo Finance INR=X (can lag a few minutes; markets closed at weekends)",
    errors,
  };
}
