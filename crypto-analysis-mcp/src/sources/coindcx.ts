import { createHmac } from "node:crypto";
import https from "node:https";
import { config, hasCoinDCXKeys } from "../config.js";
import { SourceError, num, qs, request } from "../lib/http.js";
import { aggregateCandles, candleTtl, sortAndDedupe } from "../lib/timeframes.js";
import { TF_MS, type Candle, type Timeframe } from "../lib/types.js";

const PUBLIC = "https://public.coindcx.com";
const API = "https://api.coindcx.com";
const src = "coindcx";

/* ------------------------------------------------------------------ */
/* Public market data                                                  */
/* ------------------------------------------------------------------ */

/**
 * Futures candles. The endpoint natively serves 1, 5, 60 minute and 1D resolutions;
 * other timeframes are built from the nearest lower one.
 */
const NATIVE: Partial<Record<Timeframe, { res: string; from: Timeframe }>> = {
  "1m": { res: "1", from: "1m" },
  "5m": { res: "5", from: "5m" },
  "15m": { res: "5", from: "5m" },
  "30m": { res: "5", from: "5m" },
  "1h": { res: "60", from: "1h" },
  "2h": { res: "60", from: "1h" },
  "4h": { res: "60", from: "1h" },
  "1d": { res: "1D", from: "1d" },
  "1w": { res: "1D", from: "1d" },
};

function parseCandles(rows: Record<string, unknown>[]): Candle[] {
  return sortAndDedupe(
    rows.map((r) => {
      let t = num(r.time);
      if (t < 1e12) t *= 1000; // seconds -> ms
      return { time: t, open: num(r.open), high: num(r.high), low: num(r.low), close: num(r.close), volume: num(r.volume) };
    }),
  );
}

export async function coindcxFuturesCandles(pair: string, tf: Timeframe, limit = 500): Promise<Candle[]> {
  const m = NATIVE[tf]!;
  const factor = TF_MS[tf] / TF_MS[m.from];
  const to = Math.floor(Date.now() / 1000);
  const from = to - Math.ceil(((limit + 2) * factor * TF_MS[m.from]) / 1000);
  const r = await request<{ s?: string; data?: Record<string, unknown>[] }>(
    `${PUBLIC}/market_data/candlesticks?${qs({ pair, from, to, resolution: m.res, pcode: "f" })}`,
    { source: src, ttlMs: candleTtl(tf) },
  );
  if (!r.data || r.s === "no_data" || r.data.length === 0) throw new SourceError(src, `no futures candle data for ${pair} ${tf}`);
  let candles = parseCandles(r.data);
  if (m.from !== tf) candles = aggregateCandles(candles, tf, m.from);
  return candles.slice(-limit);
}

const SPOT_INTERVALS: Partial<Record<Timeframe, string>> = { "1m": "1m", "5m": "5m", "15m": "15m", "30m": "30m", "1h": "1h", "2h": "2h", "4h": "4h", "1d": "1d", "1w": "1w" };

export async function coindcxSpotCandles(pair: string, tf: Timeframe, limit = 500): Promise<Candle[]> {
  const rows = await request<Record<string, unknown>[]>(
    `${PUBLIC}/market_data/candles?${qs({ pair, interval: SPOT_INTERVALS[tf], limit: Math.min(limit, 1000) })}`,
    { source: src, ttlMs: candleTtl(tf) },
  );
  if (!Array.isArray(rows) || rows.length === 0) throw new SourceError(src, `no spot candle data for ${pair} ${tf}`);
  return parseCandles(rows);
}

export interface CoinDCXFuturesPrice {
  pair: string;
  last: number;
  markPrice: number;
  high24h: number;
  low24h: number;
  changePct24h: number;
  volume24h: number;
  fundingRate: number;
  estimatedFundingRate: number;
}

export async function coindcxFuturesPrices(): Promise<Record<string, CoinDCXFuturesPrice>> {
  const r = await request<{ prices?: Record<string, Record<string, unknown>> }>(`${PUBLIC}/market_data/v3/current_prices/futures/rt`, {
    source: src,
    ttlMs: 4_000,
  });
  const out: Record<string, CoinDCXFuturesPrice> = {};
  for (const [pair, p] of Object.entries(r.prices ?? {})) {
    out[pair] = {
      pair,
      last: num(p.ls),
      markPrice: num(p.mp),
      high24h: num(p.h),
      low24h: num(p.l),
      changePct24h: num(p.pc),
      volume24h: num(p.v),
      fundingRate: num(p.fr),
      estimatedFundingRate: num(p.efr),
    };
  }
  return out;
}

