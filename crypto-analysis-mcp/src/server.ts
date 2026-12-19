import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { config, hasCoinDCXKeys } from "./config.js";
import { normalizeSymbol } from "./lib/symbols.js";
import { parseTimeframe } from "./lib/timeframes.js";
import { TIMEFRAMES, type Timeframe } from "./lib/types.js";
import { px, round, settle } from "./lib/http.js";
import { getCandles, getPrices } from "./sources/market.js";
import { binanceOrderbook } from "./sources/binance.js";
import { bybitOrderbook } from "./sources/bybit.js";
import {
  coindcxActiveInstruments,
  coindcxFuturesOrderbook,
  coindcxFuturesPrices,
  coindcxFuturesWallets,
  coindcxInstrument,
  coindcxPnlTransactions,
  coindcxPositions,
  coindcxSpotBalances,
  coindcxTradeHistory,
  type FuturesPosition,
} from "./sources/coindcx.js";
import { fearGreed, globalMarket } from "./sources/sentiment.js";
import { getNews } from "./sources/news.js";
import { estimateLiquidationZones, liquidationStatus, summarizeLiquidations } from "./sources/liquidations.js";
import { analyzeOrderbook } from "./analysis/orderbook.js";
import { derivativesSnapshot } from "./analysis/derivatives.js";
import { marketReport, multiTimeframe } from "./analysis/report.js";
import { tradeRisk } from "./analysis/risk.js";
import { marketStructure } from "./analysis/structure.js";
import { volumeProfile } from "./analysis/volumeProfile.js";
import { volatilityRegime } from "./analysis/volatility.js";
import { atrBracketBacktest, similarSetups } from "./analysis/backtest.js";
import { liquidityMap, marketContext, positioningExtremes } from "./analysis/context.js";
import { scanMarket, tradePlan } from "./analysis/plan.js";
import { exchangeAnnouncements } from "./sources/announcements.js";
import { whaleSummary } from "./sources/whales.js";
import { socialTrends } from "./sources/social.js";
import { whatChanged } from "./analysis/changes.js";
import { optionsSnapshot } from "./analysis/options.js";
import { orderFlow } from "./analysis/flow.js";
import { aggregatedDerivatives } from "./analysis/aggregate.js";
import { liquidationHeatmap } from "./analysis/heatmap.js";
import { sessionStats } from "./analysis/sessions.js";
import { signalScore } from "./analysis/signal.js";
import { onchainLiquidity } from "./analysis/onchain.js";
import { onchainFlows } from "./analysis/onchainFlows.js";
import { macroLiquidity } from "./analysis/macroLiquidity.js";
import { researchFeed } from "./sources/research.js";
import { logSignal, readSignals } from "./lib/signalLog.js";
import { evaluateSignals } from "./analysis/trackRecord.js";
import { levelCloseCheck } from "./analysis/levelAlert.js";
import { calendarWithActuals } from "./sources/tvCalendar.js";
import { spotBtcEtfFlows } from "./sources/etf.js";
import { inrPremium } from "./analysis/inrPremium.js";
import { scalpBacktest, scalpSignal } from "./analysis/scalp.js";
import { trendSignal } from "./analysis/trend.js";
import { getHistory } from "./sources/history.js";

export const SERVER_NAME = "crypto-analysis-mcp";

export const INSTRUCTIONS = `Read-only crypto market analysis for perpetual futures (CoinDCX INR-M / USDT-M, cross-checked with Binance and Bybit).
This server CANNOT place, modify or cancel orders, set TP/SL, change leverage or move funds. It only reads data.
For an instant short-term (15m/5m scalp) call with entry, stop and targets plus the model's measured hit rate, call get_scalp_signal. For the swing trend (holds for days; the direction signal that has paid after fees in testing), call get_trend_signal. For a full professional-style read, call get_market_report. For a quick bias with an estimated probability, call get_signal_score. For one area use the focused tools (options, order flow, liquidation heatmap, aggregated derivatives, sessions, on-chain liquidity...).
Always present results as probabilities and scenarios, never as guarantees, and remind the user to use a stop loss.`;

type Content = { content: { type: "text"; text: string }[]; isError?: boolean };

function ok(data: unknown): Content {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}
function fail(err: unknown): Content {
  return { content: [{ type: "text", text: `Error: ${(err as Error)?.message ?? String(err)}` }], isError: true };
}
function wrap<A>(fn: (args: A) => Promise<unknown>) {
  return async (args: A): Promise<Content> => {
    try {
      return ok(await fn(args));
    } catch (e) {
      return fail(e);
    }
  };
}

const symbolArg = z.string().default(config.defaultSymbol).describe('Coin or pair, e.g. "BTC", "ETHUSDT", "B-SOL_USDT"');
const tfEnum = z.enum(TIMEFRAMES);
const sourceArg = z.enum(["auto", "coindcx", "binance", "bybit"]).default("auto").describe("Candle source. auto = CoinDCX futures, then Binance, Bybit, CoinDCX spot");
const NO_KEYS = "CoinDCX account tools are not set up: put a READ-ONLY API key in COINDCX_API_KEY and COINDCX_API_SECRET in the server's .env and restart.";

