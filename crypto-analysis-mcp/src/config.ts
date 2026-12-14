/**
 * Runtime configuration, read from environment variables (see .env.example).
 */
function bool(v: string | undefined, def: boolean): boolean {
  if (v === undefined || v === "") return def;
  return ["1", "true", "yes", "on"].includes(v.toLowerCase());
}

function list(v: string | undefined, def: string[]): string[] {
  if (!v) return def;
  return v.split(",").map((s) => s.trim()).filter(Boolean);
}

export const config = {
  host: process.env.HOST || "127.0.0.1",
  port: Number(process.env.PORT || 3333),
  /** Secret that protects the HTTP endpoint: /mcp/<secret> or "Authorization: Bearer <secret>". */
  mcpSecret: process.env.MCP_SECRET || "",
  coindcxApiKey: process.env.COINDCX_API_KEY || "",
  coindcxApiSecret: process.env.COINDCX_API_SECRET || "",
  /** Margin currencies to read positions for (INR-M and USDT-M futures). */
  coindcxMarginCurrencies: list(process.env.COINDCX_MARGIN_CURRENCIES, ["USDT", "INR"]),
  enableLiquidationStream: bool(process.env.ENABLE_LIQUIDATION_STREAM, true),
  liquidationSymbols: list(process.env.LIQUIDATION_SYMBOLS, ["BTCUSDT", "ETHUSDT", "SOLUSDT", "XRPUSDT", "DOGEUSDT"]),
  defaultSymbol: process.env.DEFAULT_SYMBOL || "BTC",
  requestTimeoutMs: Number(process.env.REQUEST_TIMEOUT_MS || 10000),
  newsFeeds: list(process.env.NEWS_FEEDS, []),
  /** Where "what changed" snapshots are kept. */
  dataDir: process.env.DATA_DIR || "./data",
  enableWhaleStream: bool(process.env.ENABLE_WHALE_STREAM, true),
  whaleMinBtc: Number(process.env.WHALE_MIN_BTC || 100),
};

export function hasCoinDCXKeys(): boolean {
  return Boolean(config.coindcxApiKey && config.coindcxApiSecret);
}
