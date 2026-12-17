import { multiTimeframe } from "./report.js";
import { aggregatedDerivatives } from "./aggregate.js";
import { derivativesSnapshot } from "./derivatives.js";
import { orderFlow } from "./flow.js";
import { optionsSnapshot } from "./options.js";
import { marketContext } from "./context.js";
import { liquidationHeatmap } from "./heatmap.js";
import { stablecoinSummary } from "./onchain.js";
import { similarSetups } from "./backtest.js";
import { onchainFlows } from "./onchainFlows.js";
import { macroLiquidity } from "./macroLiquidity.js";
import { fearGreed } from "../sources/sentiment.js";
import { stablecoins } from "../sources/onchain.js";
import { normalizeSymbol } from "../lib/symbols.js";
import { px, round, settle } from "../lib/http.js";

const clamp = (x: number, lo = -100, hi = 100) => Math.max(lo, Math.min(hi, x));
const fin = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

export interface SignalInputs {
  technicalScore?: number | null;
  setup?: { matches: number; forward: Record<string, { upPct: number; samples: number } | null> } | null;
  fundingWeighted8hPct?: number | null;
  longShortRatio?: number | null;
  perpBuyPressurePct?: number | null;
  spotBuyPressurePct?: number | null;
  coinbasePremiumPct?: number | null;
  optionsSkew30d?: number | null;
  putCallOi?: number | null;
  fearGreed?: number | null;
  dxyChange5dPct?: number | null;
  spxChange5dPct?: number | null;
  spxCorrelation30d?: number | null;
  stablecoinChange7dPct?: number | null;
  liqAboveUsd3pct?: number | null;
  liqBelowUsd3pct?: number | null;
  /** Exchange netflow over 7 days as % of exchange balance (negative = coins leaving). */
  exchangeNetflow7dPctOfBalance?: number | null;
  mvrv?: number | null;
  netLiquidityChange4wPct?: number | null;
  dealerGammaPositive?: boolean | null;
}

const WEIGHTS: Record<string, number> = { technical: 0.25, orderFlow: 0.12, funding: 0.08, options: 0.08, macro: 0.08, crowdPositioning: 0.06, sentiment: 0.06, liquidity: 0.06, liquidationFuel: 0.06, onchain: 0.08, fedLiquidity: 0.07 };

/**
 * Combines independent evidence into one score (-100..+100) and an estimated chance that price
 * is higher in about 24 hours. The base rate comes from how similar past 1h setups played out;
 * the other factors nudge it by a limited amount. Contrarian factors (funding, crowd, Fear & Greed)
 * count against the crowd.
 */
