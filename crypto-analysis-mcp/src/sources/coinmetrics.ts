import { SourceError, num, qs, request } from "../lib/http.js";

/** Coin Metrics community API (free, no key): daily on-chain metrics. Some metrics need a paid key; those are not requested. */
const BASE = "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics";

export type CmRow = { time: number } & Record<string, number>;

export function parseCoinMetrics(payload: { data?: Record<string, string>[] }, metrics: string[]): CmRow[] {
  return (payload.data ?? [])
    .map((d) => {
      const row: CmRow = { time: Date.parse(d.time) } as CmRow;
      for (const m of metrics) row[m] = num(d[m]);
      return row;
    })
    .filter((r) => Number.isFinite(r.time))
    .sort((a, b) => a.time - b.time);
}

export async function coinMetrics(asset: "btc" | "eth", metrics: string[], days: number): Promise<CmRow[]> {
  const start = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const r = await request<{ data?: Record<string, string>[]; error?: { message?: string } }>(
    `${BASE}?${qs({ assets: asset, metrics: metrics.join(","), frequency: "1d", start_time: start, page_size: 10000 })}`,
    { source: "coinmetrics", ttlMs: 3_600_000, timeoutMs: 20_000 },
  );
  if (r.error) throw new SourceError("coinmetrics", r.error.message ?? "error");
  return parseCoinMetrics(r, metrics);
}

/** SOPR / NUPL / MVRV from bitcoin-data.com's free tier. The free tier is delayed by about 7 days. */
export async function bitcoinDataLast(metric: "sopr" | "nupl" | "mvrv") {
  const r = await request<Record<string, unknown>>(`https://bitcoin-data.com/v1/${metric}/last`, { source: "bitcoindata", ttlMs: 6 * 3_600_000, retries: 0 });
  const v = num(r[metric]);
  if (!Number.isFinite(v)) throw new SourceError("bitcoindata", `no ${metric}`);
  return { value: v, date: String(r.d ?? ""), delayed: Boolean(r.delayed) };
}
