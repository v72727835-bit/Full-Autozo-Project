/**
 * Prints the swing trend signal and its backtest for the given coins, as used by the
 * "Crypto MCP scalp backtest" workflow. Usage: node dist/cli/trendBacktest.js BTC ETH SOL
 * Read-only: it only downloads public candles. TREND_SOURCE=coindcx skips Binance.
 */
import { trendSignal } from "../analysis/trend.js";
import type { HistorySource } from "../sources/history.js";

const coins = process.argv.slice(2).length ? process.argv.slice(2) : ["BTC"];
const source = (process.env.TREND_SOURCE as HistorySource | undefined) ?? "auto";
const out: Record<string, unknown> = {};
for (const sym of coins) {
  try {
    const r = await trendSignal(sym, { source });
    out[sym] = { source: r.source, candles: r.candles, now: r.now, backtest: r.backtest, lastNDays: r.lastNDays, read: r.read };
  } catch (e) {
    out[sym] = { error: (e as Error).message };
  }
}
console.log(JSON.stringify(out, null, 2));
