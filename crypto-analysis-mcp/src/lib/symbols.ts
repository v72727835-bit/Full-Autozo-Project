import type { SymbolInfo } from "./types.js";

const QUOTES = ["USDT", "USDC", "USD", "INR"];

/**
 * Accepts "BTC", "btc", "BTCUSDT", "BTC/USDT", "BTC-USDT", "B-BTC_USDT" and returns
 * the symbol in each exchange's format. Perpetual futures quote is USDT unless given.
 */
export function normalizeSymbol(input: string): SymbolInfo {
  let s = input.trim().toUpperCase();
  if (!s) throw new Error("Symbol is empty");
  if (s.startsWith("B-")) s = s.slice(2);
  s = s.replace(/[\s/_:-]/g, "");
  s = s.replace(/PERP$/, "");
  let base = s;
  let quote = "USDT";
  for (const q of QUOTES) {
    if (s.length > q.length && s.endsWith(q)) {
      base = s.slice(0, -q.length);
      quote = q;
      break;
    }
  }
  // Perp markets on all three exchanges are quoted in USDT.
  if (quote === "USD" || quote === "INR") quote = "USDT";
  if (!/^[A-Z0-9]{1,15}$/.test(base)) throw new Error(`Invalid symbol: ${input}`);
  return { base, quote, linear: `${base}${quote}`, coindcx: `B-${base}_${quote}` };
}
