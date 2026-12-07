import { describe, expect, it } from "vitest";
import { ORDER_SIM_PATHS, pathFromPreset, simulateOrder, type OrderSimInput } from "../src/index.ts";

const dip = pathFromPreset("dip-recover", 100)!;
const climb = pathFromPreset("steady-climb", 100)!;
const gap = pathFromPreset("gap-down", 100)!;
const spike = pathFromPreset("spike-fade", 100)!;
const base = { spread: 0.1, slippage: 0.15 };
const run = (o: Partial<OrderSimInput> & Pick<OrderSimInput, "type" | "side" | "path">) => simulateOrder({ ...base, ...o })!;

describe("market orders", () => {
  it("buy fills at step 0 at the ask plus slippage", () => {
    const r = run({ type: "market", side: "buy", path: dip });
    expect(r).toMatchObject({ filled: true, fillStep: 0, fillPrice: 100.2, outcome: "filled" });
    expect(r.costVsMid).toBeCloseTo(0.2, 9); // half spread 0.05 + slippage 0.15
  });
  it("sell fills at the bid minus slippage", () => {
    const r = run({ type: "market", side: "sell", path: dip });
    expect(r.fillPrice).toBe(99.8);
    expect(r.costVsMid).toBeCloseTo(0.2, 9);
  });
  it("with no spread and no slippage fills at mid", () => {
    const r = simulateOrder({ type: "market", side: "buy", path: [50, 51] })!;
    expect(r.fillPrice).toBe(50);
    expect(r.costVsMid).toBe(0);
  });
});

describe("limit orders", () => {
  it("buy limit rests, then fills at exactly the limit when the ask touches it", () => {
    const r = run({ type: "limit", side: "buy", limitPrice: 99.4, path: dip });
    expect(r).toMatchObject({ filled: true, fillPrice: 99.4 });
    expect(r.fillStep).toBe(6); // mid 99.25, ask 99.30 first at or below 99.40
    expect(r.steps[6]!.state).toBe("filled");
    expect(r.steps[7]!.state).toBe("after");
    expect(r.steps[0]!.state).toBe("waiting");
    expect(r.costVsMid).toBeCloseTo(0.15, 9);
  });
  it("a marketable limit fills at once at the better touch price", () => {
    const r = run({ type: "limit", side: "buy", limitPrice: 101, path: dip });
    expect(r).toMatchObject({ fillStep: 0, fillPrice: 100.05 });
    expect(r.summary).toMatch(/marketable/);
  });
  it("sell limit fills at the limit once the bid reaches it", () => {
    const r = run({ type: "limit", side: "sell", limitPrice: 101, path: climb });
    expect(r.fillPrice).toBe(101);
    expect(r.fillStep).toBe(11); // mid 101.10, bid 101.05 is the first bid at or above 101
  });
  it("does not fill when the price never gets there", () => {
    const r = run({ type: "limit", side: "buy", limitPrice: 97, path: dip });
    expect(r).toMatchObject({ filled: false, outcome: "limit-not-reached", fillPrice: null, fillStep: null, costVsMid: null });
    expect(r.summary).toMatch(/never reached/);
  });
  it("the spread matters: a buy limit at the mid low is missed by the ask", () => {
    const wide = simulateOrder({ type: "limit", side: "buy", limitPrice: 99, spread: 1, path: [100, 99.2, 99.4] })!;
    expect(wide.filled).toBe(false); // ask is 99.7 at best
    const tight = simulateOrder({ type: "limit", side: "buy", limitPrice: 99, spread: 0, path: [100, 99.2, 99.0] })!;
    expect(tight).toMatchObject({ filled: true, fillStep: 2 });
  });
});

describe("stop orders", () => {
  it("buy stop triggers when the ask rises to it and fills as a market order", () => {
    const r = run({ type: "stop", side: "buy", stopPrice: 101, path: climb });
    expect(r.triggerStep).toBe(10);
    expect(r.fillPrice).toBe(101.2);
    expect(r.pastStop).toBeCloseTo(r.fillPrice! - 101, 9);
    expect(r.steps[r.fillStep!]!.ask).toBeGreaterThanOrEqual(101);
    expect(r.steps[r.fillStep! - 1]!.ask).toBeLessThan(101);
  });
  it("sell stop in a gap fills far below the stop", () => {
    const s = run({ type: "stop", side: "sell", stopPrice: 99, path: gap });
    expect(s.fillStep).toBe(8);
    expect(s.fillPrice).toBe(97.4); // bid 97.55 at mid 97.6, minus 0.15 slippage
    expect(s.pastStop).toBeCloseTo(1.6, 9);
    expect(s.summary).toMatch(/worse than your stop price/);
  });
  it("never triggers when the price stays away", () => {
    const r = run({ type: "stop", side: "buy", stopPrice: 105, path: climb });
    expect(r).toMatchObject({ filled: false, outcome: "never-triggered", triggerStep: null });
  });
  it("triggers on step 0 when already past the stop", () => {
    const r = run({ type: "stop", side: "buy", stopPrice: 99, path: dip });
    expect(r).toMatchObject({ triggerStep: 0, fillStep: 0 });
  });
});

