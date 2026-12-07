/**
 * Position-sizing and risk maths for traders. Pure functions, no dependencies.
 *
 * Every function returns `null` when the inputs cannot describe a real trade
 * (non-finite or non-positive numbers, a stop on the wrong side of the entry,
 * zero distance, risk outside 0-100%). It never throws and never returns NaN.
 *
 * Education only. Results exclude fees, slippage, contract rules and broker
 * settings, and are not financial advice.
 */

export type Direction = "long" | "short";

const positive = (...values: number[]): boolean => values.every((v) => Number.isFinite(v) && v > 0);
const isDirection = (d: unknown): d is Direction => d === "long" || d === "short";
/** True when the stop sits on the losing side of the entry for the direction. */
const stopIsOnLossSide = (entry: number, stop: number, direction: Direction): boolean =>
  direction === "long" ? stop < entry : stop > entry;

/** Absolute price distance between two prices. */
export function priceDistance(a: number, b: number): number {
  return Math.abs(a - b);
}

export interface PositionSizeInput {
  /** Account value in account currency. */
  accountSize: number;
  /** Share of the account you accept losing if the stop is hit, as a percentage (1 = 1%). */
  riskPercent: number;
  entry: number;
  stop: number;
  direction: Direction;
  /** Quote currency to account currency rate. Use 1 when they are the same. Default 1. */
  quoteToAccountRate?: number;
}

/**
 * Units to trade so that hitting the stop loses `riskPercent` of the account:
 * `(accountSize * riskPercent / 100) / (|entry - stop| * quoteToAccountRate)`.
 */
export function positionSize(input: PositionSizeInput): number | null {
  const { accountSize, riskPercent, entry, stop, direction, quoteToAccountRate = 1 } = input;
  if (!positive(accountSize, riskPercent, entry, stop, quoteToAccountRate) || riskPercent > 100) return null;
  if (!isDirection(direction) || !stopIsOnLossSide(entry, stop, direction)) return null;
  const distance = priceDistance(entry, stop);
  if (!(distance > 0)) return null;
  const result = (accountSize * riskPercent / 100) / (distance * quoteToAccountRate);
  return Number.isFinite(result) ? result : null;
}

export interface RiskRewardInput {
  entry: number;
  stop: number;
  target: number;
  direction: Direction;
}

/** Reward to risk: `|target - entry| / |entry - stop|`. 2 means 2 units of reward per 1 of risk. */
export function riskReward(input: RiskRewardInput): number | null {
  const { entry, stop, target, direction } = input;
  if (!positive(entry, stop, target) || !isDirection(direction)) return null;
  const targetOnProfitSide = direction === "long" ? target > entry : target < entry;
  const distance = priceDistance(entry, stop);
  if (!stopIsOnLossSide(entry, stop, direction) || !targetOnProfitSide || !(distance > 0)) return null;
  const result = Math.abs(target - entry) / distance;
  return Number.isFinite(result) ? result : null;
}

export interface StopLossInput {
  units: number;
  entry: number;
  stop: number;
  direction: Direction;
  quoteToAccountRate?: number;
}

/** Loss in account currency if the stop fills exactly: `units * |entry - stop| * rate`. */
export function stopLossAmount(input: StopLossInput): number | null {
  const { units, entry, stop, direction, quoteToAccountRate = 1 } = input;
  if (!positive(units, entry, stop, quoteToAccountRate) || !isDirection(direction)) return null;
  if (!stopIsOnLossSide(entry, stop, direction)) return null;
  const distance = priceDistance(entry, stop);
  if (!(distance > 0)) return null;
  const result = units * distance * quoteToAccountRate;
  return Number.isFinite(result) ? result : null;
}

export interface PipValueInput {
  /** Position size in base-currency units. */
  units: number;
  /** Size of one pip in price terms, for example 0.0001 (0.01 for JPY pairs). */
  pipSize: number;
  /** Quote currency to account currency rate. Use 1 when they are the same. */
  quoteToAccountRate: number;
}

/** Value of one pip in account currency: `units * pipSize * rate`. */
export function pipValue(input: PipValueInput): number | null {
  const { units, pipSize, quoteToAccountRate } = input;
  if (!positive(units, pipSize, quoteToAccountRate)) return null;
  const result = units * pipSize * quoteToAccountRate;
  return Number.isFinite(result) ? result : null;
}

/** Distance between entry and stop expressed in pips. */
export function stopDistanceInPips(entry: number, stop: number, pipSize: number): number | null {
  if (!positive(entry, stop, pipSize)) return null;
  return priceDistance(entry, stop) / pipSize;
}
export * from "./futures.ts";
export * from "./occ.ts";
export * from "./orders.ts";
export * from "./workings.ts";
export * from "./edge.ts";
export * from "./kelly.ts";