export function computeSignal(i: SignalInputs) {
  const factors: { factor: string; score: number; weight: number; why: string }[] = [];
  const add = (factor: string, score: number, why: string) => factors.push({ factor, score: Math.round(clamp(score)), weight: WEIGHTS[factor], why });

  if (fin(i.technicalScore)) add("technical", i.technicalScore, `multi-timeframe indicator score ${i.technicalScore}`);
  const flowParts: number[] = [];
  const flowWhy: string[] = [];
  if (fin(i.spotBuyPressurePct) || fin(i.perpBuyPressurePct)) {
    const sp = i.spotBuyPressurePct ?? i.perpBuyPressurePct!, pp = i.perpBuyPressurePct ?? i.spotBuyPressurePct!;
    flowParts.push(clamp((sp * 0.6 + pp * 0.4) * 8, -70, 70));
    flowWhy.push(`24h buy pressure spot ${fin(i.spotBuyPressurePct) ? i.spotBuyPressurePct : "n/a"}%, perp ${fin(i.perpBuyPressurePct) ? i.perpBuyPressurePct : "n/a"}%`);
  }
  if (fin(i.coinbasePremiumPct)) { flowParts.push(clamp(i.coinbasePremiumPct * 400, -30, 30)); flowWhy.push(`Coinbase premium ${i.coinbasePremiumPct}%`); }
  if (flowParts.length) add("orderFlow", flowParts.reduce((a, b) => a + b, 0), flowWhy.join("; "));
  if (fin(i.fundingWeighted8hPct)) add("funding", -((i.fundingWeighted8hPct - 0.01) / 0.03) * 60, `OI-weighted funding ${i.fundingWeighted8hPct}% per 8h (contrarian: crowded longs count against)`);
  if (fin(i.longShortRatio)) add("crowdPositioning", -(i.longShortRatio - 1.2) * 40, `long/short account ratio ${i.longShortRatio} (contrarian)`);
  const opt: number[] = [], optWhy: string[] = [];
  if (fin(i.optionsSkew30d)) { opt.push(clamp(-i.optionsSkew30d * 6, -50, 50)); optWhy.push(`30d put-call skew ${i.optionsSkew30d} pts`); }
  if (fin(i.putCallOi)) { opt.push(clamp((0.7 - i.putCallOi) * 40, -30, 30)); optWhy.push(`put/call OI ${i.putCallOi}`); }
  if (opt.length) add("options", opt.reduce((a, b) => a + b, 0) / opt.length * (opt.length > 1 ? 1.3 : 1), optWhy.join("; "));
  if (fin(i.fearGreed)) add("sentiment", (50 - i.fearGreed) * 1.2, `Fear & Greed ${i.fearGreed} (contrarian)`);
  const mac: number[] = [], macWhy: string[] = [];
  if (fin(i.dxyChange5dPct)) { mac.push(clamp(-i.dxyChange5dPct * 25, -50, 50)); macWhy.push(`dollar index ${i.dxyChange5dPct}% in 5d`); }
  if (fin(i.spxChange5dPct)) { const c = fin(i.spxCorrelation30d) ? Math.max(0, i.spxCorrelation30d) : 0.3; mac.push(clamp(i.spxChange5dPct * 15 * (0.5 + c), -50, 50)); macWhy.push(`S&P 500 ${i.spxChange5dPct}% in 5d`); }
  if (mac.length) add("macro", mac.reduce((a, b) => a + b, 0), macWhy.join("; "));
  if (fin(i.stablecoinChange7dPct)) add("liquidity", clamp(i.stablecoinChange7dPct * 60, -40, 40), `stablecoin supply ${i.stablecoinChange7dPct}% in 7d`);
  if (fin(i.liqAboveUsd3pct) && fin(i.liqBelowUsd3pct) && i.liqAboveUsd3pct + i.liqBelowUsd3pct > 0) {
    const r = (i.liqAboveUsd3pct - i.liqBelowUsd3pct) / (i.liqAboveUsd3pct + i.liqBelowUsd3pct);
    add("liquidationFuel", r * 40, `${round(i.liqAboveUsd3pct / 1e6, 1)}M short liquidations within 3% above vs ${round(i.liqBelowUsd3pct / 1e6, 1)}M long below`);
  }

  const oc: number[] = [], ocWhy: string[] = [];
  if (fin(i.exchangeNetflow7dPctOfBalance)) { oc.push(clamp(-i.exchangeNetflow7dPctOfBalance * 40, -50, 50)); ocWhy.push(`7d exchange netflow ${i.exchangeNetflow7dPctOfBalance}% of exchange balance`); }
  if (fin(i.mvrv)) { oc.push(clamp((1.6 - i.mvrv) * 30, -50, 40)); ocWhy.push(`MVRV ${i.mvrv}`); }
  if (oc.length) add("onchain", oc.reduce((a, b) => a + b, 0), ocWhy.join("; "));
  if (fin(i.netLiquidityChange4wPct)) add("fedLiquidity", clamp(i.netLiquidityChange4wPct * 15, -50, 50), `net dollar liquidity ${i.netLiquidityChange4wPct}% in 4 weeks`);

  const wSum = factors.reduce((a, f) => a + f.weight, 0);
  const composite = wSum ? Math.round(factors.reduce((a, f) => a + f.score * f.weight, 0) / wSum) : 0;
  const non = factors.filter((f) => f.factor !== "technical");
  const nwSum = non.reduce((a, f) => a + f.weight, 0);
  const nonTech = nwSum ? non.reduce((a, f) => a + f.score * f.weight, 0) / nwSum : 0;

  const f24 = i.setup?.forward?.next24Bars ?? null;
  let base = 50, baseWhy = "no usable history, starting from 50%";
  if (f24 && f24.samples >= 10) {
    const k = Math.min(1, f24.samples / 60);
    base = 50 + (f24.upPct - 50) * k * 0.8;
    baseWhy = `similar 1h setups were higher 24h later ${f24.upPct}% of the time (${f24.samples} cases), shrunk toward 50% for sample size`;
  } else if (fin(i.technicalScore)) {
    base = 50 + i.technicalScore * 0.15;
    baseWhy = "few similar setups, base taken from the technical score";
  }
  const probUp = Math.round(clamp(base + nonTech * 0.12, 22, 78));

  const voting = factors.filter((f) => Math.abs(f.score) > 10);
  const agree = voting.length ? voting.filter((f) => Math.sign(f.score) === Math.sign(composite || 1)).length / voting.length : 0;
  const coverage = factors.length / Object.keys(WEIGHTS).length;
  const confidence = Math.abs(composite) >= 30 && agree >= 0.7 && coverage >= 0.7 ? "high" : Math.abs(composite) >= 15 && agree >= 0.6 && coverage >= 0.5 ? "medium" : "low";
  const bias = composite >= 20 ? "bullish" : composite <= -20 ? "bearish" : composite >= 8 ? "slightly bullish" : composite <= -8 ? "slightly bearish" : "neutral";
  const sorted = [...factors].sort((a, b) => Math.abs(b.score * b.weight) - Math.abs(a.score * a.weight));
  return {
    compositeScore: composite,
    bias,
    probabilityUp24hPct: probUp,
    probabilityDown24hPct: 100 - probUp,
    confidence,
    factorAgreementPct: Math.round(agree * 100),
    dataCoveragePct: Math.round(coverage * 100),
    baseRate: { pct: round(base, 1), why: baseWhy },
    strongestFor: sorted.filter((f) => f.score > 10).slice(0, 3).map((f) => `${f.factor}: ${f.why}`),
    strongestAgainst: sorted.filter((f) => f.score < -10).slice(0, 3).map((f) => `${f.factor}: ${f.why}`),
    factors: sorted,
    note: "A weighted reading of independent evidence. The probability is an estimate anchored on past similar setups and capped between 22% and 78%: markets are noisy and no score is a guarantee. Always trade with a stop loss.",
  };
}

