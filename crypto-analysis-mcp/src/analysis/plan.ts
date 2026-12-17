import { analyzeCandles, confluence } from "./technical.js";
import { atrBracketBacktest, similarSetups } from "./backtest.js";
import { tradeRisk } from "./risk.js";
import { atr, lastValue } from "./indicators.js";
import { getCandles, type CandleSource } from "../sources/market.js";
import { coindcxFuturesPrices } from "../sources/coindcx.js";
import { normalizeSymbol } from "../lib/symbols.js";
import { px, round } from "../lib/http.js";
import type { Candle, Timeframe } from "../lib/types.js";

const HIGHER: Partial<Record<Timeframe, Timeframe>> = { "5m": "1h", "15m": "1h", "30m": "4h", "1h": "4h", "2h": "1d", "4h": "1d", "1d": "1w" };

/**
 * Builds a mechanical long plan and short plan from levels and ATR, checks reward:risk, and
 * shows how the same stop/target distances would have done on past candles. Educational,
 * not a signal to trade.
 */
export async function tradePlan(symbol: string, tf: Timeframe = "1h", opts: { leverage?: number; accountBalance?: number; riskPercent?: number; source?: CandleSource } = {}) {
  const { candles, source } = await getCandles(symbol, tf, 1000, opts.source ?? "auto");
  const a = analyzeCandles(candles, tf);
  const higherTf = HIGHER[tf];
  let higher: ReturnType<typeof analyzeCandles> | null = null;
  if (higherTf) {
    try {
      higher = analyzeCandles((await getCandles(symbol, higherTf, 400, opts.source ?? "auto")).candles, higherTf);
    } catch {
      higher = null;
    }
  }
  const price = candles[candles.length - 1].close;
  const atrV = lastValue(atr(candles, 14)) ?? price * 0.01;
  const sup = a.levels.supports, res = a.levels.resistances;

  const build = (side: "long" | "short") => {
    const dir = side === "long" ? 1 : -1;
    const near = side === "long" ? sup[0] : res[0];
    // Enter at market if price sits on the level (within 0.5 ATR), otherwise wait at the level.
    const atLevel = near && Math.abs(near.price - price) <= atrV * 0.5;
    const entry = near && !atLevel ? near.price : price;
    const invalid = side === "long" ? (sup.find((s) => s.price < entry - atrV * 0.3)?.price ?? entry - 1.5 * atrV) : (res.find((r) => r.price > entry + atrV * 0.3)?.price ?? entry + 1.5 * atrV);
    let stop = invalid - dir * 0.5 * atrV;
    if (Math.abs(entry - stop) < atrV) stop = entry - dir * atrV; // never tighter than 1 ATR
    const targetsFromLevels = (side === "long" ? res : sup).map((l) => l.price).filter((p) => (p - entry) * dir > atrV * 0.5);
    const targets = targetsFromLevels.length >= 2 ? targetsFromLevels.slice(0, 3) : [entry + dir * 2 * Math.abs(entry - stop), entry + dir * 3 * Math.abs(entry - stop)];
    const risk = tradeRisk({ side, entry, stopLoss: stop, takeProfits: targets, leverage: opts.leverage, accountBalance: opts.accountBalance, riskPercent: opts.riskPercent });
    const stopAtr = Math.abs(entry - stop) / atrV;
    const targetAtr = Math.abs(targets[0] - entry) / atrV;
    const history = atrBracketBacktest(candles, { side, stopAtr, targetAtr, horizon: 48 });
    const historySimilar = atrBracketBacktest(candles, { side, stopAtr, targetAtr, horizon: 48, onlySimilar: true });
    const withTrend = (side === "long" && a.score > 0) || (side === "short" && a.score < 0);
    const htfAgrees = higher ? (side === "long" ? higher.score > 0 : higher.score < 0) : null;
    return {
      side,
      entryType: near && !atLevel ? `limit at ${side === "long" ? "support" : "resistance"}` : "near current price",
      entry: px(entry),
      stopLoss: px(stop),
      stopReason: `beyond the next ${side === "long" ? "support" : "resistance"} plus half an ATR`,
      targets: targets.map(px),
      riskReward: risk.targets.map((t) => t.riskReward),
      estimatedLiquidationPrice: risk.estimatedLiquidationPrice,
      sizing: risk.sizing,
      warnings: risk.warnings,
      alignment: { withTimeframeTrend: withTrend, higherTimeframe: higherTf ?? null, higherTimeframeAgrees: htfAgrees },
      pastResults: {
        allBars: { trades: history.trades, winRatePct: history.winRatePct, avgRPerTrade: history.avgRPerTrade, breakevenWinRatePct: history.breakevenWinRatePct },
        similarSetupsOnly: { trades: historySimilar.trades, winRatePct: historySimilar.winRatePct, avgRPerTrade: historySimilar.avgRPerTrade },
      },
    };
  };

  const long = build("long");
  const short = build("short");
  const quality = (p: ReturnType<typeof build>) =>
    (p.alignment.withTimeframeTrend ? 1 : 0) + (p.alignment.higherTimeframeAgrees ? 1 : 0) + ((p.riskReward[0] ?? 0) >= 1.5 ? 1 : 0) + ((p.pastResults.similarSetupsOnly.avgRPerTrade ?? -1) > 0 ? 1 : 0);
  const ql = quality(long), qs = quality(short);
  const conf = higher ? confluence([a, higher]) : confluence([a]);
  return {
    symbol: normalizeSymbol(symbol).linear,
    timeframe: tf,
    dataSource: source,
    price: px(price),
    atr: px(atrV),
    confluence: conf,
    structure: a.structure.structure,
    volatility: a.volatility.regime,
    favoredSide: ql === qs ? "neither clearly (wait for a cleaner setup)" : ql > qs ? "long" : "short",
    checklistScore: { long: `${ql}/4`, short: `${qs}/4` },
    long,
    short,
    disclaimer: "Mechanical plan from levels and ATR, for study. Not a signal; past win rates do not guarantee future results. Decide and place any order yourself.",
  };
}

