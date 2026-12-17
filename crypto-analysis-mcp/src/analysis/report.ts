import { analyzeCandles, confluence, scenarios, type TimeframeAnalysis } from "./technical.js";
import { derivativesSnapshot } from "./derivatives.js";
import { analyzeOrderbook } from "./orderbook.js";
import { getCandles, getPrices, type CandleSource } from "../sources/market.js";
import { binanceOrderbook } from "../sources/binance.js";
import { coindcxFuturesOrderbook } from "../sources/coindcx.js";
import { bybitOrderbook } from "../sources/bybit.js";
import { fearGreed, globalMarket } from "../sources/sentiment.js";
import { getNews } from "../sources/news.js";
import { estimateLiquidationZones, liquidationStatus, summarizeLiquidations } from "../sources/liquidations.js";
import { normalizeSymbol } from "../lib/symbols.js";
import { px, round, settle } from "../lib/http.js";
import { atr, lastValue } from "./indicators.js";
import type { Timeframe } from "../lib/types.js";
import { positioningExtremes } from "./context.js";
import { similarSetups } from "./backtest.js";
import { economicCalendar } from "../sources/macro.js";
import { exchangeAnnouncements } from "../sources/announcements.js";
import { whaleSummary } from "../sources/whales.js";
import { socialTrends } from "../sources/social.js";
import { aggregatedDerivatives } from "./aggregate.js";
import { orderFlow } from "./flow.js";
import { optionsSnapshot } from "./options.js";
import { liquidationHeatmap } from "./heatmap.js";
import { stablecoinSummary } from "./onchain.js";
import { stablecoins } from "../sources/onchain.js";
import { marketContext } from "./context.js";
import { computeSignal, signalInputs } from "./signal.js";
import { hourlyStats } from "./sessions.js";
import { onchainFlows } from "./onchainFlows.js";
import { macroLiquidity } from "./macroLiquidity.js";
import { researchFeed } from "../sources/research.js";

export async function multiTimeframe(symbol: string, timeframes: Timeframe[], source: CandleSource = "auto", limit = 300) {
  const results = await Promise.allSettled(
    timeframes.map(async (tf) => {
      const { candles, source: used } = await getCandles(symbol, tf, limit, source);
      return { analysis: analyzeCandles(candles, tf), source: used, candles };
    }),
  );
  const analyses: (TimeframeAnalysis & { dataSource: string })[] = [];
  const candlesByTf: Partial<Record<Timeframe, import("../lib/types.js").Candle[]>> = {};
  const errors: string[] = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled") {
      analyses.push({ ...r.value.analysis, dataSource: r.value.source });
      candlesByTf[timeframes[i]] = r.value.candles;
    } else errors.push(`${timeframes[i]}: ${(r.reason as Error).message}`);
  });
  if (!analyses.length) throw new Error(`Could not analyze ${symbol}: ${errors.join(" | ")}`);
  return { analyses, confluence: confluence(analyses), candlesByTf, errors };
}

/** Merges levels from the slower timeframes, which matter most for swing trades. */
function keyLevels(analyses: TimeframeAnalysis[]) {
  const pick = analyses.filter((a) => ["4h", "1d", "1w", "1h"].includes(a.timeframe));
  const src = pick.length ? pick : analyses;
  const supports = src.flatMap((a) => a.levels.supports.map((l) => ({ ...l, timeframe: a.timeframe })));
  const resistances = src.flatMap((a) => a.levels.resistances.map((l) => ({ ...l, timeframe: a.timeframe })));
  const dedupe = <T extends { price: number; strength: number }>(arr: T[], desc: boolean) => {
    const sorted = [...arr].sort((a, b) => (desc ? b.price - a.price : a.price - b.price));
    const out: T[] = [];
    for (const l of sorted) {
      const near = out.find((o) => Math.abs(o.price - l.price) / l.price < 0.003);
      if (near) { if (l.strength > near.strength) Object.assign(near, l); }
      else out.push({ ...l });
    }
    return out.slice(0, 5);
  };
  return { supports: dedupe(supports, true), resistances: dedupe(resistances, false) };
}