/** Collects every input from its own source, then scores. Failed sources just lower coverage. */
export async function signalScore(symbol: string) {
  const s = normalizeSymbol(symbol);
  const isOpt = s.base === "BTC" || s.base === "ETH";
  const { data, errors } = await settle({
    tech: () => multiTimeframe(symbol, ["1h", "4h", "1d"], "auto", 1000),
    agg: () => aggregatedDerivatives(symbol),
    deriv: () => derivativesSnapshot(symbol),
    flow: () => orderFlow(symbol, "1h", 168),
    options: () => (isOpt ? optionsSnapshot(symbol) : Promise.resolve(null)),
    fg: () => fearGreed(1),
    ctx: () => marketContext(symbol),
    stables: () => stablecoins(),
    heat: () => liquidationHeatmap(symbol),
    onchain: async () => (isOpt ? onchainFlows(symbol) : null),
    liquidity: () => macroLiquidity(symbol),
  });
  const inputs = signalInputs({ ...data, setup: data.tech?.candlesByTf["1h"] ? safeSetups(data.tech.candlesByTf["1h"]!) : null, stables: data.stables ? stablecoinSummary(data.stables) : null });
  const sig = computeSignal(inputs);
  const t4 = data.tech?.analyses.find((a) => a.timeframe === "4h");
  return {
    symbol: s.linear,
    price: px(data.tech?.analyses[0]?.close ?? NaN),
    ...sig,
    keyLevels4h: t4
      ? {
          support: t4.levels.supports[0]?.price ?? null,
          resistance: t4.levels.resistances[0]?.price ?? null,
          structureBias: t4.structure.currentBias,
          lastBreak: t4.structure.lastBreak,
          viewFlips: t4.structure.invalidation,
        }
      : null,
    errors: [...errors, ...(data.tech?.errors ?? [])],
  };
}

