import { describe, expect, it } from "vitest";
import { pipValue, positionSize, priceDistance, riskReward, stopDistanceInPips, stopLossAmount } from "../src/index.ts";

describe("positionSize", () => {
  it("sizes a long so the stop loses the planned share of the account", () => {
    const units = positionSize({ accountSize: 10_000, riskPercent: 1, entry: 1.1, stop: 1.095, direction: "long" })!;
    expect(units).toBeCloseTo(100 / 0.005, 6);
  });
  it("converts quote currency to account currency", () => {
    const units = positionSize({ accountSize: 10_000, riskPercent: 1, entry: 1.1, stop: 1.095, direction: "long", quoteToAccountRate: 1.2 })!;
    expect(units).toBeCloseTo(100 / (0.005 * 1.2), 6);
  });
  it("works for shorts and rejects a stop on the wrong side", () => {
    expect(positionSize({ accountSize: 5000, riskPercent: 2, entry: 50, stop: 52, direction: "short" })).toBeCloseTo(50, 9);
    expect(positionSize({ accountSize: 5000, riskPercent: 2, entry: 50, stop: 48, direction: "short" })).toBeNull();
    expect(positionSize({ accountSize: 5000, riskPercent: 2, entry: 50, stop: 52, direction: "long" })).toBeNull();
  });
  it("rejects zero distance, bad risk and non-finite input", () => {
    const ok = { accountSize: 10_000, riskPercent: 1, entry: 1.1, stop: 1.095, direction: "long" as const };
    expect(positionSize({ ...ok, stop: 1.1 })).toBeNull();
    for (const riskPercent of [0, -1, 101, Number.NaN]) expect(positionSize({ ...ok, riskPercent })).toBeNull();
    expect(positionSize({ ...ok, accountSize: Number.POSITIVE_INFINITY })).toBeNull();
    expect(positionSize({ ...ok, direction: "sideways" as never })).toBeNull();
  });
});

describe("riskReward", () => {
  it("is target distance over stop distance", () => {
    expect(riskReward({ entry: 1.1, stop: 1.095, target: 1.11, direction: "long" })).toBeCloseTo(2, 10);
    expect(riskReward({ entry: 1.1, stop: 1.105, target: 1.09, direction: "short" })).toBeCloseTo(2, 10);
  });
  it("requires target on the profit side", () => {
    expect(riskReward({ entry: 1.1, stop: 1.095, target: 1.09, direction: "long" })).toBeNull();
  });
});

describe("stopLossAmount, pipValue and distances", () => {
  it("reports the loss at the stop", () => {
    expect(stopLossAmount({ units: 10_000, entry: 1.1, stop: 1.095, direction: "long", quoteToAccountRate: 1.2 })).toBeCloseTo(60, 8);
  });
  it("values one pip", () => {
    expect(pipValue({ units: 10_000, pipSize: 0.0001, quoteToAccountRate: 1.2 })).toBe(1.2);
    expect(pipValue({ units: 0, pipSize: 0.0001, quoteToAccountRate: 1 })).toBeNull();
  });
  it("measures the stop in pips", () => {
    expect(priceDistance(1.1, 1.095)).toBeCloseTo(0.005, 12);
    expect(stopDistanceInPips(1.1, 1.095, 0.0001)).toBeCloseTo(50, 8);
    expect(stopDistanceInPips(1.1, 1.095, 0)).toBeNull();
  });
});
