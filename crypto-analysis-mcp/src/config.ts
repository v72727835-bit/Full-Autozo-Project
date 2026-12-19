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

const publicMode = bool(process.env.PUBLIC_MODE, false);

export const config = {
  /**
   * Public mode: the HTTP endpoint needs no secret, the CoinDCX account tools are not registered
   * at all and the CoinDCX key is ignored, so no account data can ever be served. Market analysis only.
   */
  publicMode,
  /** Max MCP requests per minute per client IP on the HTTP endpoint (0 = no limit). */
  rateLimitPerMinute: Number(process.env.RATE_LIMIT_PER_MINUTE || 60),
  host: process.env.HOST || "127.0.0.1",
  port: Number(process.env.PORT || 3333),
  /** Secret that protects the HTTP endpoint: /mcp/<secret> or "Authorization: Bearer <secret>". */
  mcpSecret: process.env.MCP_SECRET || "",
  coindcxApiKey: publicMode ? "" : process.env.COINDCX_API_KEY || "",
  coindcxApiSecret: publicMode ? "" : process.env.COINDCX_API_SECRET || "",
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
  /** Reddit refuses most server IPs, so it is off unless asked for. */
  enableReddit: bool(process.env.ENABLE_REDDIT, false),
  /** SoSoValue API key (free account) for spot ETF flows. Read from the server's .env, never logged. */
  sosoApiKey: process.env.SOSO_API_KEY || "",
  /** OpenRouter API key for the optional AI wording of the scalp read. Read from .env, never logged or returned. */
  openrouterApiKey: process.env.OPENROUTER_API_KEY || "",
  /** OpenRouter model id. Empty = pick a free (":free") model automatically. */
  openrouterModel: process.env.OPENROUTER_MODEL || "",
};

export function hasCoinDCXKeys(): boolean {
  if (config.publicMode) return false;
  return Boolean(config.coindcxApiKey && config.coindcxApiSecret);
}
