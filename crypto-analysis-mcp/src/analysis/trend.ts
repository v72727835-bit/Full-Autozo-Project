import { ema } from "./indicators.js";
import { DEFAULT_COSTS, type Costs } from "./scalpModel.js";
import { closedOnly, getHistory, type HistCandle, type HistorySource } from "../sources/history.js";
import { cached } from "../lib/cache.js";
import { normalizeSymbol } from "../lib/symbols.js";
import { px, round } from "../lib/http.js";

/**
 * Swing trend signal: EMA 50 vs EMA 200 on 4h candles, computed on 1h candles as EMA 200 vs
 * EMA 800 (same time span, reacts within the hour). Long while the fast EMA is above the slow
 * one, short while below, always in the market. A fixed, textbook rule chosen before testing:
 * nothing is fitted, so the backtest below is not tuned to the data it is scored on.
 *
 * Why this exists: on 2.3 years of 1h data (Sep 2024 - Dec 2026) the short-term scalp model's
 * direction calls were right ~52% of the time but the average move per call was far smaller
 * than the fees. This trend rule wins only ~1 trade in 3, but the winners are ~3x the losers;
 * it beat buy-and-hold on BTC, ETH, SOL, DOGE and XRP both before and after 1 Jul 2026.
 */
export const TREND_RULE = { fast: 200, slow: 800, timeframe: "1h", label: "EMA 50 / EMA 200 on 4h (EMA 200 / 800 on 1h)", donchianBars: 480 } as const;

export type Side = 1 | -1 | 0;

/** Position per bar: 1 long, -1 short, 0 before the slow EMA has enough history. Uses data up to the bar only. */
export function trendSides(c: HistCandle[], fast: number = TREND_RULE.fast, slow: number = TREND_RULE.slow): Side[] {
  const closes = c.map((x) => x.close);
  const f = ema(closes, fast), s = ema(closes, slow);
  return c.map((_, i) => {
    const F = f[i], S = s[i];
    if (i < slow || F === null || S === null) return 0;
    return F > S ? 1 : -1;
  });
}

export interface TrendTrade {
  side: "long" | "short";
  entryTime: number;
  entryPrice: number;
  exitTime: number | null;
  exitPrice: number;
  /** % of price after fees and slippage on both sides (no leverage). */
  netPct: number;
  bars: number;
  open: boolean;
}

export interface TrendStats {
  trades: number;
  wins: number;
  winRatePct: number | null;
  avgWinPct: number | null;
  avgLossPct: number | null;
  /** Average win divided by average loss. */
  payoff: number | null;
  avgTradePct: number | null;
  profitFactor: number | null;
  maxLosingStreak: number;
  avgHoldDays: number | null;
}

export function trendStats(trades: TrendTrade[], barMs = 3_600_000): TrendStats {
  const n = trades.length;
  const w = trades.filter((t) => t.netPct > 0), l = trades.filter((t) => t.netPct <= 0);
  const sum = (a: TrendTrade[]) => a.reduce((s, t) => s + t.netPct, 0);
  let streak = 0, maxStreak = 0;
  for (const t of trades) { streak = t.netPct <= 0 ? streak + 1 : 0; maxStreak = Math.max(maxStreak, streak); }
  const avgW = w.length ? sum(w) / w.length : null, avgL = l.length ? sum(l) / l.length : null;
  return {
    trades: n,
    wins: w.length,
    winRatePct: n ? round((w.length / n) * 100, 1) : null,
    avgWinPct: avgW === null ? null : round(avgW, 2),
    avgLossPct: avgL === null ? null : round(avgL, 2),
    payoff: avgW !== null && avgL !== null && avgL < 0 ? round(avgW / -avgL, 2) : null,
    avgTradePct: n ? round(sum(trades) / n, 2) : null,
    profitFactor: l.length && sum(l) < 0 ? round(sum(w) / -sum(l), 2) : w.length ? 99 : null,
    maxLosingStreak: maxStreak,
    avgHoldDays: n ? round(trades.reduce((s, t) => s + t.bars, 0) / n / (86_400_000 / barMs), 1) : null,
  };
}

export interface TrendBacktest {
  from: number;
  to: number;
  closedTrades: TrendStats;
  longs: TrendStats;
  shorts: TrendStats;
  /** Compounded, 1x, after costs, open trade marked at the last close. */
  strategyReturnPct: number;
  buyHoldReturnPct: number;
  /** Worst peak-to-trough fall of the strategy's equity, 1x. */
  maxDrawdownPct: number;
  /** Bars spent long / short. */
  timeLongPct: number;
  trades: TrendTrade[];
}

