/**
 * Kelly fraction and futures tick value. Pure functions, `null` for inputs that cannot describe a real case.
 * Education only. Full Kelly is a theoretical ceiling, not a recommended bet size.
 */

const finite = (...v: number[]): boolean => v.every((x) => Number.isFinite(x));

export interface KellyInput {
  /** Chance a trade wins, 0 to 100 (exclusive of the ends). */
  winRatePercent: number;
  /** Average win divided by average loss, e.g. 2 for 1:2. Must be above 0. */
  payoffRatio: number;
}

/**
 * Kelly fraction of equity to risk: `p - (1 - p) / b`.
 * Returns a fraction (0.1 = 10%). Negative means the edge is negative; the caller decides to bet 0.
 */
export function kellyFraction(input: KellyInput): number | null {
  const { winRatePercent, payoffRatio } = input;
  if (!finite(winRatePercent, payoffRatio) || payoffRatio <= 0 || winRatePercent <= 0 || winRatePercent >= 100) return null;
  const p = winRatePercent / 100;
  return p - (1 - p) / payoffRatio;
}

/** A fraction of full Kelly (half Kelly is common). Clamped at 0 so a negative edge never suggests a bet. */
export function fractionalKelly(input: KellyInput, multiplier = 0.5): number | null {
  const full = kellyFraction(input);
  if (full === null || !Number.isFinite(multiplier) || multiplier <= 0 || multiplier > 1) return null;
  return Math.max(0, full) * multiplier;
}

export interface TickValueInput {
  /** Smallest price step, e.g. 0.25 for ES. */
  tickSize: number;
  /** Currency value of one full price point per contract, e.g. 50 for ES. */
  pointValue: number;
}

/** Currency value of one tick per contract: `tickSize * pointValue`. */
export function tickValue(input: TickValueInput): number | null {
  const { tickSize, pointValue } = input;
  if (!finite(tickSize, pointValue) || tickSize <= 0 || pointValue <= 0) return null;
  return tickSize * pointValue;
}

/** Number of ticks between two prices, rounded to the nearest whole tick. */
export function ticksBetween(a: number, b: number, tickSize: number): number | null {
  if (!finite(a, b, tickSize) || tickSize <= 0) return null;
  return Math.round(Math.abs(a - b) / tickSize);
}
