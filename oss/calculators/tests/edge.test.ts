import { describe, expect, it } from "vitest";
import { breakevenTable, breakevenWinRate, expectancy, gainToRecover, lossRecoveredBy, recoveryCurve } from "../src/index.ts";

describe("breakevenWinRate", () => {
  it("is 1 / (R + 1) with no costs", () => {
    expect(breakevenWinRate(1)).toBeCloseTo(0.5, 12);
    expect(breakevenWinRate(2)).toBeCloseTo(1 / 3, 12);
    expect(breakevenWinRate(3)).toBeCloseTo(0.25, 12);
    expect(breakevenWinRate(0.5)).toBeCloseTo(2 / 3, 12);
  });
  it("rises with a cost per trade", () => {
    expect(breakevenWinRate(2, 0.1)).toBeCloseTo(1.1 / 3, 12);
    expect(breakevenWinRate(1, 0.2)).toBeCloseTo(0.6, 12);
  });
  it("is null when break-even is impossible or input is bad", () => {
    expect(breakevenWinRate(1, 1)).toBeNull(); // (1+1)/2 = 100%
    expect(breakevenWinRate(0.5, 0.6)).toBeNull();
    for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) expect(breakevenWinRate(bad)).toBeNull();
    expect(breakevenWinRate(2, -0.1)).toBeNull();
  });
  it("makes expectancy zero at the break-even rate", () => {
    for (const [r, c] of [[2, 0], [1.5, 0.1], [4, 0.25]] as const) {
      const p = breakevenWinRate(r, c)!;
      expect(expectancy({ winRatePercent: p * 100, avgWinR: r, costInR: c })!.expectancyR).toBeCloseTo(0, 10);
    }
  });
  it("builds a table", () => {
    const rows = breakevenTable([1, 2, 3]);
    expect(rows.map((r) => Math.round(r.winRate! * 100))).toEqual([50, 33, 25]);
    expect(rows[1]!.lossesPerWin).toBeCloseTo(2, 12);
    expect(breakevenTable([1], 1)[0]).toEqual({ rewardToRisk: 1, winRate: null, lossesPerWin: null });
    expect(breakevenTable([])).toEqual([]);
  });
});

describe("drawdown recovery", () => {
  it("needs L / (1 - L) to recover", () => {
    expect(gainToRecover(10)).toBeCloseTo(11.111111, 5);
    expect(gainToRecover(20)).toBeCloseTo(25, 10);
    expect(gainToRecover(30)).toBeCloseTo(42.857143, 5);
    expect(gainToRecover(50)).toBeCloseTo(100, 10);
    expect(gainToRecover(90)).toBeCloseTo(900, 8);
  });
  it("rejects 0, negatives and 100 or more", () => {
    for (const bad of [0, -5, 100, 150, Number.NaN]) expect(gainToRecover(bad)).toBeNull();
  });
  it("lossRecoveredBy is the inverse", () => {
    expect(lossRecoveredBy(100)).toBeCloseTo(50, 10);
    for (const l of [5, 25, 63]) expect(lossRecoveredBy(gainToRecover(l)!)).toBeCloseTo(l, 9);
    expect(lossRecoveredBy(0)).toBeNull();
  });
  it("makes a curve", () => {
    const c = recoveryCurve(10, 50, 10);
    expect(c.map((p) => p.lossPercent)).toEqual([10, 20, 30, 40, 50]);
    expect(c[4]).toMatchObject({ gainPercent: 100, remainingPercent: 50 });
    expect(recoveryCurve(5, 120)).toEqual([]);
    expect(recoveryCurve(5, 90, 0)).toEqual([]);
    expect(recoveryCurve().length).toBe(18);
  });
});

describe("expectancy", () => {
  it("is p x win - (1 - p) x loss", () => {
    const r = expectancy({ winRatePercent: 40, avgWinR: 2 })!;
    expect(r.expectancyR).toBeCloseTo(0.2, 12);
    expect(r.profitFactor).toBeCloseTo(0.8 / 0.6, 12);
    expect(r.breakevenWinRatePercent).toBeCloseTo(100 / 3, 10);
  });
  it("subtracts costs and uses the average loss", () => {
    const r = expectancy({ winRatePercent: 50, avgWinR: 1.5, avgLossR: 0.8, costInR: 0.05 })!;
    expect(r.grossExpectancyR).toBeCloseTo(0.5 * 1.5 - 0.5 * 0.8, 12);
    expect(r.expectancyR).toBeCloseTo(0.35 - 0.05, 12);
  });
  it("handles the edges", () => {
    expect(expectancy({ winRatePercent: 100, avgWinR: 1 })!.profitFactor).toBeNull();
    expect(expectancy({ winRatePercent: 0, avgWinR: 3 })!.expectancyR).toBe(-1);
    expect(expectancy({ winRatePercent: 0, avgWinR: 3 })!.profitFactor).toBe(0);
    expect(expectancy({ winRatePercent: 50, avgWinR: 1, costInR: 1 })!.breakevenWinRatePercent).toBeNull();
  });
  it("is null for bad input", () => {
    for (const bad of [{ winRatePercent: -1, avgWinR: 2 }, { winRatePercent: 101, avgWinR: 2 }, { winRatePercent: 50, avgWinR: 0 }, { winRatePercent: 50, avgWinR: 2, avgLossR: 0 }, { winRatePercent: 50, avgWinR: 2, costInR: -1 }, { winRatePercent: Number.NaN, avgWinR: 2 }]) expect(expectancy(bad)).toBeNull();
    expect(expectancy(undefined as never)).toBeNull();
  });
});