/** Adds live mark price, PnL and distances to stop / liquidation to each open position. */
async function enrichPositions(positions: FuturesPosition[]) {
  const prices = await coindcxFuturesPrices().catch(() => ({}) as Record<string, { markPrice: number; last: number }>);
  return positions
    .filter((p) => p.side !== "flat" && p.quantity > 0)
    .map((p) => {
      const live = (prices as Record<string, { markPrice: number; last: number }>)[p.pair];
      const mark = live?.markPrice || p.markPrice;
      const dir = p.side === "long" ? 1 : -1;
      const pnl = (mark - p.avgPrice) * p.quantity * dir;
      const distLiq = p.liquidationPrice > 0 ? ((mark - p.liquidationPrice) / mark) * 100 * dir : null;
      const distSl = p.stopLoss ? ((mark - p.stopLoss) / mark) * 100 * dir : null;
      return {
        ...p,
        markPrice: px(mark),
        notionalUsdt: round(mark * p.quantity, 2),
        unrealizedPnlUsdt: round(pnl, 2),
        pnlPctOnPrice: round(((mark - p.avgPrice) / p.avgPrice) * 100 * dir, 3),
        roePct: p.leverage ? round(((mark - p.avgPrice) / p.avgPrice) * 100 * dir * p.leverage, 2) : null,
        distanceToLiquidationPct: distLiq === null ? null : round(distLiq, 3),
        distanceToStopPct: distSl === null ? null : round(distSl, 3),
        hasStopLoss: p.stopLoss !== null,
      };
    });
}

/** Saves a signal for the track record. Never makes the tool fail. */
async function saveSignal(tool: "get_signal_score" | "get_market_report", symbol: string, price: number, sig: { probabilityUp24hPct: number; bias: string; compositeScore: number; confidence?: string | null }) {
  try {
    await logSignal({ tool, symbol, price, probabilityUp24hPct: sig.probabilityUp24hPct, bias: sig.bias, compositeScore: sig.compositeScore, confidence: sig.confidence ?? null });
  } catch {
    /* the track record is a bonus; the answer still goes out */
  }
}

