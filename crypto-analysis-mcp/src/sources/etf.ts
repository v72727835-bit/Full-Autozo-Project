import { config } from "../config.js";
import { SourceError, num, qs, request, round } from "../lib/http.js";
import { coinMetrics } from "./coinmetrics.js";

/**
 * Daily net flows of the US spot Bitcoin ETFs, in US$ millions (positive = money in).
 * Source 0: SoSoValue's API (all US spot BTC ETFs, needs a free key in SOSO_API_KEY).
 * Source 1: Farside Investors' public table (all funds incl. Fidelity; it sits behind Cloudflare,
 * which may refuse servers). Source 2: Coin Metrics' free API, issuer-level net flows (no Fidelity).
 */
export interface EtfFlowDay {
  date: string;
  totalUsdM: number;
  funds: Record<string, number>;
}

const MONTHS: Record<string, string> = { jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12" };

function cellText(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}

/** "(12.3)" -> -12.3, "-" or "" -> 0, "1,234.5" -> 1234.5 */
export function farsideNumber(s: string): number | null {
  const t = s.replace(/,/g, "").trim();
  if (t === "" || t === "-" || t === "–") return 0;
  const neg = /^\(.*\)$/.test(t);
  const v = Number(t.replace(/[()]/g, ""));
  return Number.isFinite(v) ? (neg ? -v : v) : null;
}

export function parseFarside(html: string): EtfFlowDay[] {
  const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) => [...m[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => cellText(c[1])));
  const header = rows.find((r) => r.includes("IBIT") && r.some((c) => /^total$/i.test(c)));
  if (!header) throw new SourceError("farside", "flow table not found (page layout changed or blocked)");
  const totalIdx = header.findIndex((c) => /^total$/i.test(c));
  const out: EtfFlowDay[] = [];
  for (const r of rows) {
    const d = r[0]?.match(/^(\d{1,2}) ([A-Za-z]{3}) (\d{4})$/);
    if (!d) continue;
    const funds: Record<string, number> = {};
    for (let i = 1; i < header.length && i < r.length; i++) {
      if (i === totalIdx || !header[i]) continue;
      const v = farsideNumber(r[i]);
      if (v !== null) funds[header[i]] = v;
    }
    const total = farsideNumber(r[totalIdx] ?? "");
    // A day the table lists but has not filled in yet shows blanks for every fund.
    if (total === null || r.slice(1).every((c) => c.trim() === "")) continue;
    out.push({ date: `${d[3]}-${MONTHS[d[2].toLowerCase()]}-${d[1].padStart(2, "0")}`, totalUsdM: total, funds });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

async function farsideFlows(): Promise<EtfFlowDay[]> {
  const html = await request<string>("https://farside.co.uk/bitcoin-etf-flow-all-data/", {
    source: "farside",
    ttlMs: 1_800_000,
    retries: 0,
    as: "text",
    init: { headers: { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36", Accept: "text/html" } },
  });
  return parseFarside(html);
}

/** SoSoValue rows (newest first, USD) -> oldest-first days in US$ millions. Rows not yet settled (null) are skipped. */
export function parseSosoSummary(body: unknown): EtfFlowDay[] {
  const env = body as { code?: number; message?: string; msg?: string; data?: unknown };
  if (env && !Array.isArray(body) && env.code !== undefined && env.code !== 0) throw new SourceError("sosovalue", `error ${env.code}: ${env.message ?? env.msg ?? ""}`.trim());
  const rows = Array.isArray(body) ? body : Array.isArray(env?.data) ? env.data : (env?.data as { list?: unknown[] } | undefined)?.list;
  if (!Array.isArray(rows)) throw new SourceError("sosovalue", "unexpected response");
  return (rows as Record<string, unknown>[])
    .filter((r) => r.total_net_inflow !== null && r.total_net_inflow !== undefined && Number.isFinite(num(r.total_net_inflow)) && /^\d{4}-\d{2}-\d{2}$/.test(String(r.date)))
    .map((r) => ({ date: String(r.date), totalUsdM: round(num(r.total_net_inflow) / 1e6, 1), funds: {} }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

async function sosoFlows(): Promise<EtfFlowDay[]> {
  const body = await request<unknown>(`https://openapi.sosovalue.com/openapi/v1/etfs/summary-history?${qs({ symbol: "BTC", country_code: "US", limit: 40 })}`, {
    source: "sosovalue",
    ttlMs: 1_800_000,
    retries: 1,
    init: { headers: { "x-soso-api-key": config.sosoApiKey } },
  });
  return parseSosoSummary(body);
}

/** US spot Bitcoin ETFs that SoSoValue tracks one by one. */
export const SOSO_BTC_ETFS = ["IBIT", "FBTC", "GBTC", "BTC", "TBIT", "BITB", "HODL", "BRRR", "EZBC", "BTCO", "BTCW"];

export interface EtfFundSnapshot {
  ticker: string;
  date: string;
  netInflowUsdM: number | null;
  netAssetsUsdM: number | null;
  cumInflowUsdM: number | null;
}

function sosoDate(v: unknown): string | null {
  if (typeof v === "number" && Number.isFinite(v)) return new Date(v < 1e12 ? v * 1000 : v).toISOString().slice(0, 10);
  const t = String(v ?? "");
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
  if (/^\d{10,13}$/.test(t)) return sosoDate(Number(t));
  return null;
}

const usdM = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(num(v)) ? null : round(num(v) / 1e6, 1));

/** One fund's SoSoValue market snapshot (envelope {code, message, data}) -> US$ millions. */
export function parseSosoFundSnapshot(ticker: string, body: unknown): EtfFundSnapshot {
  const env = body as { code?: number; message?: string; msg?: string; data?: unknown };
  if (env && env.code !== undefined && env.code !== 0) throw new SourceError("sosovalue", `${ticker}: error ${env.code}: ${env.message ?? env.msg ?? ""}`.trim());
  const raw = env && typeof env === "object" && "data" in env ? env.data : body;
  const row = (Array.isArray(raw) ? raw[0] : raw) as Record<string, unknown> | undefined;
  const date = row ? sosoDate(row.date) : null;
  if (!row || !date) throw new SourceError("sosovalue", `${ticker}: unexpected snapshot`);
  return { ticker: String(row.ticker ?? ticker), date, netInflowUsdM: usdM(row.net_inflow), netAssetsUsdM: usdM(row.net_assets), cumInflowUsdM: usdM(row.cum_inflow) };
}

/** Latest settled day for each fund. Funds that fail are listed in errors; the rest still come back. */
export async function sosoFundSnapshots(): Promise<{ funds: EtfFundSnapshot[]; errors: string[] }> {
  const errors: string[] = [];
  const results = await Promise.all(
    SOSO_BTC_ETFS.map(async (t) => {
      try {
        const body = await request<unknown>(`https://openapi.sosovalue.com/openapi/v1/etfs/${t}/market-snapshot`, {
          source: "sosovalue",
          ttlMs: 3_600_000,
          retries: 0,
          init: { headers: { "x-soso-api-key": config.sosoApiKey } },
        });
        return parseSosoFundSnapshot(t, body);
      } catch (e) {
        const msg = (e as Error).message;
        errors.push(msg.includes(t) ? msg : `${msg} (${t})`);
        return null;
      }
    }),
  );
  const funds = results.filter((r): r is EtfFundSnapshot => r !== null).sort((a, b) => Math.abs(b.netInflowUsdM ?? 0) - Math.abs(a.netInflowUsdM ?? 0));
  return { funds, errors };
}

function nextDay(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

/**
 * Funds whose flow belongs to the latest total's day. SoSoValue sometimes dates a fund (seen with FBTC)
 * one day after the total it is part of. A fund dated the next day is counted only when the total has no
 * row for that day yet and adding those funds brings the sum closer to the total, within 2% or US$1M.
 */
export function alignFundsToDay(funds: EtfFundSnapshot[], day: EtfFlowDay): EtfFundSnapshot[] {
  const valid = funds.filter((p) => p.netInflowUsdM !== null);
  const same = valid.filter((p) => p.date === day.date);
  const later = valid.filter((p) => p.date === nextDay(day.date));
  if (!later.length) return same;
  const sum = (xs: EtfFundSnapshot[]) => xs.reduce((s, p) => s + (p.netInflowUsdM as number), 0);
  const gapSame = Math.abs(day.totalUsdM - sum(same));
  const gapBoth = Math.abs(day.totalUsdM - sum(same) - sum(later));
  const close = gapBoth <= Math.max(1, Math.abs(day.totalUsdM) * 0.02);
  return gapBoth < gapSame && close ? [...same, ...later] : same;
}

export const CM_ISSUERS: Record<string, string> = { BLK: "BlackRock (IBIT)", GSC: "Grayscale (GBTC + BTC)", ARK: "Ark (ARKB)", BWS: "Bitwise (BITB)", INV: "Invesco (BTCO)", TMP: "Franklin (EZBC)", VAN: "VanEck (HODL)", VLK: "Valkyrie (BRRR)", WDT: "WisdomTree (BTCW)" };

async function coinMetricsFlows(days: number): Promise<EtfFlowDay[]> {
  const metrics = Object.keys(CM_ISSUERS).map((k) => `FlowNet${k}USD`);
  const rows = await coinMetrics("btc", metrics, days + 5);
  return rows
    .map((r) => {
      const funds: Record<string, number> = {};
      for (const [k, name] of Object.entries(CM_ISSUERS)) {
        const v = r[`FlowNet${k}USD`];
        if (Number.isFinite(v)) funds[name] = round(v / 1e6, 1);
      }
      return { date: new Date(r.time).toISOString().slice(0, 10), totalUsdM: round(Object.values(funds).reduce((s, v) => s + v, 0), 1), funds };
    })
    .filter((d) => Object.keys(d.funds).length > 0);
}

/** Totals, streak and a plain read over the last `days` trading days. */
export function summarizeEtfFlows(all: EtfFlowDay[], days: number) {
  const recent = all.slice(-days);
  const sum = (xs: EtfFlowDay[]) => round(xs.reduce((s, d) => s + d.totalUsdM, 0), 1);
  const last = recent[recent.length - 1] ?? null;
  let streak = 0;
  for (let i = recent.length - 1; i >= 0; i--) {
    const sign = Math.sign(recent[i].totalUsdM);
    if (sign === 0 || (streak !== 0 && sign !== Math.sign(streak))) break;
    streak += sign;
  }
  const last5 = sum(recent.slice(-5));
  const read: string[] = [];
  if (last) {
    read.push(`${last.date}: ${last.totalUsdM >= 0 ? "+" : ""}${last.totalUsdM}M US$ net ${last.totalUsdM >= 0 ? "into" : "out of"} the spot BTC ETFs.`);
    read.push(`Last 5 trading days: ${last5 >= 0 ? "+" : ""}${last5}M US$ (${last5 >= 0 ? "net buying" : "net selling"}).`);
    if (Math.abs(streak) >= 3) read.push(`${Math.abs(streak)} days of ${streak > 0 ? "inflows" : "outflows"} in a row.`);
    const big = Object.entries(last.funds).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
    if (big && big[1] !== 0) read.push(`Biggest mover on ${last.date}: ${big[0]} ${big[1] >= 0 ? "+" : ""}${big[1]}M.`);
  }
  return {
    latestDay: last,
    last5DaysUsdM: last5,
    periodTotalUsdM: sum(recent),
    streakDays: streak,
    daily: recent.slice().reverse().map((d) => ({ date: d.date, totalUsdM: d.totalUsdM })),
    read,
  };
}

export async function spotBtcEtfFlows(days = 10) {
  const errors: string[] = [];
  if (config.sosoApiKey) {
    try {
      const f = await sosoFlows();
      if (f.length) {
        const per = await sosoFundSnapshots();
        const last = f[f.length - 1];
        const sameDay = alignFundsToDay(per.funds, last);
        if (sameDay.length) last.funds = Object.fromEntries(sameDay.map((p) => [p.ticker, p.netInflowUsdM as number]));
        if (per.funds.length === 0 && per.errors.length) errors.push(`per-fund split unavailable: ${per.errors[0]}`);
        else if (per.errors.length) errors.push(...per.errors);
        return {
          source: "SoSoValue (all US spot BTC ETFs, US$ millions)",
          coversAllFunds: true,
          ...summarizeEtfFlows(f, days),
          byFund: per.funds,
          byFundNote: per.funds.length
            ? "Each fund's latest settled day as SoSoValue dates it. SoSoValue sometimes dates a fund one day later than the total; when that fund's flow is what makes the funds add up to the latest total, it is counted for that day."
            : undefined,
          errors,
        };
      }
      errors.push("sosovalue: no rows");
    } catch (e) {
      errors.push((e as Error).message);
    }
  } else errors.push("sosovalue: no SOSO_API_KEY in the server's .env");
  try {
    const f = await farsideFlows();
    if (f.length) return { source: "Farside Investors (all US spot BTC ETFs, US$ millions)", coversAllFunds: true, ...summarizeEtfFlows(f, days), errors };
    errors.push("farside: no rows");
  } catch (e) {
    errors.push((e as Error).message);
  }
  try {
    const f = await coinMetricsFlows(days);
    if (f.length)
      return {
        source: "Coin Metrics free API (issuer net flows, US$ millions)",
        coversAllFunds: false,
        note: "Fidelity (FBTC) is not in this source, so totals can differ from Farside's on days FBTC moves a lot.",
        ...summarizeEtfFlows(f, days),
        errors,
      };
    errors.push("coinmetrics: no rows");
  } catch (e) {
    errors.push((e as Error).message);
  }
  throw new Error(`No free ETF flow source answered. ${errors.join(" | ")}`);
}
