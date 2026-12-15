// Calls the new tools on the public endpoint, like Claude's connector does, and prints a short
// summary of each answer (market data only). Run from outside the server.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const url = process.argv[2] || "https://autozo.org/mcp/server";
const c = new Client({ name: "live-check", version: "1" });
await c.connect(new StreamableHTTPClientTransport(new URL(url)));
const call = async (name, args = {}) => {
  const t0 = Date.now();
  try {
    const r = await c.callTool({ name, arguments: args }, undefined, { timeout: 120_000 });
    const text = (r.content || []).map((x) => x.text || "").join("");
    if (r.isError) return { name, ms: Date.now() - t0, error: text.slice(0, 300) };
    return { name, ms: Date.now() - t0, data: JSON.parse(text) };
  } catch (e) { return { name, ms: Date.now() - t0, error: String(e.message || e) }; }
};
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o && k in o).map((k) => [k, o[k]]));
const show = {
  get_signal_score: (d) => pick(d, ["price", "compositeScore", "bias", "probabilityUp24hPct", "confidence", "factorAgreementPct", "dataCoveragePct", "baseRate", "strongestFor", "strongestAgainst", "keyLevels4h", "errors"]),
  get_options_data: (d) => pick(d, ["underlying", "dvol", "putCallRatio", "termStructure", "futuresBasis", "read", "errors"]),
  get_volume_delta: (d) => ({ ...pick(d, ["coinbasePremium", "read", "errors"]), perp24: d.perp?.last24, spot24: d.spot?.last24 }),
  get_aggregated_derivatives: (d) => pick(d, ["price", "venues", "totalOpenInterestUsd", "oiWeightedFunding8hPct", "fundingAvg7dPct", "openInterestChange24hAggregatedPct", "read", "errors"]),
  get_liquidation_heatmap: (d) => ({ ...pick(d, ["price", "withinPct", "nearestMajor", "read", "errors"]), above: d.shortLiquidationsAbove?.slice(0, 3), below: d.longLiquidationsBelow?.slice(0, 3) }),
  get_session_stats: (d) => pick(d, ["nowIST", "currentSession", "nextFourHoursHistorically", "sessions", "read"]),
  get_onchain_liquidity: (d) => ({ ...pick(d, ["read", "errors"]), stables: pick(d.stablecoins, ["totalSupplyUsd", "change7dPct", "change30dPct"]) }),
  get_social_trends: (d) => pick(d, ["coinIsTrending", "community", "crowdMood", "errors"]),
  get_market_report: (d) => ({ summary: d.summary, errors: d.errors, signal: pick(d.signal, ["compositeScore", "bias", "probabilityUp24hPct", "confidence"]) }),
};
const runs = [
  ["get_signal_score", { symbol: "BTC" }], ["get_options_data", { symbol: "BTC" }], ["get_volume_delta", { symbol: "BTC" }],
  ["get_aggregated_derivatives", { symbol: "BTC" }], ["get_liquidation_heatmap", { symbol: "BTC" }], ["get_session_stats", { symbol: "BTC" }],
  ["get_onchain_liquidity", {}], ["get_social_trends", { coin: "BTC" }], ["get_market_report", { symbol: "BTC" }],
];
let failed = 0;
for (const [n, a] of runs) {
  const r = await call(n, a);
  if (r.error) failed++;
  console.log(`\n### ${n} (${r.ms} ms)`);
  console.log(JSON.stringify(r.error ? { error: r.error } : show[n](r.data), null, 1));
}
await c.close();
if (failed) { console.log(`\n${failed} tool(s) failed`); process.exit(1); }
