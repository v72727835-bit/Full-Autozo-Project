import { vi } from "vitest";
import type { Candle } from "../src/lib/types.js";

/** Deterministic pseudo-random candles: trend + waves + noise. */
export function makeCandles(n: number, opts: { start?: number; drift?: number; tfMs?: number; startTime?: number; seed?: number } = {}): Candle[] {
  let seed = opts.seed ?? 42;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const tf = opts.tfMs ?? 3_600_000;
  const t0 = opts.startTime ?? Math.floor(Date.now() / tf) * tf - (n - 1) * tf;
  let price = opts.start ?? 60000;
  const out: Candle[] = [];
  for (let i = 0; i < n; i++) {
    const open = price;
    const close = open * (1 + (opts.drift ?? 0.001) + Math.sin(i / 8) * 0.004 + (rnd() - 0.5) * 0.006);
    const high = Math.max(open, close) * (1 + rnd() * 0.003);
    const low = Math.min(open, close) * (1 - rnd() * 0.003);
    out.push({ time: t0 + i * tf, open, high, low, close, volume: 100 + rnd() * 50 });
    price = close;
  }
  return out;
}

export type Route = [RegExp, (url: string) => unknown];

/** Replaces global fetch with a router that serves fixtures by URL pattern. */
export function mockFetch(routes: Route[]) {
  const calls: string[] = [];
  const fn = vi.fn(async (input: string | URL | Request) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push(url);
    for (const [re, handler] of routes) {
      if (re.test(url)) {
        const body = handler(url);
        const text = typeof body === "string" ? body : JSON.stringify(body);
        return new Response(text, { status: 200, headers: { "content-type": typeof body === "string" ? "text/xml" : "application/json" } });
      }
    }
    return new Response(JSON.stringify({ msg: "blocked in test" }), { status: 451 });
  });
  vi.stubGlobal("fetch", fn);
  return calls;
}
