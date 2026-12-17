import { px, round } from "../lib/http.js";

export interface RiskInput {
  side: "long" | "short";
  entry: number;
  stopLoss: number;
  takeProfits?: number[];
  leverage?: number;
  /** Position size in coins (e.g. BTC). */
  quantity?: number;
  /** Account balance in quote currency, for position sizing. */
  accountBalance?: number;
  /** % of balance you accept losing if the stop is hit. */
  riskPercent?: number;
  /** Per-side fee, e.g. 0.0005 = 0.05% taker. */
  feeRate?: number;
  maintenanceMarginRate?: number;
  /** Optional historical win rate (0-1) to compute expectancy. */
  winRate?: number;
  currentPrice?: number;
}

/** Approximate isolated-margin liquidation price (ignores fees and funding). */
export function liquidationPrice(side: "long" | "short", entry: number, leverage: number, mmr = 0.005): number {
  return side === "long" ? entry * (1 - 1 / leverage + mmr) : entry * (1 + 1 / leverage - mmr);
}

export function tradeRisk(i: RiskInput) {
  const dir = i.side === "long" ? 1 : -1;
  const fee = i.feeRate ?? 0.0005;
  const mmr = i.maintenanceMarginRate ?? 0.005;
  const warnings: string[] = [];
  if (i.entry <= 0 || i.stopLoss <= 0) throw new Error("entry and stopLoss must be positive");
  if ((i.stopLoss - i.entry) * dir >= 0) throw new Error(`For a ${i.side}, the stop loss must be ${i.side === "long" ? "below" : "above"} entry`);

  const riskPerUnit = Math.abs(i.entry - i.stopLoss);
  const feesPerUnit = (i.entry + i.stopLoss) * fee;
  const riskPerUnitWithFees = riskPerUnit + feesPerUnit;
  const stopDistancePct = (riskPerUnit / i.entry) * 100;

  let quantity = i.quantity;
  let sizing: Record<string, number> | null = null;
  if (i.accountBalance && i.riskPercent) {
    const riskAmount = i.accountBalance * (i.riskPercent / 100);
    const q = riskAmount / riskPerUnitWithFees;
    sizing = {
      riskAmount: round(riskAmount, 2),
      suggestedQuantity: round(q, 6),
      positionValue: round(q * i.entry, 2),
      marginNeeded: i.leverage ? round((q * i.entry) / i.leverage, 2) : NaN,
    };
    if (quantity === undefined) quantity = q;
    if (i.riskPercent > 3) warnings.push(`Risking ${i.riskPercent}% per trade is high; many professional traders keep it at 0.5-2%.`);
  }

  const targets = (i.takeProfits ?? []).map((tp, idx) => {
    if ((tp - i.entry) * dir <= 0) warnings.push(`TP${idx + 1} ${tp} is on the wrong side of entry for a ${i.side}`);
    const reward = (tp - i.entry) * dir;
    const rewardNet = reward - (i.entry + tp) * fee;
    return {
      target: `TP${idx + 1}`,
      price: px(tp),
      movePct: round((reward / i.entry) * 100, 3),
      riskReward: round(reward / riskPerUnit, 2),
      riskRewardAfterFees: round(rewardNet / riskPerUnitWithFees, 2),
      roiOnMarginPct: i.leverage ? round((reward / i.entry) * 100 * i.leverage, 2) : null,
      pnl: quantity ? round(rewardNet * quantity, 2) : null,
    };
  });

  let liq: number | null = null;
  if (i.leverage && i.leverage > 0) {
    liq = liquidationPrice(i.side, i.entry, i.leverage, mmr);
    const stopBeyondLiq = i.side === "long" ? i.stopLoss <= liq : i.stopLoss >= liq;
    if (stopBeyondLiq) warnings.push(`Stop loss ${i.stopLoss} is beyond the estimated liquidation price ${px(liq)}: you would be liquidated before the stop triggers. Lower the leverage or tighten the stop.`);
    const liqDistance = Math.abs(i.entry - liq);
    if (liqDistance < riskPerUnit * 1.5 && !stopBeyondLiq) warnings.push("Liquidation price is close to the stop; a wick or slippage could liquidate the position.");
    if (i.leverage > 20) warnings.push(`${i.leverage}x leverage: a ${round(100 / i.leverage, 2)}% move against you wipes the margin.`);
  }

  const breakeven = i.entry * (1 + dir * 2 * fee);
  const best = targets.length ? Math.max(...targets.map((t) => t.riskReward)) : null;
  if (best !== null && best < 1.5) warnings.push(`Best reward:risk is ${best}; many traders want at least 1.5-2 before taking a trade.`);

  let expectancy: Record<string, number> | null = null;
  if (i.winRate !== undefined && targets.length) {
    const rr = targets[0].riskRewardAfterFees;
    expectancy = {
      winRate: i.winRate,
      firstTargetRR: rr,
      expectancyR: round(i.winRate * rr - (1 - i.winRate), 3),
      breakevenWinRate: round(1 / (1 + rr), 3),
    };
  }

  let current: Record<string, number> | null = null;
  if (i.currentPrice) {
    const upnl = (i.currentPrice - i.entry) * dir;
    current = {
      price: px(i.currentPrice),
      unrealizedPerUnit: px(upnl),
      unrealizedR: round(upnl / riskPerUnit, 2),
      distanceToStopPct: round((Math.abs(i.currentPrice - i.stopLoss) / i.currentPrice) * 100, 3),
      ...(liq ? { distanceToLiquidationPct: round((Math.abs(i.currentPrice - liq) / i.currentPrice) * 100, 3) } : {}),
    };
  }

  return {
    side: i.side,
    entry: px(i.entry),
    stopLoss: px(i.stopLoss),
    stopDistancePct: round(stopDistancePct, 3),
    riskPerUnit: px(riskPerUnit),
    riskPerUnitWithFees: px(riskPerUnitWithFees),
    lossAtStop: quantity ? round(riskPerUnitWithFees * quantity, 2) : null,
    lossAtStopOnMarginPct: i.leverage ? round(stopDistancePct * i.leverage, 2) : null,
    breakevenPriceAfterFees: px(breakeven),
    estimatedLiquidationPrice: liq === null ? null : px(liq),
    leverage: i.leverage ?? null,
    quantity: quantity === undefined ? null : round(quantity, 6),
    sizing,
    targets,
    expectancy,
    current,
    warnings,
    assumptions: `fee ${fee * 100}% per side, maintenance margin ${mmr * 100}%, isolated margin. Liquidation is an estimate; the exchange's own figure wins.`,
  };
}