/** Ranks coins by trend strength on one timeframe, with funding and 24h change from CoinDCX. */
export async function scanMarket(symbols: string[] | undefined, tf: Timeframe = "4h", top = 15) {
  const prices = await coindcxFuturesPrices().catch(() => ({}) as Awaited<ReturnType<typeof coindcxFuturesPrices>>);
  let list = symbols?.length ? symbols : Object.values(prices).filter((p) => p.pair.endsWith("_USDT")).sort((a, b) => b.volume24h - a.volume24h).slice(0, top).map((p) => p.pair);
  if (!list.length) list = ["BTC", "ETH", "SOL", "XRP", "BNB", "DOGE", "ADA", "AVAX", "LINK", "SUI"];
  list = list.slice(0, 25);
  const results: Record<string, unknown>[] = [];
  const errors: string[] = [];
  for (let i = 0; i < list.length; i += 4) {
    const chunk = list.slice(i, i + 4);
    const done = await Promise.allSettled(chunk.map(async (sym) => {
      const s = normalizeSymbol(sym);
      const { candles } = await getCandles(s.base, tf, 300);
      const a = analyzeCandles(candles, tf);
      const p = prices[s.coindcx];
      const sim = similarSetups(candles as Candle[], [6]);
      return {
        symbol: s.linear,
        price: a.close,
        trend: a.trend,
        score: a.score,
        rsi: a.indicators.rsi14,
        structure: a.structure.structure.split(" (")[0],
        volatility: a.volatility.regime.split(" (")[0],
        change24hPct: p ? round(p.changePct24h, 2) : null,
        fundingPct: p ? round(p.fundingRate * 100, 4) : null,
        similarSetupUpPct: sim.forward.next6Bars?.upPct ?? null,
        flags: [...a.divergences, ...a.patterns, ...a.signals.filter((x) => x.includes("volume spike") || x.includes("squeeze") || x.includes("fresh MACD"))],
      };
    }));
    done.forEach((d, j) => (d.status === "fulfilled" ? results.push(d.value) : errors.push(`${chunk[j]}: ${(d.reason as Error).message}`)));
  }
  const sorted = [...results].sort((a, b) => (b.score as number) - (a.score as number));
  return {
    timeframe: tf,
    scanned: results.length,
    strongest: sorted.slice(0, 5),
    weakest: sorted.slice(-5).reverse(),
    all: sorted,
    errors,
    note: "Ranking by indicator score on this timeframe. Strong can mean late; check structure and levels before acting.",
  };
}
