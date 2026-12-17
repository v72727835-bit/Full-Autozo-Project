import { bitcoinDataLast, coinMetrics, type CmRow } from "../sources/coinmetrics.js";
import { normalizeSymbol } from "../lib/symbols.js";
import { px, round, settle } from "../lib/http.js";
import { percentileOf } from "./options.js";

const sumLast = (rows: CmRow[], k: string, n: number) => rows.slice(-n).reduce((a, r) => a + (Number.isFinite(r[k]) ? r[k] : 0), 0);
const avgLast = (rows: CmRow[], k: string, n: number) => {
  const xs = rows.slice(-n).map((r) => r[k]).filter(Number.isFinite);
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN;
};

/** Exchange flows and balance: coins moving onto exchanges are usually for sale, coins leaving are usually held. */
export function exchangeFlowSummary(rows: CmRow[], price: number) {
  const ok = rows.filter((r) => Number.isFinite(r.FlowInExNtv) && Number.isFinite(r.FlowOutExNtv));
  if (ok.length < 31) throw new Error("not enough exchange-flow history");
  const net = (n: number) => round(sumLast(ok, "FlowInExNtv", n) - sumLast(ok, "FlowOutExNtv", n), 1);
  const bal = ok.filter((r) => Number.isFinite(r.SplyExNtv));
  const balNow = bal.length ? bal[bal.length - 1].SplyExNtv : NaN;
  const balCh = (n: number) => (bal.length > n ? round(((balNow - bal[bal.length - 1 - n].SplyExNtv) / bal[bal.length - 1 - n].SplyExNtv) * 100, 2) : null);
  const n7 = net(7), n30 = net(30);
  const nets = ok.map((r) => r.FlowInExNtv - r.FlowOutExNtv);
  const last = ok[ok.length - 1];
  // A single huge day is usually an exchange moving its own wallets or a data relabel, not real buying/selling.
  const abs90 = nets.slice(-90).map(Math.abs).sort((a, b) => a - b);
  const med = abs90[Math.floor(abs90.length / 2)] || 0;
  const limit = Math.max(med * 5, Number.isFinite(balNow) ? balNow * 0.005 : 0);
  const unusual = ok.slice(-30).filter((r) => Math.abs(r.FlowInExNtv - r.FlowOutExNtv) > limit).map((r) => ({ date: new Date(r.time).toISOString().slice(0, 10), netCoins: round(r.FlowInExNtv - r.FlowOutExNtv, 0) }));
  const clean7 = round(ok.slice(-7).map((r) => r.FlowInExNtv - r.FlowOutExNtv).filter((x) => Math.abs(x) <= limit).reduce((a, b) => a + b, 0), 1);
  const use7 = unusual.some((u) => Date.parse(u.date) >= ok[Math.max(0, ok.length - 7)].time) ? clean7 : n7;
  return {
    latestDay: new Date(last.time).toISOString().slice(0, 10),
    netflowLastDayCoins: round(last.FlowInExNtv - last.FlowOutExNtv, 1),
    netflow7dCoins: n7,
    netflow7dUsd: Math.round(n7 * price),
    netflow30dCoins: n30,
    inflow7dCoins: round(sumLast(ok, "FlowInExNtv", 7), 0),
    outflow7dCoins: round(sumLast(ok, "FlowOutExNtv", 7), 0),
    biggestDailyNetflow90d: round(Math.max(...nets.slice(-90).map(Math.abs)), 0),
    exchangeBalanceCoins: Number.isFinite(balNow) ? Math.round(balNow) : null,
    exchangeBalanceChange7dPct: balCh(7),
    exchangeBalanceChange30dPct: balCh(30),
    unusualDays30d: unusual,
    netflow7dExcludingUnusualCoins: clean7,
    read:
      (unusual.length ? `${unusual.length} unusual day(s) in 30 days (largest ${unusual.sort((a, b) => Math.abs(b.netCoins) - Math.abs(a.netCoins))[0].netCoins} coins), likely exchanges moving their own wallets, so they are left out of the read; ` : "") +
      (use7 < 0 ? `net ${Math.abs(use7)} coins left exchanges in 7 days: holders are moving coins into their own wallets, less supply ready to sell (supportive)` : `net ${use7} coins moved onto exchanges in 7 days: more supply available to sell (a headwind)`),
  };
}