export function createServer(opts: { publicMode?: boolean } = {}): McpServer {
  const publicMode = opts.publicMode ?? config.publicMode;
  const server = new McpServer({ name: SERVER_NAME, version: "1.0.0" }, { instructions: INSTRUCTIONS });

  /* ---------------------------- Market data ---------------------------- */

  server.registerTool(
    "get_price",
    {
      title: "Live price across exchanges",
      description: "Last price, mark price, 24h high/low/change and volume for a coin on CoinDCX futures, Binance and Bybit, plus the price gap between them.",
      inputSchema: { symbol: symbolArg },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol }) => getPrices(symbol)),
  );

  server.registerTool(
    "get_candles",
    {
      title: "OHLCV candles",
      description: "Historical and live candles (open, high, low, close, volume) for any timeframe. The last candle is usually still forming.",
      inputSchema: {
        symbol: symbolArg,
        timeframe: tfEnum.default("1h"),
        limit: z.number().int().min(10).max(1000).default(200),
        source: sourceArg,
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol, timeframe, limit, source }) => {
      const r = await getCandles(symbol, timeframe, limit, source);
      return { symbol: normalizeSymbol(symbol).linear, timeframe, source: r.source, count: r.candles.length, candles: r.candles.map((c) => ({ ...c, iso: new Date(c.time).toISOString() })), fallbackErrors: r.errors };
    }),
  );

  server.registerTool(
    "get_orderbook",
    {
      title: "Order book depth and walls",
      description: "Order book depth within 0.25/0.5/1/2% of price, bid/ask imbalance and the biggest resting orders.",
      inputSchema: { symbol: symbolArg, exchange: z.enum(["binance", "bybit", "coindcx"]).default("binance") },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol, exchange }) => {
      const s = normalizeSymbol(symbol);
      const book = exchange === "coindcx" ? await coindcxFuturesOrderbook(s.coindcx, 50) : exchange === "bybit" ? await bybitOrderbook(s.linear, 200) : await binanceOrderbook(s.linear, 500);
      return { exchange, symbol: s.linear, ...analyzeOrderbook(book) };
    }),
  );

  server.registerTool(
    "get_derivatives_data",
    {
      title: "Funding, open interest, long/short",
      description: "Funding rates (CoinDCX, Binance, Bybit) with 7-day average, open interest and its 24h change, long/short account ratios, top-trader positioning and taker buy/sell flow, with a plain-language read.",
      inputSchema: { symbol: symbolArg },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol }) => derivativesSnapshot(symbol)),
  );

  server.registerTool(
    "get_liquidations",
    {
      title: "Liquidations",
      description: "Long vs short liquidations recorded live from Binance and Bybit streams (5m/1h/4h/24h windows, largest events, price clusters), plus estimated liquidation zones for common leverages.",
      inputSchema: { symbol: symbolArg },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol }) => {
      const s = normalizeSymbol(symbol);
      const { candles } = await getCandles(symbol, "4h", 60);
      const recent = candles.slice(-30);
      const price = candles[candles.length - 1].close;
      return {
        collector: liquidationStatus(),
        recorded: summarizeLiquidations(s.linear),
        estimatedZones: estimateLiquidationZones({ recentHigh: Math.max(...recent.map((c) => c.high)), recentLow: Math.min(...recent.map((c) => c.low)), price }),
        note: "Recorded totals cover the last 24h this server has been collecting (kept on disk across restarts; see collector.historyFrom). Add the symbol to LIQUIDATION_SYMBOLS to track it.",
      };
    }),
  );

  server.registerTool(
    "get_sentiment",
    {
      title: "Market sentiment",
      description: "Crypto Fear & Greed index (today and recent days) plus total market cap, 24h change and BTC dominance.",
      inputSchema: { days: z.number().int().min(1).max(90).default(14) },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ days }) => {
      const { data, errors } = await settle({ fearGreed: () => fearGreed(days), global: () => globalMarket() });
      const fg = data.fearGreed ?? [];
      const trend = fg.length > 1 ? fg[0].value - fg[fg.length - 1].value : null;
      return {
        fearGreedToday: fg[0] ?? null,
        fearGreedChangeOverPeriod: trend,
        fearGreedHistory: fg.map((d) => ({ ...d, date: new Date(d.time).toISOString().slice(0, 10) })),
        globalMarket: data.global ?? null,
        errors,
      };
    }),
  );

  server.registerTool(
    "get_news",
    {
      title: "Crypto and US macro headlines",
      description: "Recent headlines from CoinDesk, Cointelegraph, Decrypt and Google News (crypto + US macro: Fed, CPI, jobs, tariffs), with a rough keyword-based tone.",
      inputSchema: {
        coin: z.string().optional().describe("Filter crypto headlines to one coin, e.g. BTC. Macro headlines are always kept."),
        kind: z.enum(["all", "crypto", "macro"]).default("all"),
        hours: z.number().min(1).max(168).default(24),
        limit: z.number().int().min(1).max(60).default(25),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async (a) => {
      const r = await getNews(a);
      return { ...r, headlines: r.headlines.map((h) => ({ ...h, publishedAt: new Date(h.publishedAt).toISOString() })) };
    }),
  );

  server.registerTool(
    "list_futures_instruments",
    {
      title: "CoinDCX futures instruments",
      description: "Active CoinDCX futures pairs for a margin currency (INR or USDT), or the trading rules of one pair (tick size, min quantity, max leverage).",
      inputSchema: { marginCurrency: z.enum(["USDT", "INR"]).default("USDT"), pair: z.string().optional().describe("Optional: a pair to get details for, e.g. BTC") },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ marginCurrency, pair }) => {
      if (pair) return coindcxInstrument(normalizeSymbol(pair).coindcx, marginCurrency);
      const list = await coindcxActiveInstruments(marginCurrency);
      return { marginCurrency, count: list.length, instruments: list };
    }),
  );

  /* ------------------------------ Analysis ------------------------------ */

  server.registerTool(
    "analyze_market",
    {
      title: "Multi-timeframe technical analysis",
      description:
        "Trend per timeframe (score -100..+100), EMA 9/21/50/200, SMA, RSI, MACD, Bollinger, ATR, ADX/DI, Stoch RSI, OBV, VWAP, volume, support/resistance, pivots, Fibonacci, RSI divergences and candle patterns, plus a weighted confluence across timeframes.",
      inputSchema: {
        symbol: symbolArg,
        timeframes: z.array(z.string()).default(["15m", "1h", "4h", "1d"]).describe(`Any of ${TIMEFRAMES.join(", ")}`),
        source: sourceArg,
        limit: z.number().int().min(60).max(1000).default(300),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol, timeframes, source, limit }) => {
      const tfs = [...new Set(timeframes.map(parseTimeframe))] as Timeframe[];
      const r = await multiTimeframe(symbol, tfs, source, limit);
      return {
        symbol: normalizeSymbol(symbol).linear,
        confluence: r.confluence,
        timeframes: r.analyses,
        errors: r.errors,
        disclaimer: "Indicator readings, not a guarantee of direction.",
      };
    }),
  );

  server.registerTool(
    "get_market_report",
    {
      title: "Full professional market report",
      description:
        "One-call trader's report: a multi-factor signal score with an estimated 24h probability, multi-timeframe technicals and confluence, key support/resistance, if/then scenarios, funding and open interest across 6 venues, long/short ratios, spot and perp order flow (CVD) with the Coinbase premium, options (implied volatility, skew, put/call, max pain, expected move) for BTC/ETH, a modelled liquidation heatmap, order book, stablecoin liquidity, macro correlations, time-of-day stats, Fear & Greed, community mood, and crypto + US macro news. Each data source is fetched independently; failures are listed in errors.",
      inputSchema: {
        symbol: symbolArg,
        timeframes: z.array(z.string()).default(["15m", "1h", "4h", "1d"]),
        source: sourceArg,
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol, timeframes, source }) => {
      const r = await marketReport(symbol, [...new Set(timeframes.map(parseTimeframe))] as Timeframe[], source);
      await saveSignal("get_market_report", r.symbol.linear, r.price, r.signal);
      return r;
    }),
  );

  server.registerTool(
    "calculate_trade_risk",
    {
      title: "Risk / reward and position size",
      description:
        "For a planned or open trade: reward:risk per target (with fees), loss at stop, ROI on margin, estimated liquidation price for the leverage, breakeven after fees, position size from account risk %, and warnings (stop beyond liquidation, poor R:R, high leverage). Pure math, no orders.",
      inputSchema: {
        side: z.enum(["long", "short"]),
        entry: z.number().positive(),
        stopLoss: z.number().positive(),
        takeProfits: z.array(z.number().positive()).default([]),
        leverage: z.number().positive().max(200).optional(),
        quantity: z.number().positive().optional().describe("Size in coins, e.g. 0.01 BTC"),
        accountBalance: z.number().positive().optional(),
        riskPercent: z.number().positive().max(100).optional(),
        feeRate: z.number().min(0).max(0.01).optional().describe("Per side, default 0.0005 (0.05%)"),
        maintenanceMarginRate: z.number().min(0).max(0.5).optional(),
        winRate: z.number().min(0).max(1).optional(),
        currentPrice: z.number().positive().optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    wrap(async (a) => tradeRisk(a)),
  );

  /* --------------------------- What's new --------------------------- */

  server.registerTool(
    "what_changed",
    {
      title: "What changed since the last check",
      description:
        "Compares the market now with the snapshot saved at the previous call and reports ONLY what is new, sorted by importance: price, funding and open-interest moves, trend/structure flips and broken levels on 1h/4h/1d, unseen headlines, new exchange announcements, new or removed CoinDCX futures, new whale transfers, and US data due within 24h. Saves a new snapshot each call. Use a checkpoint name to keep separate baselines (e.g. 'morning').",
      inputSchema: {
        symbol: symbolArg,
        checkpoint: z.string().regex(/^[\w-]{1,32}$/).default("default"),
        save: z.boolean().default(true).describe("false = peek without moving the baseline"),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol, checkpoint, save }) => whatChanged(symbol, { checkpoint, save })),
  );

  server.registerTool(
    "get_breaking_news",
    {
      title: "Breaking news (newest first)",
      description: "Newest crypto and US macro headlines from the last few hours, newest first, each tagged with impact (high/medium/low) and tone (positive/negative), with minutes since publication.",
      inputSchema: {
        hours: z.number().min(0.5).max(48).default(6),
        minImpact: z.enum(["low", "medium", "high"]).default("medium"),
        coin: z.string().optional(),
        limit: z.number().int().min(1).max(60).default(20),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ hours, minImpact, coin, limit }) => {
      const r = await getNews({ hours, minImpact, coin, limit, kind: "all" });
      const now = Date.now();
      return {
        headlines: r.headlines.map((x) => ({ ...x, publishedAt: new Date(x.publishedAt).toISOString(), minutesAgo: x.publishedAt ? Math.round((now - x.publishedAt) / 60_000) : null })),
        highImpactCount: r.headlines.filter((x) => x.impact === "high").length,
        toneCount: r.toneCount,
        errors: r.errors,
        note: "Impact and tone come from keywords in the headline, a quick filter rather than a judgment; open the link before acting.",
      };
    }),
  );

  server.registerTool(
    "get_exchange_announcements",
    {
      title: "Exchange announcements",
      description: "Recent Binance and Bybit announcements: new listings, delistings, new futures, maintenance, launchpool/airdrops. Optional filter by coin or category. (New or removed CoinDCX futures show up in what_changed.)",
      inputSchema: {
        hours: z.number().min(1).max(720).default(72),
        coin: z.string().optional(),
        category: z.enum(["listing", "delisting", "maintenance", "futures", "launchpool/airdrop", "other"]).optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async (a) => exchangeAnnouncements(a)),
  );

  server.registerTool(
    "get_whale_alerts",
    {
      title: "Large BTC transfers",
      description: "Large Bitcoin transactions seen live on the network (default 100 BTC or more) in the last N hours, largest first, with a link to each.",
      inputSchema: { hours: z.number().min(0.25).max(24).default(1), limit: z.number().int().min(1).max(50).default(15) },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ hours, limit }) => whaleSummary(hours, limit)),
  );

  server.registerTool(
    "get_social_trends",
    {
      title: "Social trends",
      description: "What people are searching and feeling: CoinGecko trending coins, whether a coin is trending, and CoinGecko's daily community bullish/bearish votes for the coin (crowd mood).",
      inputSchema: { coin: z.string().optional() },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ coin }) => socialTrends(coin ? normalizeSymbol(coin).base : undefined)),
  );

  /* ------------------------- Deeper analysis ------------------------- */

  server.registerTool(
    "get_market_structure",
    {
      title: "Market structure, volume profile, volatility",
      description:
        "For one timeframe: swing structure (HH/HL/LH/LL), latest break of structure (BOS) or change of character (CHoCH), invalidation levels, volume profile (POC, value area, high/low volume nodes) and volatility regime (historical vol, ATR and Bollinger-width percentiles).",
      inputSchema: { symbol: symbolArg, timeframe: tfEnum.default("4h"), limit: z.number().int().min(100).max(1000).default(300), source: sourceArg },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol, timeframe, limit, source }) => {
      const { candles, source: used } = await getCandles(symbol, timeframe, limit, source);
      return {
        symbol: normalizeSymbol(symbol).linear,
        timeframe,
        dataSource: used,
        price: px(candles[candles.length - 1].close),
        structure: marketStructure(candles),
        volumeProfile: volumeProfile(candles.slice(-Math.min(candles.length, 200))),
        volatility: volatilityRegime(candles, timeframe),
      };
    }),
  );

  server.registerTool(
    "backtest_setup",
    {
      title: "Backtest: how did similar setups play out",
      description:
        "Looks back over up to 1000 past candles. (1) Finds bars with the same setup as now (EMA stack, RSI zone, MACD side, price vs EMAs) and reports how often price was higher after N bars, average/median move and typical dip/rally. (2) Optionally simulates a stop and target in ATR multiples and reports win rate and average R. Past data only, no guarantee.",
      inputSchema: {
        symbol: symbolArg,
        timeframe: tfEnum.default("1h"),
        horizons: z.array(z.number().int().min(1).max(200)).default([6, 12, 24]),
        side: z.enum(["long", "short"]).optional().describe("Set to also run the ATR stop/target simulation"),
        stopAtr: z.number().positive().max(10).default(1.5),
        targetAtr: z.number().positive().max(20).default(3),
        maxBars: z.number().int().min(10).max(500).default(48).describe("Close the simulated trade after this many bars"),
        source: sourceArg,
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol, timeframe, horizons, side, stopAtr, targetAtr, maxBars, source }) => {
      const { candles, source: used } = await getCandles(symbol, timeframe, 1000, source);
      const out: Record<string, unknown> = {
        symbol: normalizeSymbol(symbol).linear,
        timeframe,
        dataSource: used,
        candles: candles.length,
        period: { from: new Date(candles[0].time).toISOString(), to: new Date(candles[candles.length - 1].time).toISOString() },
        similarSetups: similarSetups(candles, horizons),
      };
      if (side) {
        out.bracketAllBars = atrBracketBacktest(candles, { side, stopAtr, targetAtr, horizon: maxBars });
        out.bracketSimilarSetupsOnly = atrBracketBacktest(candles, { side, stopAtr, targetAtr, horizon: maxBars, onlySimilar: true });
      }
      out.disclaimer = "Historical statistics on one sample period. They describe the past, not a promise about the next move.";
      return out;
    }),
  );

  server.registerTool(
    "get_trade_plan",
    {
      title: "Mechanical long and short plan",
      description:
        "Builds a long plan and a short plan from support/resistance and ATR (entry, stop beyond structure, 2-3 targets), with reward:risk, liquidation estimate, optional position size, higher-timeframe agreement and how the same stop/target distances did on past candles. Says which side the checklist favors. Educational only; it never places orders.",
      inputSchema: {
        symbol: symbolArg,
        timeframe: tfEnum.default("1h"),
        leverage: z.number().positive().max(200).optional(),
        accountBalance: z.number().positive().optional(),
        riskPercent: z.number().positive().max(100).optional(),
        source: sourceArg,
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol, timeframe, leverage, accountBalance, riskPercent, source }) => tradePlan(symbol, timeframe, { leverage, accountBalance, riskPercent, source })),
  );

  server.registerTool(
    "scan_market",
    {
      title: "Scan coins for the strongest and weakest",
      description: "Scores many coins at once (default: CoinDCX's 15 most traded USDT futures) on one timeframe and ranks them, with RSI, structure, volatility, 24h change, funding, divergences, patterns and how similar setups did.",
      inputSchema: {
        symbols: z.array(z.string()).max(25).optional(),
        timeframe: tfEnum.default("4h"),
        top: z.number().int().min(3).max(25).default(15),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbols, timeframe, top }) => scanMarket(symbols, timeframe, top)),
  );

  server.registerTool(
    "get_positioning_extremes",
    {
      title: "Funding extremes and OI vs price",
      description: "How extreme current funding is versus the last ~90 days (percentile, z-score), and open interest vs price over 4h, 24h and 72h (new longs, new shorts, short covering or long liquidation).",
      inputSchema: { symbol: symbolArg },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol }) => positioningExtremes(symbol)),
  );

  server.registerTool(
    "get_liquidity_map",
    {
      title: "Combined order-book liquidity map",
      description: "Merges the Binance, Bybit, OKX, CoinDCX perp books and the Coinbase and Kraken USD spot books into price zones within +/- N% and shows the strongest bid and ask zones in USD, overall imbalance, and estimated liquidation zones.",
      inputSchema: { symbol: symbolArg, rangePct: z.number().min(0.5).max(10).default(3), bucketPct: z.number().min(0.02).max(1).default(0.1) },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol, rangePct, bucketPct }) => liquidityMap(symbol, rangePct, bucketPct)),
  );

  server.registerTool(
    "get_market_context",
    {
      title: "Macro and cross-market context",
      description: "BTC dominance, ETH/BTC trend, 30 and 90-day correlation with BTC/ETH, S&P 500, Nasdaq, gold, dollar index and US 10-year yield, and their 5-day moves, with a plain-language read.",
      inputSchema: { symbol: symbolArg },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol }) => marketContext(symbol)),
  );

  server.registerTool(
    "get_economic_calendar",
    {
      title: "Economic calendar (this week)",
      description: "This week's economic events (CPI, Fed/FOMC, jobs, GDP, PMI...) with impact, forecast, previous, time in IST and hours from now, and for events already out the released actual value and whether it came in above, below or in line with the forecast. Default: high-impact US events, which move crypto most.",
      inputSchema: {
        country: z.string().default("USD").describe('Currency code like USD, EUR, or "ALL"'),
        minImpact: z.enum(["Low", "Medium", "High"]).default("High"),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ country, minImpact }) => {
      const { events, source, errors } = await calendarWithActuals({ country, minImpact });
      const next = events.filter((e) => (e.hoursFromNow ?? -1) >= 0).map(({ actual: _a, surprise: _s, actualNote: _n, ...e }) => e);
      return {
        upcoming: next,
        alreadyReleased: events.filter((e) => (e.hoursFromNow ?? 0) < 0),
        warning: (() => {
          const soon = next.filter((e) => (e.hoursFromNow ?? 99) <= 24);
          if (!soon.length) return null;
          const high = soon.some((e) => e.impact === "High");
          return high
            ? "A high-impact release is within 24 hours: expect sharp wicks around it; many traders reduce size or widen stops."
            : "A medium-impact release is within 24 hours: it can add volatility around its time.";
        })(),
        source,
        note: "For jobless claims and unemployment, a number above forecast is weaker for the economy; for most others (sales, jobs, inflation) above forecast means stronger or hotter.",
        errors,
      };
    }),
  );

  /* ------------------------- Pro data (round 4) ------------------------- */

  server.registerTool(
    "get_signal_score",
    {
      title: "Signal score and probability",
      description:
        "Combines up to 9 independent factors (technicals, spot/perp order flow and Coinbase premium, funding across venues, crowd long/short, options skew and put/call, Fear & Greed, dollar and S&P 500, stablecoin liquidity, liquidation fuel) into one score from -100 to +100, a bias, an estimated chance that price is higher in about 24h (anchored on past similar setups, capped 22-78%), confidence, and the strongest reasons for and against.",
      inputSchema: { symbol: symbolArg },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol }) => {
      const r = await signalScore(symbol);
      await saveSignal("get_signal_score", r.symbol, r.price, r);
      return r;
    }),
  );

  server.registerTool(
    "get_options_data",
    {
      title: "Options market (Deribit): IV, skew, max pain",
      description:
        "BTC or ETH options from Deribit: DVOL implied volatility and its 1-year percentile, IV term structure, 30-day skew (put vs call demand), put/call ratios, max pain and the biggest call/put strikes per major expiry, options-implied expected move, dealer gamma exposure with the gamma-flip level, options flow from the latest 1000 trades (who bought calls vs puts, block trades, biggest prints), and annualized futures basis.",
      inputSchema: { symbol: z.enum(["BTC", "ETH"]).default("BTC") },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol }) => optionsSnapshot(symbol)),
  );

  server.registerTool(
    "get_volume_delta",
    {
      title: "Order flow: CVD and Coinbase premium",
      description:
        "Cumulative volume delta (aggressive buys minus sells) for Binance perp and spot over the last 4 / 24 bars and the whole window, with divergences (absorption), spot-vs-perp leadership, and the Coinbase premium (US spot demand) now, 24h and 7d.",
      inputSchema: { symbol: symbolArg, timeframe: z.enum(["5m", "15m", "30m", "1h", "4h"]).default("1h"), limit: z.number().int().min(30).max(500).default(168) },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol, timeframe, limit }) => orderFlow(symbol, timeframe, limit)),
  );

  server.registerTool(
    "get_aggregated_derivatives",
    {
      title: "Open interest and funding across 6 venues",
      description:
        "Open interest and funding from Binance, Bybit, OKX, Hyperliquid, Deribit and CoinDCX: total open interest, OI-weighted funding (8h and annualized), 7-day average funding, funding spread between venues, and 4h/24h/72h open-interest change per venue and aggregated.",
      inputSchema: { symbol: symbolArg },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol }) => aggregatedDerivatives(symbol)),
  );

  server.registerTool(
    "get_liquidation_heatmap",
    {
      title: "Liquidation heatmap (model)",
      description:
        "Estimates where leveraged positions would be liquidated, from open-interest build-up, taker flow and typical leverage (5-100x): biggest short-liquidation clusters above price, long-liquidation clusters below, totals within 1/3/5%, nearest major cluster each side, plus liquidations actually recorded live.",
      inputSchema: { symbol: symbolArg, period: z.enum(["15m", "1h"]).default("1h").describe("1h covers about 3 weeks, 15m about 5 days"), rangePct: z.number().min(2).max(30).default(12), bucketPct: z.number().min(0.1).max(2).default(0.5) },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol, period, rangePct, bucketPct }) => liquidationHeatmap(symbol, { period, rangePct, bucketPct })),
  );

  server.registerTool(
    "get_session_stats",
    {
      title: "Time-of-day and weekday stats",
      description: "How the coin usually behaves by hour (IST), by session (Asia, Europe, US) and by weekday: average return, how often up, and average range, plus what the next 4 hours usually look like.",
      inputSchema: { symbol: symbolArg },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol }) => sessionStats(symbol)),
  );

  server.registerTool(
    "get_onchain_liquidity",
    {
      title: "Stablecoin liquidity and Bitcoin network",
      description: "Total stablecoin supply and its 1/7/30-day change (fresh money entering or leaving crypto), top stablecoins, Bitcoin fees, mempool, hashrate trend and next difficulty adjustment, and large BTC transfers in the last 1h/24h.",
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async () => onchainLiquidity()),
  );

  server.registerTool(
    "get_onchain_flows",
    {
      title: "On-chain: exchange flows, MVRV, activity",
      description:
        "BTC or ETH on-chain data (Coin Metrics free tier, daily): coins flowing onto and off exchanges (1d/7d/30d net flow), exchange balance change, MVRV with its 4-year percentile and the realized price (holders' average cost), active addresses and transactions vs their 90-day average, hashrate trend, plus BTC SOPR and NUPL (free data about 7 days old).",
      inputSchema: { symbol: z.enum(["BTC", "ETH"]).default("BTC") },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol }) => onchainFlows(symbol)),
  );

  server.registerTool(
    "get_macro_liquidity",
    {
      title: "Dollar liquidity (Fed, Treasury, dollar)",
      description:
        "The liquidity picture big macro traders watch: net dollar liquidity proxy (Fed securities holdings minus the Treasury cash account minus reverse repo) and its 4/13-week change, Fed holdings trend (QT), Treasury cash moves, dollar index and US 10-year yield over 4 weeks, next to the coin's own 4/13-week move.",
      inputSchema: { symbol: symbolArg },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol }) => macroLiquidity(symbol)),
  );

  server.registerTool(
    "get_research_feed",
    {
      title: "Latest research from pro analysts",
      description: "Newest posts from Arthur Hayes' essays (macro and liquidity), Glassnode Insights (Week On-chain) and Checkmate's Checkonchain newsletter: title, date, link and opening lines.",
      inputSchema: { perSource: z.number().int().min(1).max(10).default(3) },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ perSource }) => researchFeed(perSource)),
  );

  /* ---------------------- Track record and alerts ---------------------- */

  server.registerTool(
    "get_signal_track_record",
    {
      title: "How accurate past signals were",
      description:
        "Every get_signal_score, get_market_report and get_scalp_signal result is saved (time, price, chance of higher price, bias, action). This checks the saved signals against the price N hours later and reports the hit rate of direction calls, hit rate by signal strength, calibration (when it said 60% up, how often price was actually up), Brier score vs a coin flip, and the latest checked signals. Calls for the same coin within 15 minutes are saved once.",
      inputSchema: {
        symbol: symbolArg,
        signals: z.enum(["24h", "scalp", "all"]).default("24h").describe("24h = get_signal_score / get_market_report; scalp = get_scalp_signal (1h calls)"),
        horizonHours: z.number().int().min(1).max(36).optional().describe("Check price this many hours after each signal (default 24, or 1 for scalp signals)"),
        days: z.number().int().min(1).max(40).default(30).describe("Only signals from the last N days"),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol, signals, horizonHours, days }) => {
      const s = normalizeSymbol(symbol);
      const since = Date.now() - days * 86_400_000;
      const h = horizonHours ?? (signals === "scalp" ? 1 : 24);
      const records = (await readSignals()).filter(
        (r) => (r.symbol === s.linear || r.symbol === s.base) && r.time >= since && (signals === "all" || (signals === "scalp") === (r.tool === "get_scalp_signal")),
      );
      if (!records.length) return { symbol: s.linear, signals, ...evaluateSignals([], [], h) };
      if (h <= 4) {
        // short horizons need fine candles: 5m history covering the window
        const bars = Math.min(8640, Math.ceil((Date.now() - Math.min(...records.map((r) => r.time))) / 300_000) + 60);
        const { candles, source } = await getHistory(symbol, "5m", Math.max(bars, 300));
        return { symbol: s.linear, signals, priceSource: source, ...evaluateSignals(records, candles, h) };
      }
      const { candles, source } = await getCandles(symbol, "1h", 1000);
      return { symbol: s.linear, signals, priceSource: source, ...evaluateSignals(records, candles, h) };
    }),
  );

  server.registerTool(
    "get_scalp_signal",
    {
      title: "Instant scalp read (15m / 5m), tested",
      description:
        "One call for short-term trading: LONG / SHORT / WAIT with entry, stop loss and 3 targets sized for 15m (or 5m) scalps, the model's chance of a higher price in 1h and 4h, and its own measured track record (walk-forward on ~90 days, fees and slippage included). Fuses live order flow, order book, open interest, funding, liquidations, high-impact news and US economic events fetched in parallel. Optional AI wording via OpenRouter if the server has a key. Read-only; it never places orders.",
      inputSchema: {
        symbol: symbolArg,
        timeframe: z.enum(["15m", "5m", "1h"]).default("15m").describe("1h = slower intraday trades (16h max hold), where fees weigh less"),
        leverage: z.number().positive().max(200).optional().describe("Shows liquidation price and loss at stop for this leverage"),
        feePctPerSide: z.number().min(0).max(1).default(0.059).describe("Fee per side in % (default CoinDCX taker 0.05% + 18% GST)"),
        slippagePctPerSide: z.number().min(0).max(1).default(0.01),
        ai: z.boolean().default(true).describe("Add OpenRouter AI wording when the server has OPENROUTER_API_KEY"),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol, timeframe, leverage, feePctPerSide, slippagePctPerSide, ai }) =>
      scalpSignal(symbol, { timeframe, leverage, ai, costs: { feePctPerSide, slippagePctPerSide } })),
  );

  server.registerTool(
    "backtest_scalp",
    {
      title: "Honest backtest of the scalp model",
      description:
        "Walk-forward test of the model behind get_scalp_signal on up to ~90 days of 15m (or 30 days of 5m) candles: out-of-sample 1h/4h direction accuracy vs always guessing, AUC, calibration, and bracket trades (scalp stop, 1.5R target, 4h max hold) by confidence level with win / stop / time-out rates, average R after fees and slippage, profit factor, losing streak and t-stat, next to the same bracket on every bar.",
      inputSchema: {
        symbol: symbolArg,
        timeframe: z.enum(["15m", "5m", "1h"]).default("15m"),
        feePctPerSide: z.number().min(0).max(1).default(0.059),
        slippagePctPerSide: z.number().min(0).max(1).default(0.01),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol, timeframe, feePctPerSide, slippagePctPerSide }) => scalpBacktest(symbol, { timeframe, costs: { feePctPerSide, slippagePctPerSide } })),
  );

  server.registerTool(
    "get_trend_signal",
    {
      title: "Swing trend signal with its backtest",
      description:
        "Swing trend (holds for days): LONG while EMA 50 is above EMA 200 on 4h, SHORT while below, with a 20-day breakout check as a second opinion. A fixed textbook rule, nothing fitted. Shows the current side, since when, entry price, move since the flip, and a backtest on ~2 years of 1h candles after fees: win rate, average win vs loss, profit factor, return vs buy-and-hold, worst drawdown, last trades, and the last 180 days separately. Low win rate by design; big trends pay for many small losses.",
      inputSchema: {
        symbol: symbolArg,
        feePctPerSide: z.number().min(0).max(1).default(0.059),
        slippagePctPerSide: z.number().min(0).max(1).default(0.01),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol, feePctPerSide, slippagePctPerSide }) => trendSignal(symbol, { costs: { feePctPerSide, slippagePctPerSide } })),
  );

  server.registerTool(
    "check_level_close",
    {
      title: "Did a candle close beyond a level",
      description:
        "Checks the last CLOSED candle (default 1h; a wick or the forming candle never counts) against levels: closed above each 'above' level, closed below each 'below' level, and whether it is a fresh break (the candle before closed on the other side). Made for a scheduled check that messages you only on a fresh break. Read-only.",
      inputSchema: {
        symbol: symbolArg,
        above: z.array(z.number().positive()).max(10).default([]).describe("Alert when a candle closes above these prices"),
        below: z.array(z.number().positive()).max(10).default([]).describe("Alert when a candle closes below these prices"),
        timeframe: z.enum(["15m", "30m", "1h", "4h", "1d"]).default("1h"),
        source: sourceArg,
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol, above, below, timeframe, source }) => {
      if (!above.length && !below.length) throw new Error("Give at least one level in 'above' or 'below'.");
      const { candles, source: used } = await getCandles(symbol, timeframe, 30, source);
      return { symbol: normalizeSymbol(symbol).linear, dataSource: used, ...levelCloseCheck(candles, timeframe, { above, below }) };
    }),
  );

  server.registerTool(
    "get_etf_flows",
    {
      title: "Spot Bitcoin ETF daily flows",
      description:
        "Daily net money flow into or out of the US spot Bitcoin ETFs (US$ millions): latest day, last 5 trading days, in/outflow streak, each fund's latest flow (IBIT, FBTC, GBTC...), biggest fund mover and the daily list. Source: SoSoValue's API (needs SOSO_API_KEY on the server), then Farside Investors' public table, then Coin Metrics' free issuer flows.",
      inputSchema: { days: z.number().int().min(3).max(60).default(10) },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ days }) => spotBtcEtfFlows(days)),
  );

  server.registerTool(
    "get_inr_premium",
    {
      title: "CoinDCX INR premium vs global price",
      description:
        "How far CoinDCX's INR price sits from the global price: coin INR price vs Binance (Bybit fallback) converted at the market USD/INR rate, the USDT/INR premium on CoinDCX, the part of the premium not explained by USDT, and CoinDCX's USDT futures price vs the global perp.",
      inputSchema: { symbol: symbolArg },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    wrap(async ({ symbol }) => inrPremium(symbol)),
  );

  /* --------------------- Account (read-only key) ---------------------- */
  // Not registered at all in public mode, so no account data can ever be served.
  if (!publicMode) {

    server.registerTool(
      "get_account_balances",
      {
        title: "CoinDCX balances (read-only)",
        description: "Futures wallet balances (INR / USDT) and non-zero spot balances from CoinDCX, using a read-only API key.",
        inputSchema: {},
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      wrap(async () => {
        if (!hasCoinDCXKeys()) return { configured: false, message: NO_KEYS };
        const { data, errors } = await settle({ futuresWallets: () => coindcxFuturesWallets(), spot: () => coindcxSpotBalances() });
        return { configured: true, ...data, errors };
      }),
    );

    server.registerTool(
      "get_futures_positions",
      {
        title: "Open futures positions (read-only)",
        description: "Open CoinDCX futures positions with entry, live mark price, unrealized PnL, ROE, leverage, liquidation price, TP/SL and distance to liquidation and stop.",
        inputSchema: { marginCurrencies: z.array(z.enum(["USDT", "INR"])).optional() },
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      wrap(async ({ marginCurrencies }) => {
        if (!hasCoinDCXKeys()) return { configured: false, message: NO_KEYS };
        const positions = await enrichPositions(await coindcxPositions(marginCurrencies ?? config.coindcxMarginCurrencies));
        return { configured: true, openPositions: positions.length, positions, note: "PnL is in the pair's quote currency (USDT); INR-margined positions settle at CoinDCX's INR rate." };
      }),
    );

    server.registerTool(
      "check_position_risk",
      {
        title: "Position risk check (read-only)",
        description: "Flags open positions that are close to liquidation or to their stop loss, or that have no stop loss. Useful for a scheduled check.",
        inputSchema: {
          liquidationWarnPct: z.number().positive().default(5).describe("Warn when price is within this % of liquidation"),
          stopWarnPct: z.number().positive().default(1).describe("Warn when price is within this % of the stop loss"),
        },
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      wrap(async ({ liquidationWarnPct, stopWarnPct }) => {
        if (!hasCoinDCXKeys()) return { configured: false, message: NO_KEYS };
        const positions = await enrichPositions(await coindcxPositions());
        const alerts: { pair: string; level: "danger" | "warning" | "info"; message: string }[] = [];
        for (const p of positions) {
          if (p.distanceToLiquidationPct !== null && p.distanceToLiquidationPct <= liquidationWarnPct)
            alerts.push({ pair: p.pair, level: "danger", message: `${p.side} ${p.pair}: price ${p.markPrice} is ${p.distanceToLiquidationPct}% from liquidation at ${p.liquidationPrice}.` });
          if (p.distanceToStopPct !== null && p.distanceToStopPct <= stopWarnPct)
            alerts.push({ pair: p.pair, level: "warning", message: `${p.side} ${p.pair}: price ${p.markPrice} is ${p.distanceToStopPct}% from the stop loss at ${p.stopLoss}.` });
          if (!p.hasStopLoss) alerts.push({ pair: p.pair, level: "warning", message: `${p.side} ${p.pair} has no stop loss set.` });
        }
        return { checkedAt: new Date().toISOString(), openPositions: positions.length, alerts, allClear: alerts.length === 0, positions };
      }),
    );

    server.registerTool(
      "get_futures_trade_history",
      {
        title: "Futures trade history (read-only)",
        description: "Recent CoinDCX futures fills, and optionally realized PnL / fee / funding transactions.",
        inputSchema: {
          pair: z.string().optional(),
          fromDate: z.string().optional().describe("YYYY-MM-DD"),
          toDate: z.string().optional().describe("YYYY-MM-DD"),
          size: z.number().int().min(1).max(100).default(50),
          includePnlTransactions: z.boolean().default(false),
        },
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
      wrap(async ({ pair, fromDate, toDate, size, includePnlTransactions }) => {
        if (!hasCoinDCXKeys()) return { configured: false, message: NO_KEYS };
        const { data, errors } = await settle({
          trades: () => coindcxTradeHistory({ pair: pair ? normalizeSymbol(pair).coindcx : undefined, fromDate, toDate, size }),
          ...(includePnlTransactions ? { pnlTransactions: () => coindcxPnlTransactions({ size }) } : {}),
        });
        return { configured: true, ...data, errors };
      }),
    );
  }

  /* ------------------------------- Health ------------------------------- */

  server.registerTool(
    "server_status",
    {
      title: "Server status",
      description: "Shows which features are configured (account key, liquidation streams) and the server's read-only guarantee.",
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    wrap(async () => ({
      name: SERVER_NAME,
      readOnly: true,
      publicMode,
      accountTools: publicMode ? "disabled (public mode): no account data is served" : "enabled",
      tradingCapability: "none: no order, TP/SL, leverage, margin or transfer endpoints exist in this server",
      accountKeyConfigured: !publicMode && hasCoinDCXKeys(),
      marginCurrencies: config.coindcxMarginCurrencies,
      liquidations: liquidationStatus(),
      whaleStream: whaleSummary(1, 0).stream,
      time: new Date().toISOString(),
    })),
  );

  return server;
}
