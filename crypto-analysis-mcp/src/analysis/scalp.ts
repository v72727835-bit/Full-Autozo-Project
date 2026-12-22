import { analyzeCandles } from "./technical.js";
import { analyzeOrderbook } from "./orderbook.js";
import { flowWindow } from "./flow.js";
import { liquidationPrice } from "./risk.js";
import { atr } from "./indicators.js";
import {
  DEFAULT_COSTS, DEFAULT_RULE, FEATURE_NAMES, fitLogit, predictLogit, scalpFeatures, scalpStop, walkForward,
  type BracketRule, type Costs, type Logit,
} from "./scalpModel.js";
import { hasEdge, setupsNow, testSetups } from "./scalpSetups.js";
import { closedOnly, getHistory, type HistCandle, type HistorySource } from "../sources/history.js";
import { getCandles } from "../sources/market.js";
import { binanceFlowCandles, binanceOpenInterestHist, binanceOrderbook } from "../sources/binance.js";
import { coindcxFuturesOrderbook, coindcxFuturesPrice } from "../sources/coindcx.js";
import { summarizeLiquidations } from "../sources/liquidations.js";
import { economicCalendar } from "../sources/macro.js";
import { getNews } from "../sources/news.js";
import { cached } from "../lib/cache.js";
import { logSignal } from "../lib/signalLog.js";
import { aiSummary } from "./aiSummary.js";
import { normalizeSymbol } from "../lib/symbols.js";
import { px, round } from "../lib/http.js";
import { TF_MS } from "../lib/types.js";

export type ScalpTf = "5m" | "15m" | "1h";

/** Bars of history per timeframe for training/testing: about 30 days of 5m, 90 days of 15m, 360 days of 1h. */
const HISTORY_BARS: Record<ScalpTf, number> = { "5m": 8640, "15m": 8640, "1h": 8640 };
const barsPerHour = (tf: ScalpTf) => 3_600_000 / TF_MS[tf];

export interface ScalpModelOptions {
  timeframe?: ScalpTf;
  costs?: Costs;
  source?: HistorySource;
  /** Override history length (tests / quick runs). */
  bars?: number;
}

function ruleFor(tf: ScalpTf): BracketRule {
  // 5m/15m: 4h max hold (swings from the last 2h / 6h). 1h: 16h max hold, swings from the last day.
  return tf === "5m" ? { ...DEFAULT_RULE, maxBars: 48, swingLookback: 24 } : DEFAULT_RULE;
}

/**
 * Trains the scalp model on the coin's history and measures it walk-forward. Cached for 15
 * minutes per coin/timeframe/costs so a live call is instant after the first one.
 */
export async function scalpModel(symbol: string, opts: ScalpModelOptions = {}) {
  const tf = opts.timeframe ?? "15m";
  const costs = opts.costs ?? DEFAULT_COSTS;
  const bars = opts.bars ?? HISTORY_BARS[tf];
  const s = normalizeSymbol(symbol);
  const key = `scalpModel:${s.linear}:${tf}:${bars}:${costs.feePctPerSide}:${costs.slippagePctPerSide}:${opts.source ?? "auto"}`;
  return cached(key, 15 * 60_000, async () => {
    const hist = await getHistory(symbol, tf, bars, opts.source ?? "auto");
    const c = closedOnly(hist.candles, tf);
    return buildModel(c, tf, costs, hist.source);
  });
}