export async function marketReport(symbol: string, timeframes: Timeframe[], source: CandleSource = "auto") {
  const s = normalizeSymbol(symbol);
  const { data, errors } = await settle({
    technical: () => multiTimeframe(symbol, timeframes, source, 1000),
    prices: () => getPrices(symbol),
    derivatives: () => derivativesSnapshot(symbol),
    fearGreed: () => fearGreed(8),
    global: () => globalMarket(),
    news: () => getNews({ coin: s.base, kind: "all", hours: 24, limit: 12 }),
    positioning: () => positioningExtremes(symbol),
    calendar: () => economicCalendar({ country: "USD", minImpact: "Medium" }),
    breaking: () => getNews({ hours: 6, minImpact: "high", limit: 10 }),
    announcements: () => exchangeAnnouncements({ hours: 48 }),
    social: () => socialTrends(s.base),
    aggregated: () => aggregatedDerivatives(symbol),
    flow: () => orderFlow(symbol, "1h", 168),
    options: () => (s.base === "BTC" || s.base === "ETH" ? optionsSnapshot(symbol) : Promise.resolve(null)),
    stables: async () => stablecoinSummary(await stablecoins()),
    heatmap: () => liquidationHeatmap(symbol),
    context: () => marketContext(symbol),
    onchain: async () => (s.base === "BTC" || s.base === "ETH" ? onchainFlows(symbol) : null),
    liquidity: () => macroLiquidity(symbol),
    research: () => researchFeed(2),
    orderbook: async () => {
      try { return { exchange: "binance", ...analyzeOrderbook(await binanceOrderbook(s.linear, 500)) }; }
      catch {
        try { return { exchange: "bybit", ...analyzeOrderbook(await bybitOrderbook(s.linear, 200)) }; }
        catch { return { exchange: "coindcx", ...analyzeOrderbook(await coindcxFuturesOrderbook(s.coindcx, 50)) }; }
      }
    },
  });
  const tech = data.technical;
  const price = tech?.analyses[0]?.close ?? NaN;
  const levels = tech ? keyLevels(tech.analyses) : null;
  const slow = tech?.candlesByTf["4h"] ?? tech?.candlesByTf["1h"] ?? Object.values(tech?.candlesByTf ?? {})[0];
  const atrV = slow ? lastValue(atr(slow, 14)) ?? 0 : 0;

  let liq: Record<string, unknown> | null = null;
  if (slow && slow.length > 30) {
    const recent = slow.slice(-30);
    liq = {
      collector: liquidationStatus(),
      recorded: summarizeLiquidations(s.linear),
      estimatedZones: estimateLiquidationZones({ recentHigh: Math.max(...recent.map((c) => c.high)), recentLow: Math.min(...recent.map((c) => c.low)), price }),
    };
  }

  const setupTf: Timeframe | undefined = tech?.candlesByTf["1h"] ? "1h" : (Object.keys(tech?.candlesByTf ?? {})[0] as Timeframe | undefined);
  let setupStats: ReturnType<typeof similarSetups> | null = null;
  try {
    if (setupTf && tech?.candlesByTf[setupTf]) setupStats = similarSetups(tech.candlesByTf[setupTf]!, [6, 12, 24]);
  } catch {
    setupStats = null;
  }
  const summary: string[] = [];
  if (tech) {
    const c = tech.confluence;
    summary.push(`Technical bias: ${c.bias} (score ${c.score}, bullish lean ${c.bullishLeanPct}%). Bullish: ${c.timeframesBullish.join(", ") || "none"}; bearish: ${c.timeframesBearish.join(", ") || "none"}; sideways: ${c.timeframesSideways.join(", ") || "none"}.`);
    for (const a of tech.analyses) if (a.divergences.length) summary.push(`${a.timeframe}: ${a.divergences.join("; ")}.`);
  }
  if (levels) {
    if (levels.supports[0]) summary.push(`Nearest support ${levels.supports[0].price} (${levels.supports[0].timeframe}, ${levels.supports[0].distancePct}%).`);
    if (levels.resistances[0]) summary.push(`Nearest resistance ${levels.resistances[0].price} (${levels.resistances[0].timeframe}, +${levels.resistances[0].distancePct}%).`);
  }
  if (data.derivatives) summary.push(...data.derivatives.read);
  if (data.fearGreed?.[0]) summary.push(`Fear & Greed: ${data.fearGreed[0].value} (${data.fearGreed[0].label})${data.fearGreed[0].value >= 75 ? ", greed is extreme: late-buyer risk" : data.fearGreed[0].value <= 25 ? ", fear is extreme: often near local bottoms" : ""}.`);
  if (data.orderbook) summary.push(`Order book (${data.orderbook.exchange}): ${data.orderbook.read}.`);
  if (data.news) summary.push(`News tone (keyword-based, last 24h): ${data.news.toneCount.positive} positive, ${data.news.toneCount.negative} negative, ${data.news.toneCount.neutral} neutral.`);
  if (tech) {
    const main = tech.analyses.find((a) => a.timeframe === "4h") ?? tech.analyses[tech.analyses.length - 1];
    summary.push(`${main.timeframe} structure: ${main.structure.structure}; volatility ${main.volatility.regime}; price ${main.volumeProfile.priceVsValueArea}, POC ${main.volumeProfile.poc}.`);
  }
  if (setupStats?.forward) {
    const f = Object.entries(setupStats.forward).find(([, v]) => v);
    if (f && f[1]) summary.push(`Similar ${setupTf} setups in the past (${setupStats.matches} cases): price was higher ${f[0].replace("next", "after ").replace("Bars", " bars")} ${f[1].upPct}% of the time, median move ${f[1].medianReturnPct}% (${setupStats.reliability}).`);
  }
  if (data.positioning?.funding90d) summary.push(`Funding vs last 90 days: ${data.positioning.funding90d.read} (percentile ${data.positioning.funding90d.percentile}).`);
  const oi24 = data.positioning?.oiVsPrice?.find((x) => x.windowHours === 24);
  if (oi24 && "oiChangePct" in oi24) summary.push(`OI vs price (24h): ${oi24.read}.`);
  const soon = (data.calendar ?? []).filter((e) => e.hoursFromNow !== null && e.hoursFromNow >= 0 && e.hoursFromNow <= 48);
  if (soon.length) summary.push(`US data within 48h: ${soon.map((e) => `${e.title} (${e.impact}, ${e.timeIST} IST)`).join(", ")}. Expect volatility around it.`);
  const brk = data.breaking?.headlines ?? [];
  if (brk.length) summary.push(`Breaking (last 6h, high impact): ${brk.slice(0, 3).map((x) => `"${x.title}" (${x.source})`).join("; ")}.`);
  const keyAnn = (data.announcements?.announcements ?? []).filter((a) => a.category !== "other" && (new RegExp(`\\b${s.base}\\b`, "i").test(a.title) || a.category === "delisting"));
  if (keyAnn.length) summary.push(`Exchange notices (48h): ${keyAnn.slice(0, 3).map((a) => `${a.exchange} ${a.category}: ${a.title}`).join("; ")}.`);
  const wh = whaleSummary(1, 5);
  if (wh.count) summary.push(`${wh.count} large BTC transfers in the last hour (${wh.totalBtc} BTC in total, biggest ${wh.largest[0].btc} BTC).`);
  if (data.social?.coinIsTrending) summary.push(`${s.base} is trending on CoinGecko searches (rank ${data.social.trendingRank}).`);
  if (data.social?.community?.bullishVotesPct !== null && data.social?.community?.bullishVotesPct !== undefined) summary.push(`CoinGecko community: ${data.social.community.bullishVotesPct}% bullish votes today (${data.social.crowdMood}).`);
  if (data.aggregated) summary.push(...data.aggregated.read.slice(0, 3));
  if (data.flow) summary.push(...data.flow.read);
  if (data.options) summary.push(...data.options.read.slice(0, 7));
  if (data.onchain) summary.push(...data.onchain.read.map((x) => `On-chain: ${x}`));
  if (data.liquidity) summary.push(...data.liquidity.read.slice(0, 3));
  if (data.heatmap) summary.push(...data.heatmap.read.map((x) => `Liquidation map: ${x}`));
  if (data.stables) summary.push(`Stablecoin supply ${data.stables.change7dPct}% in 7 days: ${data.stables.read}.`);
  if (data.context) summary.push(...data.context.read.slice(1));
  if (data.prices?.crossExchangeSpreadPct !== null && data.prices?.crossExchangeSpreadPct !== undefined && data.prices.crossExchangeSpreadPct > 0.3)
    summary.push(`Prices differ by ${data.prices.crossExchangeSpreadPct}% across exchanges: check CoinDCX's premium before entering.`);

  const signal = computeSignal(signalInputs({
    tech: data.technical,
    setup: setupTf === "1h" ? setupStats : null,
    agg: data.aggregated,
    deriv: data.derivatives,
    flow: data.flow,
    options: data.options ?? null,
    fg: data.fearGreed,
    ctx: data.context,
    stables: data.stables ?? null,
    heat: data.heatmap,
    onchain: data.onchain ?? null,
    liquidity: data.liquidity ?? null,
  }));
  summary.unshift(`Signal score ${signal.compositeScore} (${signal.bias}), estimated chance of higher price in ~24h: ${signal.probabilityUp24hPct}% (confidence ${signal.confidence}, ${signal.factorAgreementPct}% of factors agree).`);
  const hourly = tech?.candlesByTf["1h"];
  let timing: Record<string, unknown> | null = null;
  if (hourly && hourly.length > 200) {
    const hs = hourlyStats(hourly);
    const u = new Date().getUTCHours();
    timing = { nextFourHoursIST: [1, 2, 3, 4].map((k) => hs.byHour[(u + k + 5) % 24]), sessions: hs.sessions };
  }

  return {
    symbol: s,
    generatedAt: new Date().toISOString(),
    price: px(price),
    summary,
    scenarios: levels ? scenarios(price, levels.supports, levels.resistances, atrV) : [],
    keyLevels: levels,
    confluence: tech?.confluence ?? null,
    timeframes: tech?.analyses ?? [],
    prices: data.prices ?? null,
    derivatives: data.derivatives ?? null,
    orderbook: data.orderbook ?? null,
    liquidations: liq,
    positioningExtremes: data.positioning ?? null,
    whatsNew: {
      breakingNews: brk.map((x) => ({ title: x.title, source: x.source, tone: x.tone, publishedAt: new Date(x.publishedAt).toISOString(), link: x.link })),
      exchangeAnnouncements: (data.announcements?.announcements ?? []).filter((a) => a.category !== "other").slice(0, 10),
      whales: wh,
      social: data.social ? { trending: data.social.trendingOnCoinGecko.slice(0, 7).map((t) => t.symbol), coinIsTrending: data.social.coinIsTrending, crowdMood: data.social.crowdMood, bullishVotesPct: data.social.community?.bullishVotesPct ?? null } : null,
    },
    signal,
    aggregatedDerivatives: data.aggregated ? { venues: data.aggregated.venues, oiWeightedFunding8hPct: data.aggregated.oiWeightedFunding8hPct, openInterestChange24hAggregatedPct: data.aggregated.openInterestChange24hAggregatedPct, totalOpenInterestUsd: data.aggregated.totalOpenInterestUsd } : null,
    orderFlow: data.flow ? { perp: data.flow.perp, spot: data.flow.spot, coinbasePremium: data.flow.coinbasePremium } : null,
    options: data.options ? { gammaExposure: data.options.gammaExposure ? { totalGexUsdPer1Pct: data.options.gammaExposure.totalGexUsdPer1Pct, gammaFlipLevel: data.options.gammaExposure.gammaFlipLevel, regime: data.options.gammaExposure.regime } : null, optionsFlow: data.options.optionsFlow ? { window: data.options.optionsFlow.window, netCallPremiumBoughtUsd: data.options.optionsFlow.netCallPremiumBoughtUsd, netPutPremiumBoughtUsd: data.options.optionsFlow.netPutPremiumBoughtUsd, blockTrades: data.options.optionsFlow.blockTrades } : null, dvol: data.options.dvol, putCallRatio: data.options.putCallRatio, termStructure: data.options.termStructure, majorExpiries: data.options.majorExpiries.map((e) => ({ expiry: e.expiry, openInterestUsd: e.openInterestUsd, maxPain: e.maxPain, biggestCallStrikes: e.biggestCallStrikes, biggestPutStrikes: e.biggestPutStrikes })), futuresBasis: data.options.futuresBasis.slice(0, 3) } : null,
    liquidationHeatmap: data.heatmap ? { withinPct: data.heatmap.withinPct, nearestMajor: data.heatmap.nearestMajor, shortLiquidationsAbove: data.heatmap.shortLiquidationsAbove.slice(0, 4), longLiquidationsBelow: data.heatmap.longLiquidationsBelow.slice(0, 4) } : null,
    stablecoins: data.stables ?? null,
    macroContext: data.context ? { correlations: data.context.correlations, macroAssets: data.context.macroAssets, ethBtc: data.context.ethBtc } : null,
    timing,
    onchain: data.onchain ? { exchangeFlows: (data.onchain as Record<string, unknown>).exchangeFlows ?? null, valuation: (data.onchain as Record<string, unknown>).valuation ?? null, holderProfitability: (data.onchain as Record<string, unknown>).holderProfitability ?? null } : null,
    dollarLiquidity: data.liquidity ? { netLiquidity: data.liquidity.netLiquidity, fedHoldings: data.liquidity.fedHoldings, treasuryCash: data.liquidity.treasuryCash } : null,
    latestResearch: data.research ? data.research.posts.slice(0, 5).map((p) => ({ source: p.source, title: p.title, publishedAt: p.publishedAt, link: p.link })) : null,
    similarSetups: setupStats ? { timeframe: setupTf, ...setupStats } : null,
    economicCalendar: data.calendar ? data.calendar.filter((e) => (e.hoursFromNow ?? -1) >= 0).slice(0, 8) : null,
    sentiment: { fearGreed: data.fearGreed ?? null, globalMarket: data.global ?? null },
    news: data.news ? { toneCount: data.news.toneCount, headlines: data.news.headlines.map((h) => ({ title: h.title, source: h.source, kind: h.kind, tone: h.tone, publishedAt: new Date(h.publishedAt).toISOString(), link: h.link })) } : null,
    errors: [...errors, ...(tech?.errors ?? []), ...(data.derivatives?.errors ?? []), ...(data.positioning?.errors ?? []), ...(data.announcements?.errors ?? []), ...(data.social?.errors ?? []), ...(data.prices?.errors ?? []), ...(data.news?.errors ?? []), ...(data.aggregated?.errors ?? []), ...(data.flow?.errors ?? []), ...(data.options?.errors ?? []), ...(data.heatmap?.errors ?? []), ...(data.context?.errors ?? []), ...((data.onchain?.errors as string[] | undefined) ?? []), ...(data.liquidity?.errors ?? []), ...(data.research?.errors ?? [])],
    disclaimer: "Analysis of public data, not financial advice. Markets can move against every indicator; nothing here is a guarantee. Always use a stop loss and size positions so a loss is affordable.",
    atrPct4h: slow && price ? round((atrV / price) * 100, 3) : null,
  };
}
