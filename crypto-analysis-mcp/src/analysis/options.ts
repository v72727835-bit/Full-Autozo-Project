import { deribitCurrency, deribitDvol, deribitFutures, deribitOptions, type FutureRow, type OptionRow } from "../sources/deribit.js";
import { normalizeSymbol } from "../lib/symbols.js";
import { px, round, settle } from "../lib/http.js";

const DAY = 86_400_000;

/** Strike where option buyers in total lose the most at expiry (sellers' best case). */
export function maxPain(rows: OptionRow[]): number | null {
  const strikes = [...new Set(rows.map((r) => r.strike))].sort((a, b) => a - b);
  if (!strikes.length) return null;
  let best = strikes[0], bestPay = Infinity;
  for (const k of strikes) {
    let pay = 0;
    for (const r of rows) pay += r.openInterest * (r.type === "call" ? Math.max(0, k - r.strike) : Math.max(0, r.strike - k));
    if (pay < bestPay) { bestPay = pay; best = k; }
  }
  return best;
}

function nearestIv(rows: OptionRow[], type: "call" | "put", target: number): number | null {
  const c = rows.filter((r) => r.type === type && Number.isFinite(r.markIv) && r.markIv > 0);
  if (!c.length) return null;
  const best = c.reduce((a, b) => (Math.abs(b.strike - target) < Math.abs(a.strike - target) ? b : a));
  return Math.abs(best.strike - target) / target < 0.05 ? best.markIv : null;
}

export interface ExpirySummary {
  expiry: string;
  daysToExpiry: number;
  forward: number;
  atmIvPct: number | null;
  /** IV of a ~10% OTM put minus a ~10% OTM call; positive = downside protection costs more. */
  skew10PctPts: number | null;
  putCallOiRatio: number | null;
  openInterestUsd: number;
  maxPain: number | null;
  maxPainDistancePct: number | null;
  expectedMovePct: number | null;
  biggestCallStrikes: { strike: number; openInterest: number }[];
  biggestPutStrikes: { strike: number; openInterest: number }[];
}

export function summarizeExpiry(rows: OptionRow[], now = Date.now()): ExpirySummary {
  const fwd = rows.map((r) => r.underlyingPrice).filter((x) => Number.isFinite(x) && x > 0);
  const forward = fwd.length ? fwd.reduce((a, b) => a + b, 0) / fwd.length : NaN;
  const days = Math.max((rows[0].expiry - now) / DAY, 1 / 24);
  const atmC = nearestIv(rows, "call", forward), atmP = nearestIv(rows, "put", forward);
  const atm = atmC !== null && atmP !== null ? (atmC + atmP) / 2 : atmC ?? atmP;
  const p10 = nearestIv(rows, "put", forward * 0.9), c10 = nearestIv(rows, "call", forward * 1.1);
  const callOi = rows.filter((r) => r.type === "call").reduce((a, r) => a + r.openInterest, 0);
  const putOi = rows.filter((r) => r.type === "put").reduce((a, r) => a + r.openInterest, 0);
  const mp = maxPain(rows);
  const top = (type: "call" | "put") => rows.filter((r) => r.type === type && r.openInterest > 0).sort((a, b) => b.openInterest - a.openInterest).slice(0, 3).map((r) => ({ strike: r.strike, openInterest: round(r.openInterest, 1) }));
  return {
    expiry: new Date(rows[0].expiry).toISOString().slice(0, 10),
    daysToExpiry: round(days, 2),
    forward: px(forward),
    atmIvPct: atm === null ? null : round(atm, 1),
    skew10PctPts: p10 !== null && c10 !== null ? round(p10 - c10, 2) : null,
    putCallOiRatio: callOi ? round(putOi / callOi, 3) : null,
    openInterestUsd: Math.round((callOi + putOi) * forward),
    maxPain: mp,
    maxPainDistancePct: mp && forward ? round(((mp - forward) / forward) * 100, 2) : null,
    expectedMovePct: atm === null ? null : round(atm * Math.sqrt(days / 365), 2),
    biggestCallStrikes: top("call"),
    biggestPutStrikes: top("put"),
  };
}