/** Pure part of scalpModel: walk-forward stats plus final models fitted on all labelled bars. */
export function buildModel(c: HistCandle[], tf: ScalpTf, costs: Costs = DEFAULT_COSTS, source = "given candles") {
  const bph = barsPerHour(tf);
  const h1 = bph, h4 = 4 * bph;
  const rule = ruleFor(tf);
  const minTrain = Math.min(2000, Math.floor(c.length * 0.4));
  const wf = walkForward(c, { horizons: [h1, h4], minTrain, testChunk: Math.max(200, Math.floor((c.length - minTrain) / 15)), thresholds: [0.55, 0.58, 0.6, 0.62], rule, costs, tradeHorizon: h1 });
  const F = scalpFeatures(c);
  const fit = (h: number): Logit => {
    const X: number[][] = [], y: number[] = [];
    for (let i = 0; i < c.length - h; i++) if (F[i]) { X.push(F[i]!); y.push(c[i + h].close > c[i].close ? 1 : 0); }
    return fitLogit(X, y);
  };
  const m1 = fit(h1), m4 = fit(h4);
  // Pick the loosest confidence threshold whose out-of-sample bracket trades were net positive
  // with enough trades and a result unlikely to be luck (t >= 1.5); none qualifying = no tested edge.
  const ok = wf.brackets.byThreshold.filter((t) => hasEdge(t.all));
  const edge = ok.length ? ok[0] : null;
  // Rule-based setups over the same test period, at your costs and at limit-order (maker) costs.
  const setups = testSetups(c, minTrain, rule, costs);
  const setupsMaker = testSetups(c, minTrain, rule, MAKER_COSTS);
  return { tf, source, candles: c, features: F, m1, m4, h1, h4, rule, costs, wf, edge, setups, setupsMaker, trainedAt: Date.now() };
}

/** Limit orders on both sides: CoinDCX maker 0.02% + 18% GST, no slippage. Optimistic (fills are not guaranteed); check your fee tier. */
export const MAKER_COSTS: Costs = { feePctPerSide: 0.0236, slippagePctPerSide: 0 };

const timeout = <T>(p: Promise<T>, ms: number, what: string) =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`${what}: no answer in ${ms / 1000}s`)), ms))]);

type Vote = 1 | 0 | -1;
const sign = (x: number | null | undefined, dead = 0): Vote => (x === null || x === undefined || !Number.isFinite(x) ? 0 : x > dead ? 1 : x < -dead ? -1 : 0);

export interface ScalpSignalOptions extends ScalpModelOptions {
  leverage?: number;
  /** Add the optional OpenRouter wording (only if OPENROUTER_API_KEY is set). Default true. */
  ai?: boolean;
}

/**
 * One-call live scalp read: tested model probability for the next 1h and 4h, scalp-sized
 * stop/targets for both sides, and live order flow, order book, open interest, funding,
 * liquidations, news and economic events, all fetched in parallel with short time limits.
 */