/**
 * Simulates the rule from bar `from` to the end: switch sides at the close of the bar where the
 * EMAs cross, paying fee + slippage per side. Funding payments are not included.
 */
export function trendBacktest(c: HistCandle[], sides: Side[], from = 0, costs: Costs = DEFAULT_COSTS): TrendBacktest {
  const side1 = (costs.feePctPerSide + costs.slippagePctPerSide) / 100;
  const start = Math.max(1, from);
  let pos: Side = 0, entryIdx = -1, eq = 1, peak = 1, maxDd = 0, bh = 1, longBars = 0, shortBars = 0;
  const trades: TrendTrade[] = [];
  const close = (i: number, open: boolean) => {
    const dir = pos === 1 ? 1 : -1;
    const entry = c[entryIdx].close, exit = c[i].close;
    trades.push({
      side: pos === 1 ? "long" : "short", entryTime: c[entryIdx].time, entryPrice: entry, exitTime: open ? null : c[i].time, exitPrice: exit,
      netPct: round(((exit - entry) * dir / entry) * 100 - (open ? 1 : 2) * side1 * 100, 3), bars: i - entryIdx, open,
    });
  };
  for (let i = start; i < c.length; i++) {
    const r = c[i].close / c[i - 1].close - 1;
    if (pos !== 0) eq *= 1 + pos * r;
    if (pos === 1) longBars++; else if (pos === -1) shortBars++;
    bh *= 1 + r;
    const s = sides[i];
    if (s !== pos) {
      if (pos !== 0) { close(i, false); eq *= 1 - side1; }
      if (s !== 0) { eq *= 1 - side1; entryIdx = i; }
      pos = s;
    }
    peak = Math.max(peak, eq);
    maxDd = Math.min(maxDd, eq / peak - 1);
  }
  if (pos !== 0 && entryIdx >= 0 && entryIdx < c.length - 1) close(c.length - 1, true);
  const closed = trades.filter((t) => !t.open);
  const barMs = c.length > 1 ? c[1].time - c[0].time : 3_600_000;
  const held = longBars + shortBars;
  return {
    from: c[start]?.time ?? 0,
    to: c[c.length - 1]?.time ?? 0,
    closedTrades: trendStats(closed, barMs),
    longs: trendStats(closed.filter((t) => t.side === "long"), barMs),
    shorts: trendStats(closed.filter((t) => t.side === "short"), barMs),
    strategyReturnPct: round((eq - 1) * 100, 1),
    buyHoldReturnPct: round((bh - 1) * 100, 1),
    maxDrawdownPct: round(maxDd * 100, 1),
    timeLongPct: held ? round((longBars / held) * 100, 1) : 0,
    trades,
  };
}

/** 20-day high/low breakout state (480 1h bars), shown as a second opinion next to the EMA rule. */
export function donchianState(c: HistCandle[], bars: number = TREND_RULE.donchianBars) {
  let state: Side = 0, since = -1;
  for (let i = bars; i < c.length; i++) {
    let hi = -Infinity, lo = Infinity;
    for (let k = i - bars; k < i; k++) { hi = Math.max(hi, c[k].high); lo = Math.min(lo, c[k].low); }
    const s: Side = c[i].close > hi ? 1 : c[i].close < lo ? -1 : state;
    if (s !== state) { state = s; since = i; }
  }
  const win = c.slice(-bars);
  return {
    side: state === 1 ? "long" : state === -1 ? "short" : "none yet",
    sinceTime: since >= 0 ? c[since].time : null,
    high20d: win.length ? Math.max(...win.map((k) => k.high)) : null,
    low20d: win.length ? Math.min(...win.map((k) => k.low)) : null,
  };
}