export async function coindcxFuturesPrice(pair: string): Promise<CoinDCXFuturesPrice> {
  const all = await coindcxFuturesPrices();
  const p = all[pair];
  if (!p) throw new SourceError(src, `pair ${pair} not found in CoinDCX futures prices`);
  return p;
}

export async function coindcxFuturesOrderbook(pair: string, depth: 10 | 20 | 50 = 50) {
  const r = await request<{ bids?: Record<string, string>; asks?: Record<string, string> }>(
    `${PUBLIC}/market_data/v3/orderbook/${encodeURIComponent(pair)}-futures/${depth}`,
    { source: src, ttlMs: 3_000 },
  );
  const toArr = (o: Record<string, string> = {}) => Object.entries(o).map(([p, q]) => [num(p), num(q)] as [number, number]);
  return {
    bids: toArr(r.bids).sort((a, b) => b[0] - a[0]),
    asks: toArr(r.asks).sort((a, b) => a[0] - b[0]),
  };
}

export async function coindcxActiveInstruments(margin = "USDT"): Promise<string[]> {
  return request<string[]>(
    `${API}/exchange/v1/derivatives/futures/data/active_instruments?${qs({ "margin_currency_short_name[]": margin })}`,
    { source: src, ttlMs: 600_000 },
  );
}

export async function coindcxInstrument(pair: string, margin = "USDT") {
  const r = await request<{ instrument?: Record<string, unknown> }>(
    `${API}/exchange/v1/derivatives/futures/data/instrument?${qs({ pair, margin_currency_short_name: margin })}`,
    { source: src, ttlMs: 600_000 },
  );
  return r.instrument ?? r;
}

/* ------------------------------------------------------------------ */
/* Private, READ-ONLY account data                                     */
/* ------------------------------------------------------------------ */

/**
 * The only private endpoints this server will ever call. Every one of them only reads.
 * Anything not on this list (orders, TP/SL, leverage, margin, transfers) is refused
 * before a request is built, even if a future code change tries to call it.
 */
export const READ_ONLY_ENDPOINTS: ReadonlyArray<readonly [string, string]> = Object.freeze([
  ["GET", "/exchange/v1/derivatives/futures/wallets"],
  ["POST", "/exchange/v1/derivatives/futures/positions"],
  ["POST", "/exchange/v1/derivatives/futures/trades"],
  ["POST", "/exchange/v1/derivatives/futures/positions/transactions"],
  ["POST", "/exchange/v1/users/balances"],
] as const);

export function isAllowedPrivateCall(method: string, path: string): boolean {
  return READ_ONLY_ENDPOINTS.some(([m, p]) => m === method && p === path);
}

export function signBody(body: Record<string, unknown>, secret: string): { json: string; signature: string } {
  const json = JSON.stringify(body);
  return { json, signature: createHmac("sha256", secret).update(json).digest("hex") };
}

/** Low-level transport; uses node:https because some read endpoints are GET with a JSON body. */
type Transport = (opts: { method: string; url: string; headers: Record<string, string>; body: string }) => Promise<{ status: number; text: string }>;

const httpsTransport: Transport = ({ method, url, headers, body }) =>
  new Promise((resolve, reject) => {
    const req = https.request(url, { method, headers: { ...headers, "Content-Length": Buffer.byteLength(body).toString() }, timeout: config.requestTimeoutMs }, (res) => {
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (c) => (data += c));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, text: data }));
    });
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
    req.end(body);
  });

let transport: Transport = httpsTransport;
/** For tests only. */
export function setPrivateTransport(t: Transport | null): void {
  transport = t ?? httpsTransport;
}

async function privateCall<T>(method: "GET" | "POST", path: string, params: Record<string, unknown> = {}): Promise<T> {
  if (!isAllowedPrivateCall(method, path)) {
    throw new SourceError(src, `refused: ${method} ${path} is not a read-only endpoint`);
  }
  if (!hasCoinDCXKeys()) {
    throw new SourceError(src, "account data needs COINDCX_API_KEY and COINDCX_API_SECRET (a READ-ONLY key) in the server's .env");
  }
  const { json, signature } = signBody({ ...params, timestamp: Date.now() }, config.coindcxApiSecret);
  const res = await transport({
    method,
    url: `${API}${path}`,
    headers: { "Content-Type": "application/json", "X-AUTH-APIKEY": config.coindcxApiKey, "X-AUTH-SIGNATURE": signature },
    body: json,
  });
  let parsed: unknown;
  try {
    parsed = JSON.parse(res.text);
  } catch {
    parsed = res.text;
  }
  if (res.status < 200 || res.status >= 300) {
    const msg = typeof parsed === "object" && parsed && "message" in parsed ? String((parsed as { message: unknown }).message) : String(res.text).slice(0, 200);
    throw new SourceError(src, `HTTP ${res.status}: ${msg}`, res.status);
  }
  return parsed as T;
}

