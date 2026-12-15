import { SourceError, num, request } from "../lib/http.js";

/** Hyperliquid public info API (on-chain perps, no key). */
export interface HyperliquidAsset {
  name: string;
  /** Hourly funding rate (fraction). */
  fundingHourly: number;
  openInterestCoin: number;
  markPrice: number;
  oraclePrice: number;
  dayVolumeUsd: number;
}

export function parseHyperliquid(payload: unknown): HyperliquidAsset[] {
  if (!Array.isArray(payload) || payload.length < 2) throw new SourceError("hyperliquid", "unexpected response");
  const universe = ((payload[0] as { universe?: { name: string }[] }).universe ?? []);
  const ctxs = payload[1] as Record<string, string>[];
  return universe.map((u, i) => {
    const c = ctxs[i] ?? {};
    return { name: u.name, fundingHourly: num(c.funding), openInterestCoin: num(c.openInterest), markPrice: num(c.markPx), oraclePrice: num(c.oraclePx), dayVolumeUsd: num(c.dayNtlVlm) };
  });
}

export async function hyperliquidAsset(base: string): Promise<HyperliquidAsset> {
  const r = await request<unknown>("https://api.hyperliquid.xyz/info", {
    source: "hyperliquid",
    ttlMs: 30_000,
    init: { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "metaAndAssetCtxs" }) },
  });
  const a = parseHyperliquid(r).find((x) => x.name.toUpperCase() === base.toUpperCase());
  if (!a) throw new SourceError("hyperliquid", `${base} not listed`);
  return a;
}
