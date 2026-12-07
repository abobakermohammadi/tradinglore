/**
 * Monte Carlo risk-of-ruin maths. Pure: no imports, no React, no app code.
 * Safe to copy into an MIT package as-is.
 *
 * Model: every trade risks a fixed percent of the CURRENT equity. A win adds riskPct x rewardRisk,
 * a loss takes riskPct. A path is "ruined" the first time its equity sits ruinDrawdownPct or more
 * below its own highest point. A ruined path stops trading and stays where it ended.
 * Equity starts at 1 (100%) and is capped at 1e12 so extreme inputs never overflow.
 */

export type RuinInputs = {
  /** Chance a trade wins, 0 to 100. */
  winRatePct: number;
  /** Reward for each 1 risked, e.g. 2 for 1:2. */
  rewardRisk: number;
  /** Percent of current equity risked on each trade. */
  riskPct: number;
  /** Trades in each simulated run. */
  trades: number;
  /** Drawdown from the equity peak that counts as ruin, 1 to 99. Default 50. */
  ruinDrawdownPct: number;
};

export type RuinResult = {
  paths: number;
  /** Trades per path. Each curve has trades + 1 points, the first being 1. */
  trades: number;
  curves: Float64Array[];
  ruined: boolean[];
  /** 0 to 1. */
  ruinProbability: number;
  /** Per-step percentile curves across all paths. */
  p5: Float64Array;
  p50: Float64Array;
  p95: Float64Array;
  endingMedian: number;
  endingP5: number;
  endingP95: number;
  /** Max drawdown of every path as a fraction 0 to 1, sorted ascending. */
  maxDrawdowns: Float64Array;
  drawdownMedian: number;
  drawdownP90: number;
  drawdownWorst: number;
  /** Counts of paths by max drawdown in ten 10-point bins: 0-10%, 10-20% ... 90-100%. */
  drawdownHistogram: number[];
};

export const DEFAULT_PATHS = 1000;
export const EQUITY_CAP = 1e12;

export const DEFAULT_INPUTS: RuinInputs = { winRatePct: 50, rewardRisk: 1, riskPct: 10, trades: 100, ruinDrawdownPct: 50 };

/** Small fast seeded generator. Same seed gives the same sequence in every browser and in Node. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Returns a plain-language problem with the inputs, or null when they are fine. */
export function validateInputs(i: RuinInputs): string | null {
  const ok = (n: number) => Number.isFinite(n);
  if (![i.winRatePct, i.rewardRisk, i.riskPct, i.trades, i.ruinDrawdownPct].every(ok)) return "Enter a number in every box.";
  if (i.winRatePct < 0 || i.winRatePct > 100) return "Win rate must be between 0 and 100.";
  if (i.rewardRisk <= 0 || i.rewardRisk > 50) return "Reward to risk must be above 0 and at most 50.";
  if (i.riskPct <= 0 || i.riskPct > 50) return "Risk per trade must be above 0 and at most 50 percent.";
  if (!Number.isInteger(i.trades) || i.trades < 10 || i.trades > 1000) return "Number of trades must be a whole number from 10 to 1000.";
  if (i.ruinDrawdownPct < 1 || i.ruinDrawdownPct > 99) return "Ruin threshold must be between 1 and 99 percent.";
  return null;
}

/** Average result per trade in R (the amount risked), before compounding. */
export function expectancyR(winRatePct: number, rewardRisk: number): number {
  const w = winRatePct / 100;
  return w * rewardRisk - (1 - w);
}

/** Average compounded growth per trade, as a fraction. Below 0 means the account shrinks over time. */
export function growthPerTrade(winRatePct: number, rewardRisk: number, riskPct: number): number {
  const w = winRatePct / 100;
  const f = riskPct / 100;
  return Math.exp(w * Math.log1p(f * rewardRisk) + (1 - w) * Math.log1p(-f)) - 1;
}

/** Value at quantile q (0 to 1) of an ascending-sorted array, interpolating between neighbours. */
export function quantileSorted(sorted: ArrayLike<number>, q: number): number {
  const n = sorted.length;
  if (n === 0) return NaN;
  const pos = Math.min(Math.max(q, 0), 1) * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.min(n - 1, lo + 1);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function simulate(inputs: RuinInputs, seed: number, paths: number = DEFAULT_PATHS): RuinResult {
  const problem = validateInputs(inputs);
  if (problem) throw new RangeError(problem);
  const rand = mulberry32(seed);
  const winChance = inputs.winRatePct / 100;
  const winFactor = 1 + (inputs.riskPct / 100) * inputs.rewardRisk;
  const lossFactor = 1 - inputs.riskPct / 100;
  const ruinLine = inputs.ruinDrawdownPct / 100;
  const steps = inputs.trades;

  const curves: Float64Array[] = [];
  const ruined: boolean[] = [];
  const maxDrawdowns = new Float64Array(paths);
  let ruinCount = 0;

  for (let p = 0; p < paths; p++) {
    const curve = new Float64Array(steps + 1);
    let equity = 1;
    let peak = 1;
    let maxDd = 0;
    let dead = false;
    curve[0] = 1;
    for (let s = 1; s <= steps; s++) {
      const win = rand() < winChance; // always drawn, so a path's dice do not depend on when others end
      if (!dead) {
        equity = Math.min(EQUITY_CAP, equity * (win ? winFactor : lossFactor));
        if (equity > peak) peak = equity;
        const dd = 1 - equity / peak;
        if (dd > maxDd) maxDd = dd;
        if (dd >= ruinLine) dead = true;
      }
      curve[s] = equity;
    }
    curves.push(curve);
    ruined.push(dead);
    if (dead) ruinCount++;
    maxDrawdowns[p] = maxDd;
  }

  const p5 = new Float64Array(steps + 1);
  const p50 = new Float64Array(steps + 1);
  const p95 = new Float64Array(steps + 1);
  const column = new Float64Array(paths);
  for (let s = 0; s <= steps; s++) {
    for (let p = 0; p < paths; p++) column[p] = curves[p][s];
    column.sort();
    p5[s] = quantileSorted(column, 0.05);
    p50[s] = quantileSorted(column, 0.5);
    p95[s] = quantileSorted(column, 0.95);
  }

  maxDrawdowns.sort();
  const histogram = new Array<number>(10).fill(0);
  for (let p = 0; p < paths; p++) histogram[Math.min(9, Math.floor(maxDrawdowns[p] * 10))]++;

  return {
    paths,
    trades: steps,
    curves,
    ruined,
    ruinProbability: ruinCount / paths,
    p5,
    p50,
    p95,
    endingMedian: p50[steps],
    endingP5: p5[steps],
    endingP95: p95[steps],
    maxDrawdowns,
    drawdownMedian: quantileSorted(maxDrawdowns, 0.5),
    drawdownP90: quantileSorted(maxDrawdowns, 0.9),
    drawdownWorst: maxDrawdowns[paths - 1],
    drawdownHistogram: histogram,
  };
}