export async function scalpSignal(symbol: string, opts: ScalpSignalOptions = {}) {
  const t0 = Date.now();
  const s = normalizeSymbol(symbol);
  const tf = opts.timeframe ?? "15m";
  const model = await scalpModel(symbol, opts);
  const live = await Promise.allSettled([
    timeout(coindcxFuturesPrice(s.coindcx), 4000, "CoinDCX price"),
    timeout(getCandles(symbol, "5m", 300), 4000, "5m candles"),
    timeout(getCandles(symbol, "1h", 300), 4000, "1h candles"),
    timeout(getHistory(symbol, tf, 400, opts.source ?? "auto"), 4000, `${tf} candles`),
    timeout(binanceFlowCandles("futures", s.linear, "5m", 30), 4000, "order flow"),
    timeout(binanceOrderbook(s.linear, 500), 4000, "Binance book"),
    timeout(coindcxFuturesOrderbook(s.coindcx, 50), 4000, "CoinDCX book"),
    timeout(binanceOpenInterestHist(s.linear, "5m", 13), 4000, "open interest"),
    timeout(economicCalendar({ minImpact: "High" }), 4000, "calendar"),
    timeout(getNews({ coin: s.base, hours: 1, minImpact: "high", limit: 5 }), 4000, "news"),
  ]);
  const errors: string[] = [];
  const val = <T>(r: PromiseSettledResult<T>): T | null => (r.status === "fulfilled" ? r.value : (errors.push((r.reason as Error).message), null));
  const [dcx, c5, c1h, recent, flow5, bnBook, dcxBook, oi, cal, news] = [
    val(live[0]), val(live[1]), val(live[2]), val(live[3]), val(live[4]), val(live[5]), val(live[6]), val(live[7]), val(live[8]), val(live[9]),
  ] as [
    Awaited<ReturnType<typeof coindcxFuturesPrice>> | null, Awaited<ReturnType<typeof getCandles>> | null, Awaited<ReturnType<typeof getCandles>> | null,
    Awaited<ReturnType<typeof getHistory>> | null, Awaited<ReturnType<typeof binanceFlowCandles>> | null, Awaited<ReturnType<typeof binanceOrderbook>> | null,
    Awaited<ReturnType<typeof coindcxFuturesOrderbook>> | null, Awaited<ReturnType<typeof binanceOpenInterestHist>> | null,
    Awaited<ReturnType<typeof economicCalendar>> | null, Awaited<ReturnType<typeof getNews>> | null,
  ];

  // Model input: the model's own history plus the freshest closed bars.
  const merged = new Map<number, HistCandle>();
  for (const k of model.candles) merged.set(k.time, k);
  for (const k of closedOnly(recent?.candles ?? [], tf)) merged.set(k.time, k);
  const c = [...merged.values()].sort((a, b) => a.time - b.time).slice(-1200);
  const F = scalpFeatures(c);
  const iNow = c.length - 1;
  const fNow = F[iNow];
  const p1 = fNow ? predictLogit(model.m1, fNow) : null;
  const p4 = fNow ? predictLogit(model.m4, fNow) : null;
  const lastClosed = c[iNow];
  const price = dcx?.last && Number.isFinite(dcx.last) ? dcx.last : (recent?.candles.at(-1)?.close ?? lastClosed.close);
  const atrNow = atr(c, 14)[iNow] ?? price * 0.003;

  // Brackets from the last closed bar's structure, shifted to the live price.
  const bracket = (side: "long" | "short") => {
    const st = scalpStop(c, iNow, side, atrNow, model.rule);
    const dir = side === "long" ? 1 : -1;
    const entry = price;
    // Keep the structural stop price; re-clamp its distance from the live price to the scalp range.
    const dist = Math.min(Math.max((entry - st.stop) * dir, model.rule.minStopAtr * atrNow), model.rule.maxStopAtr * atrNow);
    const stop = entry - dir * dist;
    const lev = opts.leverage;
    const liq = lev ? liquidationPrice(side, entry, lev) : null;
    const liqInsideStop = liq !== null ? (side === "long" ? liq >= stop : liq <= stop) : null;
    return {
      side,
      entry: px(entry),
      stopLoss: px(stop),
      stopBasis: st.basis,
      stopDistancePct: round((dist / entry) * 100, 3),
      takeProfit1: px(entry + dir * 1 * dist),
      takeProfit2: px(entry + dir * model.rule.targetR * dist),
      takeProfit3: px(entry + dir * 2.5 * dist),
      tested: `TP2 (${model.rule.targetR}R) is the target the backtest used; trades not done in ${model.rule.maxBars} bars were closed at market.`,
      roundTripCostPct: round(2 * (model.costs.feePctPerSide + model.costs.slippagePctPerSide), 3),
      costAsShareOfStopPct: round(((2 * (model.costs.feePctPerSide + model.costs.slippagePctPerSide)) / ((dist / entry) * 100)) * 100, 1),
      ...(lev ? {
        leverage: lev,
        estimatedLiquidationPrice: px(liq!),
        lossAtStopPctOfMargin: round((dist / entry) * 100 * lev + 2 * (model.costs.feePctPerSide + model.costs.slippagePctPerSide) * lev, 1),
        liquidationBeforeStop: liqInsideStop,
      } : {}),
    };
  };

  // Live confirmations (not part of the backtest; free history for them does not exist).
  const a5 = c5 ? analyzeCandles(c5.candles, "5m") : null;
  const a1h = c1h ? analyzeCandles(c1h.candles, "1h") : null;
  const f15 = flow5 ? flowWindow(flow5, 3) : null;
  const f60 = flow5 ? flowWindow(flow5, 12) : null;
  const bookImb = (() => {
    if (!bnBook) return null;
    try {
      const a = analyzeOrderbook(bnBook);
      return { imbalance025: a.depth.find((d) => d.withinPct === 0.25)?.imbalance ?? null, imbalance05: a.depth.find((d) => d.withinPct === 0.5)?.imbalance ?? null, spreadPct: a.spreadPct, bidWalls: a.bidWalls.slice(0, 2), askWalls: a.askWalls.slice(0, 2) };
    } catch { return null; }
  })();
  const dcxBookRead = (() => {
    if (!dcxBook) return null;
    try { const a = analyzeOrderbook(dcxBook); return { spreadPct: a.spreadPct, imbalanceNearPrice: a.depth[0].imbalance }; } catch { return null; }
  })();
  const oiChange1h = oi && oi.length >= 2 ? ((oi[oi.length - 1].openInterest - oi[0].openInterest) / oi[0].openInterest) * 100 : null;
  const priceChange1h = c5 && c5.candles.length > 13 ? ((c5.candles.at(-1)!.close - c5.candles.at(-13)!.close) / c5.candles.at(-13)!.close) * 100 : null;
  const fundingPct = dcx && Number.isFinite(dcx.fundingRate) ? dcx.fundingRate * 100 : null;
  const liqs = (() => { try { return summarizeLiquidations(s.linear); } catch { return null; } })();
  const events = (cal ?? []).filter((e) => e.hoursFromNow !== null && e.hoursFromNow > -0.5 && e.hoursFromNow < 2);
  const eventSoon = events.find((e) => (e.hoursFromNow as number) > -0.25 && (e.hoursFromNow as number) < 0.5);

  const checks: { name: string; vote: Vote; detail: string }[] = [
    { name: "5m trend", vote: sign(a5?.score, 15), detail: a5 ? `${a5.trend} (score ${a5.score})` : "no data" },
    { name: "1h trend", vote: sign(a1h?.score, 15), detail: a1h ? `${a1h.trend} (score ${a1h.score})` : "no data" },
    { name: "aggressive flow last 15m", vote: sign(f15?.buyPressurePct, 5), detail: f15 ? `${f15.buyPressurePct}% net buying, ${f15.read}` : "no data" },
    { name: "aggressive flow last 1h", vote: sign(f60?.buyPressurePct, 3), detail: f60 ? `${f60.buyPressurePct}% net buying` : "no data" },
    { name: "order book within 0.5%", vote: sign(bookImb?.imbalance05, 0.15), detail: bookImb ? `imbalance ${bookImb.imbalance05} (+ = more bids)` : "no data" },
    {
      name: "open interest vs price (1h)",
      vote: oiChange1h !== null && priceChange1h !== null && oiChange1h > 0.3 ? sign(priceChange1h, 0.1) : 0,
      detail: oiChange1h !== null ? `OI ${round(oiChange1h, 2)}%, price ${priceChange1h === null ? "?" : round(priceChange1h, 2)}%${oiChange1h > 0.3 ? " (new positions behind the move)" : ""}` : "no data",
    },
    { name: "funding crowding", vote: fundingPct === null ? 0 : fundingPct > 0.03 ? -1 : fundingPct < -0.02 ? 1 : 0, detail: fundingPct === null ? "no data" : `${round(fundingPct, 4)}% (${fundingPct > 0.03 ? "longs crowded" : fundingPct < -0.02 ? "shorts crowded" : "normal"})` },
  ];
  const bull = checks.filter((x) => x.vote === 1).length, bear = checks.filter((x) => x.vote === -1).length;

  // Verdict: only setups that earned money after costs in testing may trade.
  const th = model.edge?.threshold ?? null;
  const modelSide: "long" | "short" | null = p1 === null || th === null ? null : p1 >= th ? "long" : p1 <= 1 - th ? "short" : null;
  const lean: "long" | "short" | null = p1 === null ? null : p1 > 0.5 ? "long" : p1 < 0.5 ? "short" : null;
  const firing = setupsNow(c).map((f) => ({ ...f, record: model.setups.find((x) => x.setup === f.setup)! }));
  const tradable = [
    ...(modelSide ? [{ from: `model (${round(p1! * 100, 1)}% up in 1h, tested level ${round(th! * 100)}%)`, side: modelSide }] : []),
    ...firing.filter((f) => f.record.testedEdge).map((f) => ({ from: `${f.setup} setup (${f.record.all.trades} past trades, ${f.record.all.avgNetR}R avg after costs)`, side: f.side })),
  ];
  const sides = new Set(tradable.map((t) => t.side));
  let action: "LONG" | "SHORT" | "WAIT";
  const why: string[] = [];
  if (eventSoon) {
    action = "WAIT";
    why.push(`High-impact US event "${eventSoon.title}" ${eventSoon.hoursFromNow! >= 0 ? `in ${Math.round(eventSoon.hoursFromNow! * 60)} min` : "just released"}: scalps get stopped by the spike.`);
  } else if (!tradable.length) {
    action = "WAIT";
    if (!model.edge && !model.setups.some((x) => x.testedEdge)) why.push(`Nothing tested made money after fees on ${s.base} ${tf} in the last test period (model and all setups), so there is no proven scalp edge right now. get_trend_signal gives the swing trend (tested over ~2 years on 5 major coins).`);
    else if (!modelSide) why.push(`Model chance of higher price in 1h is ${round((p1 ?? 0.5) * 100, 1)}%, short of its tested level, and no tested setup is firing.`);
    if (firing.length) why.push(`Firing now but not profitable in testing: ${firing.map((f) => `${f.setup} ${f.side}`).join(", ")}.`);
  } else if (sides.size > 1) {
    action = "WAIT";
    why.push(`Tested signals disagree: ${tradable.map((t) => `${t.from} says ${t.side}`).join("; ")}.`);
  } else {
    const side = tradable[0].side;
    const agree = side === "long" ? bull : bear, against = side === "long" ? bear : bull;
    if (against >= 3 && against > agree) {
      action = "WAIT";
      why.push(`${tradable.map((t) => t.from).join(" and ")} say ${side}, but ${against} live checks point the other way.`);
    } else {
      action = side === "long" ? "LONG" : "SHORT";
      why.push(`${tradable.map((t) => t.from).join(" and ")}; ${agree} live checks agree, ${against} disagree.`);
    }
  }

  const testRow = model.edge;
  const d1 = model.wf.direction[`next${model.h1}Bars`] as ReturnType<typeof import("./scalpModel.js").directionStats> | undefined;
  const d4 = model.wf.direction[`next${model.h4}Bars`] as ReturnType<typeof import("./scalpModel.js").directionStats> | undefined;
  const result = {
    symbol: s.linear,
    timeframe: tf,
    action,
    why,
    price: px(price),
    priceSource: dcx ? "CoinDCX futures (live)" : `${recent?.source ?? model.source} last candle`,
    modelProbabilityUp: {
      next1hPct: p1 === null ? null : round(p1 * 100, 1),
      next4hPct: p4 === null ? null : round(p4 * 100, 1),
      basedOnBarClosedAtIST: new Date(lastClosed.time + TF_MS[tf]).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", timeStyle: "short", dateStyle: "short" }),
      leanIfForced: lean,
    },
    plan: action === "LONG" ? bracket("long") : action === "SHORT" ? bracket("short") : null,
    bothSides: action === "WAIT" ? { long: bracket("long"), short: bracket("short") } : undefined,
    liveChecks: { bullish: bull, bearish: bear, total: checks.length, checks },
    setupsFiringNow: firing.map((f) => ({ setup: f.setup, side: f.side, rule: f.record.rule, pastTrades: f.record.all.trades, hitTargetPct: f.record.all.winRatePct, hitStopPct: f.record.all.lossRatePct, avgNetR: f.record.all.avgNetR, testedEdge: f.record.testedEdge })),
    eventRisk: events.map((e) => ({ title: e.title, timeIST: e.timeIST, inMinutes: Math.round((e.hoursFromNow ?? 0) * 60), forecast: e.forecast })),
    highImpactNewsLastHour: news ? news.headlines.slice(0, 5).map((h) => ({ title: h.title, source: h.source, tone: h.tone })) : null,
    liquidationsLast1h: liqs?.windows?.["1h"] ?? null,
    liquidationsLast5m: liqs?.windows?.["5m"] ?? null,
    coindcxBook: dcxBookRead,
    orderBookWalls: bookImb ? { bids: bookImb.bidWalls, asks: bookImb.askWalls } : null,
    trackRecord: {
      testedOn: `${model.source}, ${model.wf.testedBars} out-of-sample ${tf} bars (${fmtDay(model.wf.testedFrom)} to ${fmtDay(model.wf.testedTo)}), model refitted every chunk on earlier data only`,
      direction1h: d1 ? { accuracyPct: d1.accuracyPct, alwaysMajorityPct: d1.alwaysMajorityPct, auc: d1.auc, whenConfident: d1.whenConfident } : null,
      direction4h: d4 ? { accuracyPct: d4.accuracyPct, alwaysMajorityPct: d4.alwaysMajorityPct, auc: d4.auc } : null,
      tradesAtUsedThreshold: testRow ? { threshold: testRow.threshold, ...testRow.all } : null,
      setups: model.setups.map((x) => ({ setup: x.setup, trades: x.all.trades, hitTargetPct: x.all.winRatePct, avgNetR: x.all.avgNetR, testedEdge: x.testedEdge })),
      sameBracketOnEveryBar: { long: model.wf.brackets.baselineEveryBarLong.avgNetR, short: model.wf.brackets.baselineEveryBarShort.avgNetR, note: "avg net R if you took the same bracket on every bar, for comparison" },
      costs: model.costs,
    },
    dataErrors: errors,
    tookMs: Date.now() - t0,
    aiSummary: null as null | { text: string | null; model?: string; reason?: string; note: string },
    note: "Probabilities and past results, not guarantees. The model and the bracket were tested walk-forward with fees and slippage; the live checks (flow, book, OI, funding) were not, because free history for them does not exist. Always set the stop loss. This tool cannot place or change orders.",
  };
  try {
    await logSignal({
      tool: "get_scalp_signal", symbol: s.linear, price, probabilityUp24hPct: p1 === null ? 50 : round(p1 * 100, 1), horizonHours: 1, action,
      bias: action, compositeScore: bull - bear, confidence: model.edge ? `trades at ${model.edge.threshold}` : "no tested edge",
    });
  } catch {
    /* track record is a bonus */
  }
  if (opts.ai !== false) {
    const compact = {
      coin: s.base, action, why, price: result.price, chanceUp1hPct: result.modelProbabilityUp.next1hPct, chanceUp4hPct: result.modelProbabilityUp.next4hPct,
      plan: result.plan, waitingLevels: result.bothSides ? { longStop: result.bothSides.long.stopLoss, shortStop: result.bothSides.short.stopLoss } : undefined,
      liveChecks: checks.map((x) => `${x.name}: ${x.vote === 1 ? "bullish" : x.vote === -1 ? "bearish" : "neutral"}`),
      setupsFiringNow: result.setupsFiringNow.map((f) => ({ setup: f.setup, side: f.side, pastTrades: f.pastTrades, avgNetR: f.avgNetR, testedEdge: f.testedEdge })),
      eventRisk: result.eventRisk, newsTitles: result.highImpactNewsLastHour?.map((h) => h.title),
      pastTestAtThisSetting: testRow ? { trades: testRow.all.trades, hitTargetPct: testRow.all.winRatePct, hitStopPct: testRow.all.lossRatePct, avgNetR: testRow.all.avgNetR } : "no tested edge",
      direction1hAccuracyPct: d1?.accuracyPct ?? null,
    };
    const ai = await aiSummary(compact);
    result.aiSummary = { ...ai, note: "AI wording of the numbers above (OpenRouter). If it ever disagrees with them, the numbers above are right." };
  }
  result.tookMs = Date.now() - t0;
  return result;
}

