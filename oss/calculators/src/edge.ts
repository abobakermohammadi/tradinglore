/**
 * Break-even win rate, drawdown recovery and expectancy in R. "R" is the amount risked on one trade,
 * so a 2R win makes twice what a 1R loss costs. Pure and deterministic. Education only: these are
 * arithmetic identities, not forecasts, and they say nothing about whether a real strategy has an edge.
 * All rates are fractions (0.4 is 40%) unless a name says Percent.
 */

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/**
 * Win rate needed to break even at a reward-to-risk ratio, with an optional cost per trade in R
 * (fees and slippage, charged on every trade, win or lose): `(1 + cost) / (rewardToRisk + 1)`.
 * Returns a fraction, or null for a ratio at or below 0, a negative cost, or when the answer would be 100% or more.
 */
export function breakevenWinRate(rewardToRisk: number, costInR = 0): number | null {
  if (!finite(rewardToRisk) || rewardToRisk <= 0 || !finite(costInR) || costInR < 0) return null;
  const p = (1 + costInR) / (rewardToRisk + 1);
  return p < 1 ? p : null;
}

export interface BreakevenRow { rewardToRisk: number; winRate: number | null; /** Losses per win you can afford: (1-p)/p. */ lossesPerWin: number | null }

/** Break-even rows for a list of ratios. Ratios that cannot break even come back with null rates. */
export function breakevenTable(ratios: readonly number[], costInR = 0): BreakevenRow[] {
  return ratios.map((rewardToRisk) => {
    const winRate = breakevenWinRate(rewardToRisk, costInR);
    return { rewardToRisk, winRate, lossesPerWin: winRate === null ? null : (1 - winRate) / winRate };
  });
}

/** Gain needed to get back to even after losing `lossPercent` of the account: `L / (1 - L)`, as a percentage. Null outside 0 to under 100. */
export function gainToRecover(lossPercent: number): number | null {
  if (!finite(lossPercent) || lossPercent <= 0 || lossPercent >= 100) return null;
  const l = lossPercent / 100;
  return (l / (1 - l)) * 100;
}

/** The loss that a given gain would exactly undo: `G / (1 + G)`, as a percentage. Null for a gain at or below 0. */
export function lossRecoveredBy(gainPercent: number): number | null {
  if (!finite(gainPercent) || gainPercent <= 0) return null;
  const g = gainPercent / 100;
  return (g / (1 + g)) * 100;
}

export interface RecoveryPoint { lossPercent: number; gainPercent: number; /** Account left after the loss, as a percentage of the start. */ remainingPercent: number }

/** Points for a recovery curve, from `from` to `to` percent loss in `step` steps. */
export function recoveryCurve(from = 5, to = 90, step = 5): RecoveryPoint[] {
  if (!finite(from) || !finite(to) || !finite(step) || step <= 0 || from <= 0 || to >= 100 || from > to) return [];
  const points: RecoveryPoint[] = [];
  for (let loss = from; loss <= to + 1e-9; loss += step) {
    const l = Math.round(loss * 1e6) / 1e6;
    points.push({ lossPercent: l, gainPercent: gainToRecover(l)!, remainingPercent: 100 - l });
  }
  return points;
}

export interface ExpectancyInput {
  /** Share of trades that win, 0 to 100. */
  winRatePercent: number;
  /** Average win in R (2 means twice the amount risked). */
  avgWinR: number;
  /** Average loss in R. Default 1. */
  avgLossR?: number;
  /** Fees and slippage per trade in R, charged on every trade. Default 0. */
  costInR?: number;
}

export interface ExpectancyResult {
  /** Average result per trade in R, after costs. */
  expectancyR: number;
  /** Average result per trade before costs. */
  grossExpectancyR: number;
  /** Gross wins divided by gross losses, before costs. Null when there are no losses. */
  profitFactor: number | null;
  /** Win rate that would bring expectancy to zero for these averages, as a percentage. Null when it would be 100% or more. */
  breakevenWinRatePercent: number | null;
}

/** `winRate x avgWin - (1 - winRate) x avgLoss - cost`, in R. Null for rates outside 0 to 100 or non-positive averages. */
export function expectancy(input: ExpectancyInput): ExpectancyResult | null {
  const { winRatePercent, avgWinR, avgLossR = 1, costInR = 0 } = input ?? ({} as ExpectancyInput);
  if (!finite(winRatePercent) || winRatePercent < 0 || winRatePercent > 100) return null;
  if (!finite(avgWinR) || avgWinR <= 0 || !finite(avgLossR) || avgLossR <= 0 || !finite(costInR) || costInR < 0) return null;
  const p = winRatePercent / 100;
  const gross = p * avgWinR - (1 - p) * avgLossR;
  const loss = (1 - p) * avgLossR;
  const be = (avgLossR + costInR) / (avgWinR + avgLossR);
  return {
    expectancyR: gross - costInR,
    grossExpectancyR: gross,
    profitFactor: loss > 0 ? (p * avgWinR) / loss : null,
    breakevenWinRatePercent: be < 1 ? be * 100 : null,
  };
}
