import { describe, expect, it } from "vitest";
import { formatWorkingNumber, pipValue, positionSize, riskReward, stopLossAmount, workPipValue, workPositionSize, workRiskReward, workStopLoss } from "../src/index.ts";

const last = (steps: { expression: string }[] | null) => steps![steps!.length - 1]!.expression;

describe("formatWorkingNumber", () => {
  it("groups thousands and removes float noise", () => {
    expect(formatWorkingNumber(20000)).toBe("20,000");
    expect(formatWorkingNumber(1.1 - 1.095)).toBe("0.005");
    expect(formatWorkingNumber(0.1 + 0.2)).toBe("0.3");
    expect(formatWorkingNumber(1234567.891234567)).toBe("1,234,567.891235");
  });
});

describe("workPositionSize", () => {
  const input = { accountSize: 10_000, riskPercent: 1, entry: 1.1, stop: 1.095, direction: "long" as const };
  it("walks through the sum with the user's numbers", () => {
    const steps = workPositionSize(input)!;
    expect(steps.map((s) => s.expression)).toEqual([
      "10,000 x 1% = 100",
      "|1.1 - 1.095| = 0.005",
      "0.005 x 1 = 0.005",
      "100 / 0.005 = 20,000",
    ]);
  });
  it("ends on the same number as positionSize", () => {
    expect(last(workPositionSize(input))).toContain(formatWorkingNumber(positionSize(input)!));
  });
  it("shows the conversion rate when it is not 1", () => {
    const steps = workPositionSize({ ...input, quoteToAccountRate: 1.2 })!;
    expect(steps[2]!.label).toMatch(/account currency/);
    expect(steps[2]!.expression).toBe("0.005 x 1.2 = 0.006");
  });
  it("is null when the calculator is null", () => {
    expect(workPositionSize({ ...input, stop: 1.2 })).toBeNull();
    expect(workPositionSize({ ...input, riskPercent: 0 })).toBeNull();
  });
});

describe("workRiskReward", () => {
  it("shows risk, reward and the ratio", () => {
    const input = { entry: 1.1, stop: 1.095, target: 1.11, direction: "long" as const };
    const steps = workRiskReward(input)!;
    expect(steps[0]!.expression).toBe("|1.1 - 1.095| = 0.005");
    expect(steps[1]!.expression).toBe("|1.11 - 1.1| = 0.01");
    expect(steps[2]!.expression).toBe("0.01 / 0.005 = 2");
    expect(steps[3]!.expression).toBe("risk 1 to win 2");
    expect(riskReward(input)).toBeCloseTo(2, 9);
  });
  it("works for shorts and is null for a wrong-side target", () => {
    expect(workRiskReward({ entry: 100, stop: 102, target: 96, direction: "short" })![2]!.expression).toBe("4 / 2 = 2");
    expect(workRiskReward({ entry: 100, stop: 102, target: 104, direction: "short" })).toBeNull();
  });
});

describe("workStopLoss", () => {
  it("multiplies units by the per-unit loss", () => {
    const input = { units: 10_000, entry: 1.1, stop: 1.095, direction: "long" as const };
    const steps = workStopLoss(input)!;
    expect(steps.map((s) => s.expression)).toEqual(["|1.1 - 1.095| = 0.005", "0.005 x 1 = 0.005", "10,000 x 0.005 = 50"]);
    expect(stopLossAmount(input)).toBeCloseTo(50, 9);
  });
  it("is null for bad input", () => {
    expect(workStopLoss({ units: 0, entry: 1, stop: 0.9, direction: "long" })).toBeNull();
  });
});

describe("workPipValue", () => {
  it("shows the JPY pair example from the study: 100,000 units, 0.01 pip, 1/150 rate", () => {
    const input = { units: 100_000, pipSize: 0.01, quoteToAccountRate: 1 / 150 };
    const steps = workPipValue(input)!;
    expect(steps[0]!.expression).toBe("100,000 x 0.01 = 1,000");
    expect(last(steps)).toBe("1,000 x 0.006667 = 6.666667");
    expect(pipValue(input)).toBeCloseTo(6.6667, 3);
  });
  it("is null for non-positive input", () => {
    expect(workPipValue({ units: 1, pipSize: 0, quoteToAccountRate: 1 })).toBeNull();
  });
});