const fmtDay = (t: number | null) => (t ? new Date(t).toISOString().slice(0, 10) : "?");

/** Full walk-forward report for the scalp model (what the live signal's track record is based on). */
export async function scalpBacktest(symbol: string, opts: ScalpModelOptions = {}) {
  const model = await scalpModel(symbol, opts);
  const tf = model.tf;
  const coefs = FEATURE_NAMES.map((n, j) => ({ feature: n, weight1h: round(model.m1.w[j], 3) })).sort((a, b) => Math.abs(b.weight1h) - Math.abs(a.weight1h));
  return {
    symbol: normalizeSymbol(symbol).linear,
    timeframe: tf,
    source: model.source,
    candles: model.candles.length,
    historyFrom: fmtDay(model.candles[0]?.time ?? null),
    historyTo: fmtDay(model.candles.at(-1)?.time ?? null),
    ...model.wf,
    thresholdUsedLive: model.edge?.threshold ?? null,
    setups: model.setups,
    limitOrderScenario: {
      costs: MAKER_COSTS,
      note: "Same trades if every entry and exit were limit (maker) orders: optimistic, fills are not guaranteed and stops usually fill as taker.",
      setups: model.setupsMaker.map((x) => ({ setup: x.setup, trades: x.all.trades, avgNetR: x.all.avgNetR, profitFactor: x.all.profitFactor, tStat: x.all.tStat })),
      modelBestThreshold: (() => {
        const b = [...model.wf.brackets.byThreshold].sort((a, z) => (z.all.avgGrossR ?? -9) - (a.all.avgGrossR ?? -9))[0];
        if (!b || b.all.avgGrossR === null || b.all.costPerTradeR === null) return null;
        const ratio = (2 * (MAKER_COSTS.feePctPerSide + MAKER_COSTS.slippagePctPerSide)) / (2 * (model.costs.feePctPerSide + model.costs.slippagePctPerSide));
        return { threshold: b.threshold, trades: b.all.trades, avgNetR: round(b.all.avgGrossR - b.all.costPerTradeR * ratio, 3) };
      })(),
    },
    strongestInputs1h: coefs.slice(0, 6),
    read: readOut(model),
    note: "Walk-forward: each test chunk is predicted by a model fitted only on earlier bars (with a gap so no label overlaps). Bracket trades are non-overlapping, entered at the bar close, stop first if stop and target are inside one candle, costs taken off every trade. One sample period; it can change.",
  };
}

