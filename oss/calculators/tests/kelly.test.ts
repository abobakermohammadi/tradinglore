import { describe, expect, it } from "vitest";
import { fractionalKelly, kellyFraction, tickValue, ticksBetween } from "../src/index.ts";

describe("kellyFraction", () => {
  it("is p - q/b", () => {
    expect(kellyFraction({ winRatePercent: 60, payoffRatio: 1 })).toBeCloseTo(0.2, 12);
    expect(kellyFraction({ winRatePercent: 40, payoffRatio: 2 })).toBeCloseTo(0.1, 12);
  });
  it("is zero at break-even and negative below it", () => {
    expect(kellyFraction({ winRatePercent: 50, payoffRatio: 1 })).toBeCloseTo(0, 12);
    expect(kellyFraction({ winRatePercent: 30, payoffRatio: 1 })!).toBeLessThan(0);
  });
  it("rejects bad input", () => {
    for (const [w, b] of [[0, 1], [100, 1], [50, 0], [50, -1], [Number.NaN, 1], [50, Infinity]] as const) expect(kellyFraction({ winRatePercent: w, payoffRatio: b })).toBeNull();
  });
});

describe("fractionalKelly", () => {
  it("halves by default and never goes below zero", () => {
    expect(fractionalKelly({ winRatePercent: 60, payoffRatio: 1 })).toBeCloseTo(0.1, 12);
    expect(fractionalKelly({ winRatePercent: 30, payoffRatio: 1 })).toBe(0);
    expect(fractionalKelly({ winRatePercent: 60, payoffRatio: 1 }, 2)).toBeNull();
  });
});

describe("tickValue", () => {
  it("multiplies tick size by point value", () => {
    expect(tickValue({ tickSize: 0.25, pointValue: 50 })).toBe(12.5);
    expect(tickValue({ tickSize: 0, pointValue: 50 })).toBeNull();
    expect(tickValue({ tickSize: 0.25, pointValue: -1 })).toBeNull();
  });
  it("counts ticks between prices", () => {
    expect(ticksBetween(5000, 5002.5, 0.25)).toBe(10);
    expect(ticksBetween(5000, 4999, 0)).toBeNull();
  });
});