function safeSetups(c: Parameters<typeof similarSetups>[0]) {
  try { return similarSetups(c, [6, 12, 24]); } catch { return null; }
}

type Pieces = {
  tech?: Awaited<ReturnType<typeof multiTimeframe>>;
  setup?: ReturnType<typeof similarSetups> | null;
  agg?: Awaited<ReturnType<typeof aggregatedDerivatives>>;
  deriv?: Awaited<ReturnType<typeof derivativesSnapshot>>;
  flow?: Awaited<ReturnType<typeof orderFlow>>;
  options?: Awaited<ReturnType<typeof optionsSnapshot>> | null;
  fg?: { value: number }[];
  ctx?: Awaited<ReturnType<typeof marketContext>>;
  stables?: ReturnType<typeof stablecoinSummary> | null;
  heat?: Awaited<ReturnType<typeof liquidationHeatmap>>;
  onchain?: Awaited<ReturnType<typeof onchainFlows>> | null;
  liquidity?: Awaited<ReturnType<typeof macroLiquidity>> | null;
};

/** Pulls the numbers the score needs out of the tools' outputs. */
export function signalInputs(p: Pieces): SignalInputs {
  const mo = p.options?.termStructure?.find((t) => t.daysToExpiry >= 20) ?? p.options?.termStructure?.[0];
  const macro = (p.ctx?.macroAssets ?? {}) as Record<string, { change5dPct: number } | undefined>;
  const corr = (p.ctx?.correlations ?? {}) as Record<string, { last30d: number | null } | undefined>;
  const w3 = p.heat?.withinPct?.["3"];
  return {
    technicalScore: p.tech?.confluence.score ?? null,
    setup: p.setup ?? null,
    fundingWeighted8hPct: p.agg?.oiWeightedFunding8hPct ?? null,
    longShortRatio: p.deriv?.longShortRatios.binanceAllAccounts ?? p.deriv?.longShortRatios.bybitAllAccounts ?? null,
    perpBuyPressurePct: p.flow?.perp?.last24?.buyPressurePct ?? null,
    spotBuyPressurePct: p.flow?.spot?.last24?.buyPressurePct ?? null,
    coinbasePremiumPct: (p.flow?.coinbasePremium?.avg24hPct as number | undefined) ?? null,
    optionsSkew30d: mo?.skew10PctPts ?? null,
    putCallOi: p.options?.putCallRatio.openInterest ?? null,
    fearGreed: p.fg?.[0]?.value ?? null,
    dxyChange5dPct: macro.DXY?.change5dPct ?? null,
    spxChange5dPct: macro.SP500?.change5dPct ?? null,
    spxCorrelation30d: corr.SP500?.last30d ?? null,
    stablecoinChange7dPct: p.stables?.change7dPct ?? null,
    liqAboveUsd3pct: w3?.above ?? null,
    liqBelowUsd3pct: w3?.below ?? null,
    exchangeNetflow7dPctOfBalance: (() => {
      const f = (p.onchain as { exchangeFlows?: { netflow7dExcludingUnusualCoins: number; exchangeBalanceCoins: number | null } | null } | null | undefined)?.exchangeFlows;
      return f && f.exchangeBalanceCoins ? round((f.netflow7dExcludingUnusualCoins / f.exchangeBalanceCoins) * 100, 3) : null;
    })(),
    mvrv: (p.onchain as { valuation?: { mvrv: number } | null } | null | undefined)?.valuation?.mvrv ?? null,
    netLiquidityChange4wPct: p.liquidity?.netLiquidity?.change4w?.pct ?? null,
    dealerGammaPositive: p.options?.gammaExposure ? p.options.gammaExposure.regime === "positive" : null,
  };
}
