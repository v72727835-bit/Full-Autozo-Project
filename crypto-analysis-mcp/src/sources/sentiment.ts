import { num, qs, request } from "../lib/http.js";

/** Crypto Fear & Greed Index (alternative.me, free, no key). */
export async function fearGreed(limit = 30) {
  const r = await request<{ data?: Record<string, string>[] }>(`https://api.alternative.me/fng/?${qs({ limit })}`, {
    source: "alternative",
    ttlMs: 600_000,
  });
  return (r.data ?? []).map((d) => ({
    value: num(d.value),
    label: d.value_classification,
    time: num(d.timestamp) * 1000,
  }));
}

/** Total crypto market cap and BTC dominance (CoinGecko free API, no key). */
export async function globalMarket() {
  const r = await request<{ data?: Record<string, unknown> }>("https://api.coingecko.com/api/v3/global", {
    source: "coingecko",
    ttlMs: 180_000,
  });
  const d = r.data ?? {};
  const mcap = (d.total_market_cap ?? {}) as Record<string, number>;
  const vol = (d.total_volume ?? {}) as Record<string, number>;
  const dom = (d.market_cap_percentage ?? {}) as Record<string, number>;
  return {
    totalMarketCapUsd: num(mcap.usd),
    totalVolume24hUsd: num(vol.usd),
    marketCapChangePct24h: num(d.market_cap_change_percentage_24h_usd),
    btcDominancePct: num(dom.btc),
    ethDominancePct: num(dom.eth),
    activeCryptocurrencies: num(d.active_cryptocurrencies),
  };
}
