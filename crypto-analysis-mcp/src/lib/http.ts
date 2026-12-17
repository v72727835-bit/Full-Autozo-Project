import { config } from "../config.js";
import { cached } from "./cache.js";

export class SourceError extends Error {
  constructor(
    public readonly source: string,
    message: string,
    public readonly status?: number,
  ) {
    super(`${source}: ${message}`);
    this.name = "SourceError";
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Spaces requests to one API so we stay well under its published rate limit. */
class Limiter {
  private nextAt = 0;
  private blockedUntil = 0;
  constructor(private readonly minIntervalMs: number) {}
  async take(): Promise<void> {
    const now = Date.now();
    const at = Math.max(now, this.nextAt, this.blockedUntil);
    this.nextAt = at + this.minIntervalMs;
    if (at > now) await sleep(at - now);
  }
  backoff(ms: number): void {
    this.blockedUntil = Math.max(this.blockedUntil, Date.now() + ms);
  }
}

/**
 * Minimum spacing per source. Published limits (approx.): Binance futures 2400 weight/min,
 * Bybit 600 req/5s per IP, CoinDCX ~ few req/s on public market data, CoinGecko free ~30/min,
 * alternative.me ~60/min. We stay far below all of them.
 */
const LIMITS: Record<string, number> = {
  binance: 120,
  bybit: 120,
  coindcx: 250,
  coingecko: 2500,
  alternative: 1500,
  news: 300,
  calendar: 5000,
  yahoo: 1000,
  reddit: 2000,
  announcements: 500,
  deribit: 150,
  okx: 150,
  hyperliquid: 300,
  coinbase: 200,
  defillama: 2000,
  mempool: 500,
  coinmetrics: 1200,
  bitcoindata: 3000,
  fed: 1000,
  treasury: 1000,
  nyfed: 1000,
  kraken: 1000,
  research: 500,
  sosovalue: 1000,
};
const limiters = new Map<string, Limiter>();
function limiter(source: string): Limiter {
  let l = limiters.get(source);
  if (!l) {
    l = new Limiter(LIMITS[source] ?? 300);
    limiters.set(source, l);
  }
  return l;
}

export interface RequestOptions {
  source: string;
  /** Cache time; 0 disables caching. */
  ttlMs?: number;
  retries?: number;
  timeoutMs?: number;
  init?: RequestInit;
  as?: "json" | "text";
}

async function doFetch(url: string, opts: RequestOptions): Promise<unknown> {
  const retries = opts.retries ?? 2;
  const lim = limiter(opts.source);
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    await lim.take();
    let res: Response;
    try {
      res = await fetch(url, {
        ...opts.init,
        headers: { "User-Agent": "crypto-analysis-mcp/1.0", Accept: "application/json, text/xml, */*", ...(opts.init?.headers || {}) },
        signal: AbortSignal.timeout(opts.timeoutMs ?? config.requestTimeoutMs),
      });
    } catch (err) {
      lastErr = new SourceError(opts.source, `network error: ${(err as Error).message}`);
      await sleep(400 * 2 ** attempt);
      continue;
    }
    if (res.status === 429 || res.status === 418) {
      const ra = Number(res.headers.get("retry-after")) || 2 ** attempt;
      lim.backoff(ra * 1000);
      lastErr = new SourceError(opts.source, `rate limited (HTTP ${res.status})`, res.status);
      continue;
    }
    if (res.status >= 500) {
      lastErr = new SourceError(opts.source, `server error HTTP ${res.status}`, res.status);
      await sleep(500 * 2 ** attempt);
      continue;
    }
    if (!res.ok) {
      const body = (await res.text().catch(() => "")).slice(0, 300);
      const hint = res.status === 451 || res.status === 403 ? " (this exchange may block the server's country/IP)" : "";
      throw new SourceError(opts.source, `HTTP ${res.status}${hint} ${body}`.trim(), res.status);
    }
    if (opts.as === "text") return res.text();
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      throw new SourceError(opts.source, `invalid JSON: ${text.slice(0, 200)}`);
    }
  }
  throw lastErr instanceof Error ? lastErr : new SourceError(opts.source, "request failed");
}

export async function request<T = unknown>(url: string, opts: RequestOptions): Promise<T> {
  const ttl = opts.ttlMs ?? 0;
  const method = opts.init?.method ?? "GET";
  if (method !== "GET" || ttl <= 0) return (await doFetch(url, opts)) as T;
  return (await cached(`${opts.as ?? "json"}:${url}`, ttl, () => doFetch(url, opts))) as T;
}

export function num(v: unknown): number {
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : NaN;
}

export function qs(params: Record<string, string | number | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) p.set(k, String(v));
  return p.toString();
}

/** Runs tasks in parallel and returns results plus readable errors, never throwing. */
export async function settle<T extends Record<string, () => Promise<unknown>>>(
  tasks: T,
): Promise<{ data: { [K in keyof T]?: Awaited<ReturnType<T[K]>> }; errors: string[] }> {
  const keys = Object.keys(tasks) as (keyof T)[];
  const results = await Promise.allSettled(keys.map((k) => tasks[k]()));
  const data: { [K in keyof T]?: Awaited<ReturnType<T[K]>> } = {};
  const errors: string[] = [];
  results.forEach((r, i) => {
    const k = keys[i];
    if (r.status === "fulfilled") data[k] = r.value as Awaited<ReturnType<T[typeof k]>>;
    else errors.push(`${String(k)}: ${(r.reason as Error)?.message ?? String(r.reason)}`);
  });
  return { data, errors };
}

export function round(n: number, digits = 2): number {
  if (!Number.isFinite(n)) return n;
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

/** Rounds a price sensibly for its magnitude. */
export function px(n: number): number {
  if (!Number.isFinite(n)) return n;
  const a = Math.abs(n);
  const d = a >= 1000 ? 2 : a >= 1 ? 4 : a >= 0.01 ? 6 : 8;
  return round(n, d);
}
