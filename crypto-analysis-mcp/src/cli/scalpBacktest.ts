/**
 * Prints the scalp model's walk-forward backtest for the given coins/timeframes, as used by the
 * "Crypto MCP scalp backtest" workflow. Usage: node dist/cli/scalpBacktest.js BTC:15m ETH:15m BTC:5m
 * Read-only: it only downloads public candles.
 */
import { scalpBacktest, type ScalpTf } from "../analysis/scalp.js";

const jobs = (process.argv.slice(2).length ? process.argv.slice(2) : ["BTC:15m"]).map((a) => a.split(":") as [string, ScalpTf]);
const out: Record<string, unknown> = {};
for (const [sym, tf] of jobs) {
  const t = Date.now();
  try {
    const r = await scalpBacktest(sym, { timeframe: tf ?? "15m" });
    out[`${sym}:${tf}`] = { ...r, seconds: Math.round((Date.now() - t) / 1000) };
  } catch (e) {
    out[`${sym}:${tf}`] = { error: (e as Error).message };
  }
}
console.log(JSON.stringify(out, null, 2));
