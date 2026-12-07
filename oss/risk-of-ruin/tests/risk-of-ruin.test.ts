import { describe, expect, it } from "vitest";
import { DEFAULT_INPUTS, expectancyR, growthPerTrade, mulberry32, quantileSorted, simulate, validateInputs, type RuinInputs } from "../src/index.ts";

const base: RuinInputs = { ...DEFAULT_INPUTS };

describe("mulberry32", () => {
  it("repeats for the same seed and differs for another", () => {
    const a = mulberry32(42), b = mulberry32(42), c = mulberry32(43);
    const xs = [a(), a(), a()], ys = [b(), b(), b()], zs = [c(), c(), c()];
    expect(xs).toEqual(ys);
    expect(xs).not.toEqual(zs);
    for (const v of xs) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
  });
  it("is roughly uniform", () => {
    const r = mulberry32(7);
    let sum = 0;
    for (let i = 0; i < 20000; i++) sum += r();
    expect(sum / 20000).toBeGreaterThan(0.49);
    expect(sum / 20000).toBeLessThan(0.51);
  });
});

describe("simulate", () => {
  it("is deterministic for a seed", () => {
    const a = simulate(base, 1234), b = simulate(base, 1234);
    expect(a.ruinProbability).toBe(b.ruinProbability);
    expect(Array.from(a.p50)).toEqual(Array.from(b.p50));
    expect(Array.from(a.curves[17])).toEqual(Array.from(b.curves[17]));
  });
  it("changes when the seed changes", () => {
    expect(Array.from(simulate(base, 1).curves[0])).not.toEqual(Array.from(simulate(base, 2).curves[0]));
  });
  it("has 1000 curves of trades + 1 points starting at 1", () => {
    const r = simulate(base, 5);
    expect(r.curves).toHaveLength(1000);
    expect(r.curves[0]).toHaveLength(101);
    expect(r.curves[999][0]).toBe(1);
  });
  it("a 100% win rate never ruins and always grows", () => {
    const r = simulate({ ...base, winRatePct: 100 }, 9);
    expect(r.ruinProbability).toBe(0);
    expect(r.drawdownWorst).toBe(0);
    expect(r.endingMedian).toBeCloseTo(Math.pow(1.1, 100), 3);
  });
  it("a 0% win rate always ruins", () => {
    const r = simulate({ ...base, winRatePct: 0 }, 9);
    expect(r.ruinProbability).toBe(1);
  });
  it("a ruined path stops trading", () => {
    const r = simulate({ ...base, winRatePct: 0 }, 3);
    const c = r.curves[0];
    expect(c[100]).toBe(c[99]);
    expect(c[100]).toBeLessThanOrEqual(0.5);
  });
  it("shows why oversizing blows up: 10% risk on a coin flip ruins far more often than 1%", () => {
    const big = simulate({ ...base, riskPct: 10 }, 11).ruinProbability;
    const small = simulate({ ...base, riskPct: 1 }, 11).ruinProbability;
    expect(big).toBeGreaterThan(0.2);
    expect(small).toBe(0);
  });
  it("percentile curves keep their order", () => {
    const r = simulate({ ...base, winRatePct: 45, rewardRisk: 2, riskPct: 2 }, 4);
    for (let s = 0; s <= r.trades; s++) { expect(r.p5[s]).toBeLessThanOrEqual(r.p50[s]); expect(r.p50[s]).toBeLessThanOrEqual(r.p95[s]); }
  });
  it("histogram counts every path", () => {
    const r = simulate(base, 8);
    expect(r.drawdownHistogram.reduce((a, b) => a + b, 0)).toBe(1000);
  });
  it("caps runaway equity instead of overflowing", () => {
    const r = simulate({ winRatePct: 100, rewardRisk: 50, riskPct: 50, trades: 1000, ruinDrawdownPct: 50 }, 1);
    expect(Number.isFinite(r.endingMedian)).toBe(true);
  });
  it("rejects bad inputs", () => {
    expect(() => simulate({ ...base, winRatePct: 120 }, 1)).toThrow(RangeError);
    expect(validateInputs({ ...base, trades: 5 })).toMatch(/trades/i);
    expect(validateInputs(base)).toBeNull();
  });
});

describe("closed forms", () => {
  it("expectancy", () => {
    expect(expectancyR(50, 1)).toBe(0);
    expect(expectancyR(40, 2.5)).toBeCloseTo(0.0 + 0.4 * 2.5 - 0.6, 10);
  });
  it("a fair coin at 1:1 shrinks when compounded", () => {
    expect(growthPerTrade(50, 1, 10)).toBeLessThan(0);
    expect(growthPerTrade(50, 1, 1)).toBeGreaterThan(growthPerTrade(50, 1, 10));
  });
  it("quantile interpolates", () => {
    expect(quantileSorted([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(quantileSorted([1, 2, 3, 4], 0)).toBe(1);
    expect(quantileSorted([1, 2, 3, 4], 1)).toBe(4);
  });
});