/** Annualized premium of dated futures over the index (cash-and-carry basis). */
export function futuresBasis(rows: FutureRow[], now = Date.now()) {
  return rows
    .filter((f) => !f.perpetual && f.expiry && f.expiry > now + 3 * DAY && f.indexPrice > 0 && f.openInterestUsd >= 1e6)
    .sort((a, b) => (a.expiry as number) - (b.expiry as number))
    .map((f) => {
      const days = ((f.expiry as number) - now) / DAY;
      const prem = (f.markPrice - f.indexPrice) / f.indexPrice;
      return { instrument: f.instrument, daysToExpiry: round(days, 1), premiumPct: round(prem * 100, 3), annualizedPct: round((prem * 365 / days) * 100, 2), openInterestUsd: Math.round(f.openInterestUsd) };
    });
}

export function percentileOf(values: number[], v: number): number {
  if (!values.length) return NaN;
  return Math.round((values.filter((x) => x <= v).length / values.length) * 100);
}

export async function optionsSnapshot(symbol: string) {
  const s = normalizeSymbol(symbol);
  const cur = deribitCurrency(s.base);
  const { data, errors } = await settle({
    options: () => deribitOptions(cur),
    futures: () => deribitFutures(cur),
    dvolDaily: () => deribitDvol(cur, "1D", 365),
    dvolHourly: () => deribitDvol(cur, "3600", 8),
  });
  if (!data.options?.length) throw new Error(`No Deribit options data. ${errors.join(" | ")}`);
  const now = Date.now();
  const live = data.options.filter((r) => r.expiry > now);
  const byExpiry = new Map<number, OptionRow[]>();
  for (const r of live) byExpiry.set(r.expiry, [...(byExpiry.get(r.expiry) ?? []), r]);
  const expiries = [...byExpiry.keys()].sort((a, b) => a - b).map((e) => summarizeExpiry(byExpiry.get(e)!, now));
  const totalCall = live.filter((r) => r.type === "call"), totalPut = live.filter((r) => r.type === "put");
  const sum = (a: OptionRow[], k: "openInterest" | "volume") => a.reduce((x, r) => x + r[k], 0);
  const spot = expiries[0]?.forward ?? NaN;
  // The three biggest expiries by open interest matter most for pinning and hedging flows.
  const major = [...expiries].sort((a, b) => b.openInterestUsd - a.openInterestUsd).slice(0, 3).sort((a, b) => a.daysToExpiry - b.daysToExpiry);
  const pick = (days: number) => expiries.filter((e) => e.atmIvPct !== null).reduce<ExpirySummary | null>((a, b) => (!a || Math.abs(b.daysToExpiry - days) < Math.abs(a.daysToExpiry - days) ? b : a), null);
  const wk = pick(7), mo = pick(30), qt = pick(90);

  let dvol: Record<string, unknown> | null = null;
  if (data.dvolDaily?.length || data.dvolHourly?.length) {
    const h = data.dvolHourly ?? [];
    const d = data.dvolDaily ?? [];
    const nowV = h.length ? h[h.length - 1].value : d[d.length - 1].value;
    const ago = (n: number) => (h.length > n ? h[h.length - 1 - n].value : null);
    dvol = {
      now: round(nowV, 2),
      change24hPts: ago(24) !== null ? round(nowV - (ago(24) as number), 2) : null,
      change7dPts: d.length > 7 ? round(nowV - d[d.length - 8].value, 2) : null,
      percentile1y: d.length > 30 ? percentileOf(d.map((x) => x.value), nowV) : null,
      min1y: d.length ? round(Math.min(...d.map((x) => x.value)), 1) : null,
      max1y: d.length ? round(Math.max(...d.map((x) => x.value)), 1) : null,
      impliedDailyMovePct: round(nowV / Math.sqrt(365), 2),
    };
  }

  const pcrOi = sum(totalCall, "openInterest") ? round(sum(totalPut, "openInterest") / sum(totalCall, "openInterest"), 3) : null;
  const pcrVol = sum(totalCall, "volume") ? round(sum(totalPut, "volume") / sum(totalCall, "volume"), 3) : null;
  const basis = data.futures ? futuresBasis(data.futures, now) : [];
  const perp = data.futures?.find((f) => f.perpetual);

  const read: string[] = [];
  if (dvol) {
    const p = dvol.percentile1y as number | null;
    read.push(`Implied volatility (DVOL) ${dvol.now}${p !== null ? `, ${p}th percentile of the last year` : ""}: ${p !== null && p <= 20 ? "options are cheap, the market expects calm; quiet periods like this often end with a sharp move" : p !== null && p >= 80 ? "options are expensive, the market is braced for big moves" : "normal range"}. Implied typical daily move about ${dvol.impliedDailyMovePct}%.`);
  }
  if (mo?.skew10PctPts !== null && mo?.skew10PctPts !== undefined) {
    const k = mo.skew10PctPts;
    read.push(`~30-day skew ${k > 0 ? "+" : ""}${k} vol pts: ${k > 5 ? "traders pay a lot for downside protection (fear)" : k > 1.5 ? "mild demand for downside protection" : k < -3 ? "calls priced above puts: traders chase upside (greed)" : k < -1 ? "slight upside appetite" : "balanced"}.`);
  }
  if (pcrOi !== null) read.push(`Put/call open interest ${pcrOi}${pcrVol !== null ? ` (24h volume ${pcrVol})` : ""}: ${pcrOi > 1 ? "more puts than calls outstanding, a hedged / cautious market" : pcrOi < 0.5 ? "calls dominate, bullish positioning" : "normal mix"}.`);
  const near = expiries.find((e) => e.daysToExpiry <= 8 && e.openInterestUsd > 0.05 * expiries.reduce((a, b) => a + b.openInterestUsd, 0));
  if (near?.maxPain) read.push(`Nearest big expiry ${near.expiry} (${round(near.openInterestUsd / 1e9, 2)}B USD open): max pain ${near.maxPain} (${near.maxPainDistancePct}% from price); price often drifts toward it into expiry, not a guarantee.`);
  if (wk?.expectedMovePct) read.push(`Options price a move of about +/-${wk.expectedMovePct}% by ${wk.expiry} (${px(spot * (1 - wk.expectedMovePct / 100))} - ${px(spot * (1 + wk.expectedMovePct / 100))}, ~68% range).`);
  const b30 = basis.find((b) => b.daysToExpiry >= 20) ?? basis[0];
  if (b30) read.push(`Futures basis ${b30.annualizedPct}% a year (${b30.instrument}): ${b30.annualizedPct > 15 ? "rich, leveraged longs are paying up" : b30.annualizedPct < 3 ? "thin, little appetite for leverage" : "normal"}.`);

  return {
    symbol: s.linear,
    source: "Deribit (largest crypto options venue)",
    underlying: px(spot),
    dvol,
    putCallRatio: { openInterest: pcrOi, volume24h: pcrVol },
    totalOptionsOpenInterestUsd: Math.round((sum(totalCall, "openInterest") + sum(totalPut, "openInterest")) * spot),
    termStructure: [wk, mo, qt].filter(Boolean).map((e) => ({ expiry: e!.expiry, daysToExpiry: e!.daysToExpiry, atmIvPct: e!.atmIvPct, skew10PctPts: e!.skew10PctPts, expectedMovePct: e!.expectedMovePct })),
    majorExpiries: major,
    nextExpiries: expiries.slice(0, 4),
    futuresBasis: basis.slice(0, 6),
    deribitPerp: perp ? { funding8hPct: perp.funding8h !== null ? round(perp.funding8h * 100, 4) : null, openInterestUsd: Math.round(perp.openInterestUsd) } : null,
    read,
    errors,
    note: "Max pain and big strikes show where option sellers are exposed; they can act like magnets or walls near expiry but are not targets. Expected move uses at-the-money implied volatility (about a 68% range).",
  };
}
