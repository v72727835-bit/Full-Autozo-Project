import { SourceError, num, qs, request } from "../lib/http.js";

/** Deribit public API (no key): options, futures and the DVOL implied-volatility index. */
const BASE = "https://www.deribit.com/api/v2/public";
const src = "deribit";

async function get<T>(method: string, params: Record<string, string | number | undefined>, ttlMs: number): Promise<T> {
  const r = await request<{ result?: T; error?: { message?: string } }>(`${BASE}/${method}?${qs(params)}`, { source: src, ttlMs, timeoutMs: 20_000 });
  if (r.error || r.result === undefined) throw new SourceError(src, r.error?.message ?? "empty response");
  return r.result;
}

export const DERIBIT_CURRENCIES = ["BTC", "ETH"] as const;
export function deribitCurrency(base: string): "BTC" | "ETH" {
  const b = base.toUpperCase();
  if (b === "BTC" || b === "ETH") return b;
  throw new Error(`Deribit options data exists only for BTC and ETH (asked for ${base}).`);
}

const MONTHS: Record<string, number> = { JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11 };

/** "18DEC26" -> expiry time (Deribit expiries settle at 08:00 UTC). */
export function parseDeribitDate(code: string): number {
  const m = /^(\d{1,2})([A-Z]{3})(\d{2})$/.exec(code);
  if (!m || MONTHS[m[2]] === undefined) return NaN;
  return Date.UTC(2000 + Number(m[3]), MONTHS[m[2]], Number(m[1]), 8);
}

export interface OptionRow {
  instrument: string;
  expiryCode: string;
  expiry: number;
  strike: number;
  type: "call" | "put";
  markIv: number;
  /** Open interest in coins (1 contract = 1 BTC / 1 ETH). */
  openInterest: number;
  /** 24h volume in coins. */
  volume: number;
  underlyingPrice: number;
  markPriceCoin: number;
}

export function parseOptionSummaries(rows: Record<string, unknown>[]): OptionRow[] {
  const out: OptionRow[] = [];
  for (const r of rows) {
    const name = String(r.instrument_name ?? "");
    const m = /^([A-Z]+)-(\w+)-(\d+(?:d\d+)?)-([CP])$/.exec(name);
    if (!m) continue;
    const expiry = parseDeribitDate(m[2]);
    if (!Number.isFinite(expiry)) continue;
    out.push({
      instrument: name,
      expiryCode: m[2],
      expiry,
      strike: num(m[3].replace("d", ".")),
      type: m[4] === "C" ? "call" : "put",
      markIv: num(r.mark_iv),
      openInterest: num(r.open_interest) || 0,
      volume: num(r.volume) || 0,
      underlyingPrice: num(r.underlying_price),
      markPriceCoin: num(r.mark_price),
    });
  }
  return out;
}

export async function deribitOptions(currency: "BTC" | "ETH"): Promise<OptionRow[]> {
  const rows = await get<Record<string, unknown>[]>("get_book_summary_by_currency", { currency, kind: "option" }, 120_000);
  return parseOptionSummaries(rows);
}

export interface FutureRow {
  instrument: string;
  perpetual: boolean;
  expiry: number | null;
  markPrice: number;
  indexPrice: number;
  /** USD notional for BTC/ETH inverse contracts. */
  openInterestUsd: number;
  funding8h: number | null;
  volumeUsd: number;
}

export function parseFutureSummaries(rows: Record<string, unknown>[]): FutureRow[] {
  return rows
    .map((r) => {
      const name = String(r.instrument_name ?? "");
      const perpetual = name.endsWith("-PERPETUAL");
      const code = name.split("-")[1] ?? "";
      const mark = num(r.mark_price);
      const index = num(r.estimated_delivery_price) || num(r.underlying_price) || mark;
      return {
        instrument: name,
        perpetual,
        expiry: perpetual ? null : parseDeribitDate(code),
        markPrice: mark,
        indexPrice: index,
        openInterestUsd: num(r.open_interest) || 0,
        funding8h: perpetual && Number.isFinite(num(r.funding_8h)) ? num(r.funding_8h) : null,
        volumeUsd: num(r.volume_usd) || 0,
      };
    })
    .filter((f) => f.instrument && Number.isFinite(f.markPrice) && !f.instrument.includes("_") && (f.perpetual || Number.isFinite(f.expiry as number)));
}

export async function deribitFutures(currency: "BTC" | "ETH"): Promise<FutureRow[]> {
  const rows = await get<Record<string, unknown>[]>("get_book_summary_by_currency", { currency, kind: "future" }, 60_000);
  return parseFutureSummaries(rows);
}

/** DVOL (Deribit's 30-day implied volatility index), as [time, close] rows. */
export async function deribitDvol(currency: "BTC" | "ETH", resolution: "3600" | "1D", days: number): Promise<{ time: number; value: number }[]> {
  const end = Date.now();
  const start = end - days * 86_400_000;
  const r = await get<{ data: number[][] }>("get_volatility_index_data", { currency, start_timestamp: start, end_timestamp: end, resolution }, resolution === "1D" ? 3_600_000 : 300_000);
  return (r.data ?? []).map((d) => ({ time: num(d[0]), value: num(d[4]) })).filter((d) => Number.isFinite(d.value)).sort((a, b) => a.time - b.time);
}

export interface OptionTrade { time: number; instrument: string; type: "call" | "put"; strike: number; expiry: number; direction: "buy" | "sell"; amount: number; premiumUsd: number; iv: number; block: boolean }

export function parseOptionTrades(rows: Record<string, unknown>[]): OptionTrade[] {
  const out: OptionTrade[] = [];
  for (const t of rows) {
    const name = String(t.instrument_name ?? "");
    const m = /^([A-Z]+)-(\w+)-(\d+(?:d\d+)?)-([CP])$/.exec(name);
    if (!m) continue;
    const amount = num(t.amount), price = num(t.price), index = num(t.index_price);
    out.push({
      time: num(t.timestamp), instrument: name, type: m[4] === "C" ? "call" : "put", strike: num(m[3].replace("d", ".")), expiry: parseDeribitDate(m[2]),
      direction: t.direction === "sell" ? "sell" : "buy", amount, premiumUsd: amount * price * index, iv: num(t.iv), block: Boolean(t.block_trade_id),
    });
  }
  return out;
}

/** Most recent option trades (up to 1000). direction is the taker's side. */
export async function deribitOptionTrades(currency: "BTC" | "ETH"): Promise<OptionTrade[]> {
  const r = await get<{ trades: Record<string, unknown>[] }>("get_last_trades_by_currency", { currency, kind: "option", count: 1000 }, 120_000);
  return parseOptionTrades(r.trades ?? []);
}
