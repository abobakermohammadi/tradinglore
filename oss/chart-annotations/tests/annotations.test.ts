import { describe, expect, it } from "vitest";
import { bracket, rectForRange, riskRewardBox, riskRewardRects, srZone, srZoneAround, targetForRatio, zonesFromTouches } from "../src/index.ts";

describe("riskRewardBox", () => {
  it("models a long", () => {
    const box = riskRewardBox({ direction: "long", entry: 100, stop: 95, target: 115 })!;
    expect(box).toMatchObject({ risk: 5, reward: 15, ratio: 3, riskZone: { low: 95, high: 100 }, rewardZone: { low: 100, high: 115 }, bounds: { low: 95, high: 115 } });
  });
  it("models a short", () => {
    const box = riskRewardBox({ direction: "short", entry: 100, stop: 104, target: 92 })!;
    expect(box.ratio).toBe(2);
    expect(box.riskZone).toEqual({ low: 100, high: 104 });
    expect(box.rewardZone).toEqual({ low: 92, high: 100 });
  });
  it("rejects wrong-side and bad prices", () => {
    expect(riskRewardBox({ direction: "long", entry: 100, stop: 105, target: 110 })).toBeNull();
    expect(riskRewardBox({ direction: "long", entry: 100, stop: 95, target: 90 })).toBeNull();
    expect(riskRewardBox({ direction: "short", entry: 100, stop: 95, target: 90 })).toBeNull();
    expect(riskRewardBox({ direction: "long", entry: Number.NaN, stop: 95, target: 110 })).toBeNull();
    expect(riskRewardBox({ direction: "long", entry: 100, stop: 100, target: 110 })).toBeNull();
  });
});

describe("targetForRatio", () => {
  it("puts the target at the wanted ratio", () => {
    expect(targetForRatio({ direction: "long", entry: 100, stop: 98, ratio: 2 })).toBe(104);
    expect(targetForRatio({ direction: "short", entry: 100, stop: 103, ratio: 1.5 })).toBe(95.5);
    expect(targetForRatio({ direction: "long", entry: 100, stop: 101, ratio: 2 })).toBeNull();
    expect(targetForRatio({ direction: "short", entry: 100, stop: 103, ratio: 40 })).toBeNull(); // lands below zero
  });
});

describe("support / resistance zones", () => {
  it("orders the edges", () => {
    expect(srZone("support", 10, 8)).toEqual({ kind: "support", low: 8, high: 10, mid: 9, thickness: 2 });
    expect(srZone("support", 0, 8)).toBeNull();
  });
  it("builds a zone around a level", () => {
    expect(srZoneAround("resistance", 50, 1)).toMatchObject({ low: 49, high: 51 });
    expect(srZoneAround("resistance", 1, 1)).toBeNull();
    expect(srZoneAround("resistance", 50, -1)).toBeNull();
  });
  it("clusters touches and labels them against the last price", () => {
    const zones = zonesFromTouches([100, 100.4, 100.2, 120, 120.1, 140], 0.5, 2, 110);
    expect(zones.map((z) => [z.kind, z.low, z.high])).toEqual([["support", 100, 100.4], ["resistance", 120, 120.1]]);
    expect(zonesFromTouches([1, 2], -1)).toEqual([]);
  });
});

describe("bracket", () => {
  it("reports R multiples for a scale-out ladder", () => {
    const b = bracket({ direction: "long", entry: 100, stop: 98, targets: [102, 104, 108] })!;
    expect(b.levels.map((l) => [l.role, l.r])).toEqual([["entry", 0], ["stop", -1], ["target", 1], ["target", 2], ["target", 4]]);
    expect(b.risk).toBe(2);
  });
  it("rejects a target on the wrong side or no targets", () => {
    expect(bracket({ direction: "short", entry: 100, stop: 102, targets: [101] })).toBeNull();
    expect(bracket({ direction: "long", entry: 100, stop: 98, targets: [] })).toBeNull();
    expect(bracket({ direction: "long", entry: 100, stop: 101, targets: [105] })).toBeNull();
  });
});

describe("pixel rectangles", () => {
  const priceToY = (p: number) => (p >= 90 && p <= 120 ? 400 - (p - 90) * 10 : null);
  it("maps a range to a rectangle, whichever way y runs", () => {
    expect(rectForRange({ low: 95, high: 100 }, 20, 10, priceToY)).toEqual({ x: 10, y: 300, width: 10, height: 50 });
  });
  it("is null when off-scale", () => {
    expect(rectForRange({ low: 80, high: 100 }, 0, 10, priceToY)).toBeNull();
    expect(rectForRange({ low: 95, high: 100 }, Number.NaN, 10, priceToY)).toBeNull();
  });
  it("splits a risk-reward box into two rectangles", () => {
    const box = riskRewardBox({ direction: "long", entry: 100, stop: 95, target: 110 })!;
    const [risk, reward] = riskRewardRects(box, 0, 100, priceToY)!;
    expect(risk.height).toBe(50);
    expect(reward.height).toBe(100);
    expect(riskRewardRects(box, 0, 100, () => null)).toBeNull();
  });
});