function readOut(model: Awaited<ReturnType<typeof scalpModel>>) {
  const out: string[] = [];
  const d1 = model.wf.direction[`next${model.h1}Bars`] as { accuracyPct: number; alwaysMajorityPct: number; auc: number | null } | null;
  if (d1) out.push(`1h direction: ${d1.accuracyPct}% right out of sample vs ${d1.alwaysMajorityPct}% for always guessing the more common side (AUC ${d1.auc}; 0.5 = no skill).`);
  const dd = d1 as { roundTripCostPct?: number; whenConfident?: { threshold: number; calls: number; hitRatePct: number | null; avgMoveInCallDirectionPct?: number }[] } | null;
  const conf = dd?.whenConfident?.find((w) => w.calls >= 50 && w.avgMoveInCallDirectionPct !== undefined);
  if (conf && dd?.roundTripCostPct !== undefined) {
    out.push(`When confident (${conf.threshold}+, ${conf.calls} calls, ${conf.hitRatePct}% right) price moved on average ${conf.avgMoveInCallDirectionPct}% the called way in 1h, vs ${dd.roundTripCostPct}% round-trip fees and slippage: ${conf.avgMoveInCallDirectionPct! > dd.roundTripCostPct ? "bigger than the costs" : "being right this often does not cover the costs"}.`);
  }
  const best = [...model.wf.brackets.byThreshold].sort((a, b) => (b.all.avgNetR ?? -9) - (a.all.avgNetR ?? -9))[0];
  if (best) out.push(`Model, best confidence level ${best.threshold}: ${best.all.trades} trades, ${best.all.winRatePct}% hit target, ${best.all.lossRatePct}% hit stop, ${best.all.timeoutRatePct}% closed on time, ${best.all.avgNetR}R per trade after costs (${best.all.avgGrossR}R before costs).`);
  out.push(`Costs eat about ${model.wf.brackets.baselineEveryBarLong.costPerTradeR}R per trade with this stop size; taking the bracket on every bar gave ${model.wf.brackets.baselineEveryBarLong.avgNetR}R (long) and ${model.wf.brackets.baselineEveryBarShort.avgNetR}R (short).`);
  for (const x of model.setups) out.push(`${x.setup}: ${x.all.trades} trades, ${x.all.winRatePct}% target / ${x.all.lossRatePct}% stop, ${x.all.avgNetR}R after costs (${x.all.avgGrossR}R before)${x.testedEdge ? " - tested edge" : ""}.`);
  const tradables = [model.edge ? `model at ${model.edge.threshold}+` : null, ...model.setups.filter((x) => x.testedEdge).map((x) => x.setup)].filter(Boolean);
  out.push(tradables.length ? `Live signal trades only: ${tradables.join(", ")}.` : "Nothing was net positive after costs: the live tool will say WAIT and show the levels only. For a direction that has paid after fees, see get_trend_signal (swing trend, holds for days).");
  return out;
}
