/**
 * "Show your working": the same maths as positionSize, riskReward, stopLossAmount and pipValue, laid out as
 * numbered steps with the caller's own numbers. Each function returns null when the plain calculator would.
 * Pure and deterministic. Education only.
 */
import { pipValue, positionSize, riskReward, stopLossAmount, type PipValueInput, type PositionSizeInput, type RiskRewardInput, type StopLossInput } from "./index.ts";

export interface WorkingStep {
  /** What this step finds, in plain words. */
  label: string;
  /** The sum with the real numbers, ending in the result. */
  expression: string;
}

/** Number as shown in a working line: grouped thousands, up to 6 decimals, no float noise. */
export function formatWorkingNumber(value: number): string {
  const clean = Math.round(value * 1e9) / 1e9;
  return clean.toLocaleString("en-US", { maximumFractionDigits: 6 });
}
const f = formatWorkingNumber;
const abs = (a: number, b: number) => Math.abs(a - b);

/** Steps for the position size calculator. */
export function workPositionSize(input: PositionSizeInput): WorkingStep[] | null {
  const units = positionSize(input);
  if (units === null) return null;
  const { accountSize, riskPercent, entry, stop, quoteToAccountRate = 1 } = input;
  const risk = (accountSize * riskPercent) / 100;
  const distance = abs(entry, stop);
  const perUnit = distance * quoteToAccountRate;
  return [
    { label: "Money you accept losing", expression: `${f(accountSize)} x ${f(riskPercent)}% = ${f(risk)}` },
    { label: "Distance from entry to stop", expression: `|${f(entry)} - ${f(stop)}| = ${f(distance)}` },
    { label: quoteToAccountRate === 1 ? "Loss per unit if the stop fills (same currency)" : "Loss per unit in your account currency", expression: `${f(distance)} x ${f(quoteToAccountRate)} = ${f(perUnit)}` },
    { label: "Units to trade", expression: `${f(risk)} / ${f(perUnit)} = ${f(units)}` },
  ];
}

/** Steps for the risk to reward calculator. */
export function workRiskReward(input: RiskRewardInput): WorkingStep[] | null {
  const ratio = riskReward(input);
  if (ratio === null) return null;
  const { entry, stop, target } = input;
  const risk = abs(entry, stop);
  const reward = abs(target, entry);
  return [
    { label: "Risk: distance from entry to stop", expression: `|${f(entry)} - ${f(stop)}| = ${f(risk)}` },
    { label: "Reward: distance from entry to target", expression: `|${f(target)} - ${f(entry)}| = ${f(reward)}` },
    { label: "Reward divided by risk", expression: `${f(reward)} / ${f(risk)} = ${f(ratio)}` },
    { label: "Read as", expression: `risk 1 to win ${f(ratio)}` },
  ];
}

/** Steps for the stop loss calculator. */
export function workStopLoss(input: StopLossInput): WorkingStep[] | null {
  const loss = stopLossAmount(input);
  if (loss === null) return null;
  const { units, entry, stop, quoteToAccountRate = 1 } = input;
  const distance = abs(entry, stop);
  const perUnit = distance * quoteToAccountRate;
  return [
    { label: "Distance from entry to stop", expression: `|${f(entry)} - ${f(stop)}| = ${f(distance)}` },
    { label: quoteToAccountRate === 1 ? "Loss per unit (same currency)" : "Loss per unit in your account currency", expression: `${f(distance)} x ${f(quoteToAccountRate)} = ${f(perUnit)}` },
    { label: "Loss on the whole position", expression: `${f(units)} x ${f(perUnit)} = ${f(loss)}` },
  ];
}

/** Steps for the pip value calculator. */
export function workPipValue(input: PipValueInput): WorkingStep[] | null {
  const value = pipValue(input);
  if (value === null) return null;
  const { units, pipSize, quoteToAccountRate } = input;
  const inQuote = units * pipSize;
  return [
    { label: "One pip, in the quote currency", expression: `${f(units)} x ${f(pipSize)} = ${f(inQuote)}` },
    { label: quoteToAccountRate === 1 ? "Convert to your account currency (same currency)" : "Convert to your account currency", expression: `${f(inQuote)} x ${f(quoteToAccountRate)} = ${f(value)}` },
  ];
}