export function valuationSummary(rows: CmRow[]) {
  const ok = rows.filter((r) => Number.isFinite(r.CapMVRVCur) && r.CapMVRVCur > 0);
  if (!ok.length) throw new Error("no MVRV data");
  const last = ok[ok.length - 1];
  const mvrv = last.CapMVRVCur;
  const price = Number.isFinite(last.PriceUSD) ? last.PriceUSD : NaN;
  const pct = percentileOf(ok.map((r) => r.CapMVRVCur), mvrv);
  return {
    date: new Date(last.time).toISOString().slice(0, 10),
    mvrv: round(mvrv, 3),
    mvrvPercentile4y: pct,
    realizedPrice: Number.isFinite(price) ? px(price / mvrv) : null,
    read: mvrv < 1 ? "price is below the average cost of all coins (realized price): holders are at a loss on average; historically deep-value / capitulation territory" : mvrv > 3 ? "price is far above holders' average cost: overheated, historically near cycle tops" : mvrv > 2 ? "holders sit on large profits: rising risk of profit-taking" : "holders are moderately in profit: mid-cycle range",
  };
}

export function activitySummary(rows: CmRow[]) {
  const a7 = avgLast(rows, "AdrActCnt", 7), a90 = avgLast(rows, "AdrActCnt", 90);
  const t7 = avgLast(rows, "TxCnt", 7), t90 = avgLast(rows, "TxCnt", 90);
  const h7 = avgLast(rows, "HashRate", 7), h30p = (() => { const xs = rows.slice(-37, -30).map((r) => r.HashRate).filter(Number.isFinite); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN; })();
  const ch = (a: number, b: number) => (Number.isFinite(a) && Number.isFinite(b) && b ? round(((a - b) / b) * 100, 1) : null);
  const addr = ch(a7, a90);
  return {
    activeAddresses7dAvg: Number.isFinite(a7) ? Math.round(a7) : null,
    activeAddressesVs90dPct: addr,
    transactionsVs90dPct: ch(t7, t90),
    hashrateChange30dPct: ch(h7, h30p),
    read: addr === null ? "no data" : addr > 10 ? "network use is picking up: more people moving coins" : addr < -10 ? "network use is fading" : "network use steady",
  };
}

export async function onchainFlows(symbol = "BTC") {
  const s = normalizeSymbol(symbol);
  const asset = s.base === "ETH" ? "eth" : s.base === "BTC" ? "btc" : null;
  if (!asset) throw new Error("On-chain flows are available for BTC and ETH only.");
  const { data, errors } = await settle({
    flows: () => coinMetrics(asset, ["FlowInExNtv", "FlowOutExNtv", "SplyExNtv"], 120),
    value: () => coinMetrics(asset, ["PriceUSD", "CapMVRVCur"], 4 * 365),
    activity: () => coinMetrics(asset, ["AdrActCnt", "TxCnt", "HashRate"], 120),
    sopr: async () => { if (asset !== "btc") throw new Error("bitcoin-data: BTC only"); return bitcoinDataLast("sopr"); },
    nupl: async () => { if (asset !== "btc") throw new Error("bitcoin-data: BTC only"); return bitcoinDataLast("nupl"); },
  });
  const price = data.value?.length ? data.value[data.value.length - 1].PriceUSD : NaN;
  const out: Record<string, unknown> = { symbol: s.base, source: "Coin Metrics community data (daily, newest day may be a first estimate)" };
  const read: string[] = [];
  const tryPart = (k: string, f: () => { read: string } & Record<string, unknown>) => {
    try { const v = f(); out[k] = v; read.push(v.read); } catch (e) { errors.push(`${k}: ${(e as Error).message}`); out[k] = null; }
  };
  if (data.flows) tryPart("exchangeFlows", () => exchangeFlowSummary(data.flows!, price));
  if (data.value) tryPart("valuation", () => valuationSummary(data.value!));
  if (data.activity) tryPart("networkActivity", () => activitySummary(data.activity!));
  if (data.sopr || data.nupl) {
    const so = data.sopr, nu = data.nupl;
    out.holderProfitability = {
      sopr: so ? { value: so.value, date: so.date } : null,
      nupl: nu ? { value: nu.value, date: nu.date } : null,
      delayedDays: 7,
      read: so ? (so.value < 1 ? "coins moved recently were sold at a loss on average (capitulation-style selling)" : "coins moved recently were sold at a profit on average") : "",
    };
    if (so) read.push(`SOPR ${so.value} (${so.date}, free data is ~7 days old): ${(out.holderProfitability as { read: string }).read}.`);
    if (nu) read.push(`NUPL ${nu.value} (${nu.date}): ${nu.value < 0 ? "the market as a whole is in unrealized loss (fear / capitulation zone)" : nu.value > 0.6 ? "large unrealized profit (euphoria zone)" : "moderate unrealized profit"}.`);
  }
  return {
    ...out,
    read,
    errors,
    note: "Long-term-holder supply, exchange reserves by exchange and real-time SOPR need paid Glassnode/CryptoQuant keys, so they are not included. Exchange flows here come from Coin Metrics' free tier and cover the major exchanges it tracks.",
  };
}