export interface FuturesPosition {
  id: string;
  pair: string;
  side: "long" | "short" | "flat";
  quantity: number;
  avgPrice: number;
  markPrice: number;
  liquidationPrice: number;
  leverage: number;
  marginType: string;
  marginCurrency: string;
  lockedMargin: number;
  stopLoss: number | null;
  takeProfit: number | null;
  updatedAt: number;
}

function parsePosition(p: Record<string, unknown>): FuturesPosition {
  const qty = num(p.active_pos);
  const sl = num(p.stop_loss_trigger);
  const tp = num(p.take_profit_trigger);
  return {
    id: String(p.id ?? ""),
    pair: String(p.pair ?? ""),
    side: qty > 0 ? "long" : qty < 0 ? "short" : "flat",
    quantity: Math.abs(qty) || 0,
    avgPrice: num(p.avg_price),
    markPrice: num(p.mark_price),
    liquidationPrice: num(p.liquidation_price),
    leverage: num(p.leverage),
    marginType: String(p.margin_type ?? ""),
    marginCurrency: String(p.margin_currency_short_name ?? ""),
    lockedMargin: num(p.locked_margin),
    stopLoss: Number.isFinite(sl) && sl > 0 ? sl : null,
    takeProfit: Number.isFinite(tp) && tp > 0 ? tp : null,
    updatedAt: num(p.updated_at),
  };
}

export async function coindcxPositions(marginCurrencies = config.coindcxMarginCurrencies): Promise<FuturesPosition[]> {
  const rows = await privateCall<Record<string, unknown>[]>("POST", "/exchange/v1/derivatives/futures/positions", {
    page: "1",
    size: "100",
    margin_currency_short_name: marginCurrencies,
  });
  return (Array.isArray(rows) ? rows : []).map(parsePosition);
}

export async function coindcxFuturesWallets() {
  const rows = await privateCall<Record<string, unknown>[]>("GET", "/exchange/v1/derivatives/futures/wallets");
  return (Array.isArray(rows) ? rows : []).map((w) => ({
    currency: String(w.currency_short_name ?? ""),
    balance: num(w.balance),
    lockedBalance: num(w.locked_balance),
    crossOrderMargin: num(w.cross_order_margin),
    crossUserMargin: num(w.cross_user_margin),
  }));
}

export async function coindcxSpotBalances() {
  const rows = await privateCall<Record<string, unknown>[]>("POST", "/exchange/v1/users/balances");
  return (Array.isArray(rows) ? rows : [])
    .map((b) => ({ currency: String(b.currency ?? ""), balance: num(b.balance), locked: num(b.locked_balance) }))
    .filter((b) => b.balance > 0 || b.locked > 0);
}

export async function coindcxTradeHistory(params: { pair?: string; fromDate?: string; toDate?: string; page?: number; size?: number; marginCurrencies?: string[] }) {
  const body: Record<string, unknown> = {
    page: String(params.page ?? 1),
    size: String(params.size ?? 50),
    margin_currency_short_name: params.marginCurrencies ?? config.coindcxMarginCurrencies,
  };
  if (params.pair) body.pair = params.pair;
  if (params.fromDate) body.from_date = params.fromDate;
  if (params.toDate) body.to_date = params.toDate;
  const rows = await privateCall<Record<string, unknown>[]>("POST", "/exchange/v1/derivatives/futures/trades", body);
  return Array.isArray(rows) ? rows : [];
}

export async function coindcxPnlTransactions(params: { page?: number; size?: number; marginCurrencies?: string[] }) {
  const rows = await privateCall<Record<string, unknown>[]>("POST", "/exchange/v1/derivatives/futures/positions/transactions", {
    stage: "all",
    page: String(params.page ?? 1),
    size: String(params.size ?? 50),
    margin_currency_short_name: params.marginCurrencies ?? config.coindcxMarginCurrencies,
  });
  return Array.isArray(rows) ? rows : [];
}