describe("stop-limit orders", () => {
  it("fills when the price is still inside the limit after the trigger", () => {
    const r = run({ type: "stop-limit", side: "buy", stopPrice: 101, limitPrice: 101.5, path: climb });
    expect(r.filled).toBe(true);
    expect(r).toMatchObject({ triggerStep: 10, fillStep: 10, fillPrice: 101.05 });
  });
  it("fills right away when the ask is inside the limit, and misses when it jumps past and never returns", () => {
    const r = run({ type: "stop-limit", side: "buy", stopPrice: 100.5, limitPrice: 100.6, path: spike });
    expect(r).toMatchObject({ triggerStep: 3, fillStep: 3, fillPrice: 100.5 });
    const miss = simulateOrder({ type: "stop-limit", side: "buy", stopPrice: 101, limitPrice: 101.1, spread: 0, path: [100, 100.5, 102, 103, 104] })!;
    expect(miss).toMatchObject({ filled: false, outcome: "triggered-not-filled", triggerStep: 2 });
    expect(miss.summary).toMatch(/stop-limit/);
  });
  it("can fill later if the price comes back to the limit", () => {
    const back = simulateOrder({ type: "stop-limit", side: "buy", stopPrice: 101, limitPrice: 101.1, spread: 0, path: [100, 100.5, 102, 101.5, 101.05] })!;
    expect(back).toMatchObject({ filled: true, fillStep: 4, fillPrice: 101.1, triggerStep: 2 });
  });
  it("sell stop-limit mirrors the buy side", () => {
    const r = simulateOrder({ type: "stop-limit", side: "sell", stopPrice: 99, limitPrice: 98.9, spread: 0, path: [100, 99.5, 98, 97, 96] })!;
    expect(r).toMatchObject({ filled: false, triggerStep: 2 });
    const ok = simulateOrder({ type: "stop-limit", side: "sell", stopPrice: 99, limitPrice: 98.5, spread: 0, path: [100, 99.5, 98.9, 97] })!;
    expect(ok).toMatchObject({ filled: true, fillStep: 2, fillPrice: 98.9 });
  });
});

describe("validation and determinism", () => {
  it("returns null for bad input", () => {
    const ok = { type: "market" as const, side: "buy" as const, path: [100] };
    expect(simulateOrder(ok)).not.toBeNull();
    expect(simulateOrder({ ...ok, path: [] })).toBeNull();
    expect(simulateOrder({ ...ok, path: [100, 0] })).toBeNull();
    expect(simulateOrder({ ...ok, path: [100, Number.NaN] })).toBeNull();
    expect(simulateOrder({ ...ok, spread: -1 })).toBeNull();
    expect(simulateOrder({ ...ok, slippage: Number.POSITIVE_INFINITY })).toBeNull();
    expect(simulateOrder({ ...ok, type: "limit" })).toBeNull();
    expect(simulateOrder({ ...ok, type: "stop" })).toBeNull();
    expect(simulateOrder({ ...ok, type: "stop-limit", stopPrice: 1 })).toBeNull();
    expect(simulateOrder({ ...ok, side: "hold" as never })).toBeNull();
    expect(simulateOrder({ ...ok, type: "iceberg" as never })).toBeNull();
  });
  it("gives the same answer twice", () => {
    const a = run({ type: "stop-limit", side: "buy", stopPrice: 101, limitPrice: 101.5, path: climb });
    expect(run({ type: "stop-limit", side: "buy", stopPrice: 101, limitPrice: 101.5, path: climb })).toEqual(a);
  });
  it("has 24-step preset paths that stay positive", () => {
    for (const p of ORDER_SIM_PATHS) {
      expect(p.offsets).toHaveLength(24);
      expect(p.offsets[0]).toBe(0);
      expect(pathFromPreset(p.id, 100)).toHaveLength(24);
    }
    expect(pathFromPreset("nope", 100)).toBeNull();
    expect(pathFromPreset("chop", 0)).toBeNull();
    expect(pathFromPreset("gap-down", 2)).toBeNull(); // would go below zero
  });
});