const ist = (t: number | null) => (t ? new Date(t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : null);
const day = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Pure part of trendSignal, for tests and the CLI. */
export function buildTrendSignal(c: HistCandle[], costs: Costs = DEFAULT_COSTS, recentDays = 180) {
  const sides = trendSides(c);
  const last = c.length - 1;
  const closes = c.map((x) => x.close);
  const f = ema(closes, TREND_RULE.fast), s = ema(closes, TREND_RULE.slow);
  const side = sides[last];
  let flip = last;
  while (flip > 0 && sides[flip - 1] === side) flip--;
  const full = trendBacktest(c, sides, TREND_RULE.slow, costs);
  const recentFrom = Math.max(TREND_RULE.slow, c.findIndex((x) => x.time >= c[last].time - recentDays * 86_400_000));
  const recent = trendBacktest(c, sides, recentFrom, costs);
  const F = f[last] as number, S = s[last] as number;
  const entry = c[flip].close;
  const movePct = side === 0 ? 0 : (((c[last].close - entry) / entry) * 100) * side;
  const don = donchianState(c);
  const sideName = side === 1 ? "LONG" : side === -1 ? "SHORT" : "NOT ENOUGH DATA";
  const agree = (side === 1 && don.side === "long") || (side === -1 && don.side === "short");
  const read = [
    side === 0
      ? `Not enough history for the trend rule yet (needs ${TREND_RULE.slow} 1h candles).`
      : `Trend is ${sideName} since ${ist(c[flip].time)} IST at ${px(entry)} (${round(movePct, 2)}% ${movePct >= 0 ? "in favour" : "against"} so far). It flips when EMA 50 crosses EMA 200 on 4h; the gap now is ${round(((F - S) / S) * 100, 2)}%.`,
    `20-day breakout check: ${don.side}${agree ? " (agrees)" : " (does not agree; trend is weaker)"}.`,
    `Backtest ${day(full.from)} to ${day(full.to)}: ${full.closedTrades.trades} closed trades, ${full.closedTrades.winRatePct}% winners, average win ${full.closedTrades.avgWinPct}% vs average loss ${full.closedTrades.avgLossPct}%, profit factor ${full.closedTrades.profitFactor}. Strategy ${full.strategyReturnPct}% vs buy-and-hold ${full.buyHoldReturnPct}% (1x, after fees, funding not included), worst drawdown ${full.maxDrawdownPct}%.`,
    `Last ${recentDays} days: strategy ${recent.strategyReturnPct}% vs buy-and-hold ${recent.buyHoldReturnPct}%, ${recent.closedTrades.trades} closed trades.`,
    "Most trades lose small and a few big trends pay for them, so expect long losing streaks. Win rate is not the measure here; average win vs loss is.",
    `Drawdowns of ${Math.abs(full.maxDrawdownPct)}% at 1x mean high leverage would have been wiped out. Use low leverage (1-2x) and a hard stop if you trade it.`,
  ];
  return {
    rule: TREND_RULE.label,
    fittedToData: false,
    now: {
      side: sideName,
      since: ist(c[flip].time),
      entryPrice: px(entry),
      lastClose: px(c[last].close),
      moveSinceFlipPct: round(movePct, 2),
      daysInTrend: round((c[last].time - c[flip].time) / 86_400_000, 1),
      ema50on4h: px(F),
      ema200on4h: px(S),
      emaGapPct: round(((F - S) / S) * 100, 2),
      donchian20d: { side: don.side, since: ist(don.sinceTime), high: don.high20d === null ? null : px(don.high20d), low: don.low20d === null ? null : px(don.low20d), agrees: agree },
    },
    backtest: { ...stripTrades(full), lastTrades: full.trades.slice(-8).map(fmtTrade) },
    lastNDays: { days: recentDays, ...stripTrades(recent) },
    read,
  };
}

const stripTrades = ({ trades: _t, from, to, ...rest }: TrendBacktest) => ({ from: day(from), to: day(to), ...rest });
const fmtTrade = (t: TrendTrade) => ({ side: t.side, entry: ist(t.entryTime), entryPrice: px(t.entryPrice), exit: t.open ? "open" : ist(t.exitTime), exitPrice: px(t.exitPrice), netPct: round(t.netPct, 2), days: round(t.bars / 24, 1) });

export interface TrendOptions {
  costs?: Costs;
  source?: HistorySource;
  bars?: number;
}

/** Live trend signal on up to ~2.3 years of 1h candles (Binance futures, else CoinDCX). Cached 15 minutes. */
export async function trendSignal(symbol: string, opts: TrendOptions = {}) {
  const s = normalizeSymbol(symbol);
  const costs = opts.costs ?? DEFAULT_COSTS;
  const bars = opts.bars ?? 20_000;
  return cached(`trend:${s.linear}:${bars}:${costs.feePctPerSide}:${costs.slippagePctPerSide}:${opts.source ?? "auto"}`, 15 * 60_000, async () => {
    const hist = await getHistory(symbol, "1h", bars, opts.source ?? "auto");
    const c = closedOnly(hist.candles, "1h");
    return { symbol: s.linear, source: hist.source, candles: c.length, costs, ...buildTrendSignal(c, costs) };
  });
}
