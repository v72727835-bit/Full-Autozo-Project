import { reverseRepo, somaHoldings, treasuryGeneralAccount } from "../sources/fed.js";
import { MACRO_ASSETS, yahooDaily } from "../sources/macro.js";
import { getCandles } from "../sources/market.js";
import { round, settle } from "../lib/http.js";

const DAY = 86_400_000;
/** Value at or just before time t. */
export function valueAt<T extends { time: number }>(rows: T[], t: number, key: keyof T): number | null {
  let v: number | null = null;
  for (const r of rows) if (r.time <= t) v = r[key] as unknown as number;
  return v;
}

/**
 * Net liquidity proxy = Fed securities holdings (SOMA) - Treasury General Account - reverse repo.
 * Rising net liquidity has tended to help bitcoin; falling has tended to weigh on it.
 */
export function netLiquidity(soma: { time: number; totalUsd: number }[], tga: { time: number; balanceUsd: number }[], rrp: { time: number; amountUsd: number }[] | null) {
  const at = (t: number) => {
    const s = valueAt(soma, t, "totalUsd"), g = valueAt(tga, t, "balanceUsd");
    const r = rrp ? valueAt(rrp, t, "amountUsd") ?? 0 : 0;
    return s === null || g === null ? null : s - g - r;
  };
  const now = Math.max(soma[soma.length - 1].time, tga[tga.length - 1].time);
  const cur = at(now);
  const ch = (days: number) => { const p = at(now - days * DAY); return cur !== null && p ? { usd: Math.round(cur - p), pct: round(((cur - p) / p) * 100, 2) } : null; };
  return { asOf: new Date(now).toISOString().slice(0, 10), netLiquidityUsd: cur === null ? null : Math.round(cur), change4w: ch(28), change13w: ch(91) };
}

export async function macroLiquidity(symbol = "BTC") {
  const { data, errors } = await settle({
    soma: () => somaHoldings(),
    tga: () => treasuryGeneralAccount(140),
    rrp: () => reverseRepo(140),
    dxy: () => yahooDaily(MACRO_ASSETS.DXY, "6mo"),
    us10y: () => yahooDaily(MACRO_ASSETS.US10Y, "6mo"),
    btc: async () => (await getCandles(symbol, "1d", 120)).candles,
  });
  const last = <T extends { time: number }>(a?: T[]) => (a?.length ? a[a.length - 1] : undefined);
  const chg = (rows: { time: number; close: number }[] | undefined, days: number) => {
    if (!rows?.length) return null;
    const l = rows[rows.length - 1], p = valueAt(rows, l.time - days * DAY, "close");
    return p ? round(((l.close - p) / p) * 100, 2) : null;
  };
  const nl = data.soma && data.tga ? netLiquidity(data.soma, data.tga, data.rrp ?? null) : null;
  const soma = last(data.soma), tga = last(data.tga), rrp = last(data.rrp);
  const somaCh = data.soma && soma ? (() => { const p = valueAt(data.soma!, soma.time - 91 * DAY, "totalUsd"); return p ? round(((soma.totalUsd - p) / p) * 100, 2) : null; })() : null;
  const tgaCh = data.tga && tga ? (() => { const p = valueAt(data.tga!, tga.time - 28 * DAY, "balanceUsd"); return p ? Math.round(tga.balanceUsd - p) : null; })() : null;
  const btc = data.btc?.map((c) => ({ time: c.time, close: c.close }));
  const read: string[] = [];
  if (nl?.change4w) read.push(`Net dollar liquidity (Fed holdings minus Treasury cash minus reverse repo) ${nl.change4w.usd >= 0 ? "rose" : "fell"} ${Math.abs(round(nl.change4w.usd / 1e9, 0))}B USD in 4 weeks: ${nl.change4w.usd > 50e9 ? "more dollars in the system, a tailwind for crypto" : nl.change4w.usd < -50e9 ? "dollars being drained, a headwind for crypto" : "little change"}.`);
  if (somaCh !== null) read.push(`Fed securities holdings ${somaCh >= 0 ? "up" : "down"} ${Math.abs(somaCh)}% in 13 weeks (${somaCh < -0.5 ? "quantitative tightening still shrinking the balance sheet" : somaCh > 0.5 ? "the Fed is adding securities again" : "balance sheet roughly flat"}).`);
  if (tgaCh !== null) read.push(`Treasury cash account ${tgaCh >= 0 ? "up" : "down"} ${Math.abs(round(tgaCh / 1e9, 0))}B USD in 4 weeks (${tgaCh > 50e9 ? "Treasury pulling money out of markets" : tgaCh < -50e9 ? "Treasury spending money back into markets" : "neutral"}).`);
  const d = chg(data.dxy, 28), y = chg(data.us10y, 28);
  if (d !== null) read.push(`Dollar index ${d >= 0 ? "+" : ""}${d}% in 4 weeks${d > 1.5 ? ": a strong dollar tightens global liquidity" : d < -1.5 ? ": a weaker dollar loosens global liquidity" : ""}.`);
  if (y !== null) read.push(`US 10-year yield ${y >= 0 ? "+" : ""}${y}% in 4 weeks${y > 5 ? ": rising yields compete with risk assets" : y < -5 ? ": falling yields help risk assets" : ""}.`);
  return {
    netLiquidity: nl,
    fedHoldings: soma ? { asOf: new Date(soma.time).toISOString().slice(0, 10), totalUsd: Math.round(soma.totalUsd), change13wPct: somaCh } : null,
    treasuryCash: tga ? { asOf: new Date(tga.time).toISOString().slice(0, 10), balanceUsd: Math.round(tga.balanceUsd), change4wUsd: tgaCh } : null,
    reverseRepo: rrp ? { asOf: new Date(rrp.time).toISOString().slice(0, 10), amountUsd: Math.round(rrp.amountUsd) } : null,
    dollarIndex: { last: last(data.dxy)?.close ?? null, change4wPct: d },
    us10y: { last: last(data.us10y)?.close ?? null, change4wPct: y },
    coin: { change4wPct: chg(btc, 28), change13wPct: chg(btc, 91) },
    read,
    errors,
    note: "Fed holdings are the New York Fed's SOMA securities (weekly), close to but not the whole balance sheet. Treasury cash is from the Daily Treasury Statement. If reverse repo is unavailable it counts as zero.",
  };
}
