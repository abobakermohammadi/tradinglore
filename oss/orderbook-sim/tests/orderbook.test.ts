import { describe, expect, it } from "vitest";
import { OrderBook, slippage } from "../src/index.ts";

const seeded = () => {
  const b = new OrderBook();
  b.add("sell", 101, 5); // id 1
  b.add("sell", 102, 10); // id 2
  b.add("sell", 101, 5); // id 3, behind id 1
  b.add("buy", 99, 8); // id 4
  b.add("buy", 100, 4); // id 5
  return b;
};

describe("book shape", () => {
  it("orders levels best first and aggregates quantity", () => {
    const b = seeded();
    expect(b.levels("sell")).toEqual([{ price: 101, qty: 10, orders: 2 }, { price: 102, qty: 10, orders: 1 }]);
    expect(b.levels("buy").map((l) => l.price)).toEqual([100, 99]);
    expect(b.levels("sell", 1)).toHaveLength(1);
    expect(b.bestBid()).toBe(100);
    expect(b.bestAsk()).toBe(101);
    expect(b.spread()).toBe(1);
    expect(b.mid()).toBe(100.5);
  });
  it("has no spread or mid on an empty side", () => {
    const b = new OrderBook();
    expect(b.spread()).toBeNull();
    expect(b.mid()).toBeNull();
  });
  it("rejects bad input", () => {
    const b = new OrderBook();
    expect(b.add("buy", 0, 1)).toBeNull();
    expect(b.add("buy", 1, -1)).toBeNull();
    expect(b.market("buy", Number.NaN)).toBeNull();
    expect(b.limit("sell", Number.POSITIVE_INFINITY, 1)).toBeNull();
  });
});

describe("price-time priority", () => {
  it("fills the oldest order at a price first", () => {
    const b = seeded();
    const x = b.market("buy", 6)!;
    expect(x.fills).toEqual([{ makerId: 1, price: 101, qty: 5 }, { makerId: 3, price: 101, qty: 1 }]);
    expect(b.orders("sell")[0]).toMatchObject({ id: 3, qty: 4 });
  });
  it("cancel removes an order and frees the queue", () => {
    const b = seeded();
    expect(b.cancel(1)).toBe(true);
    expect(b.cancel(1)).toBe(false);
    expect(b.market("buy", 1)!.fills[0]!.makerId).toBe(3);
  });
});

describe("market sweep and VWAP", () => {
  it("walks the book and reports VWAP, notional and levels", () => {
    const b = seeded();
    const x = b.market("buy", 15)!;
    expect(x.filledQty).toBe(15);
    expect(x.notional).toBe(10 * 101 + 5 * 102);
    expect(x.vwap).toBeCloseTo((10 * 101 + 5 * 102) / 15, 12);
    expect(x.levelsTouched).toBe(2);
    expect(x.unfilledQty).toBe(0);
  });
  it("reports the unfilled remainder when the book is thin", () => {
    const b = seeded();
    const x = b.market("sell", 20)!;
    expect(x.filledQty).toBe(12);
    expect(x.unfilledQty).toBe(8);
    expect(b.bestBid()).toBeNull();
  });
  it("returns a null VWAP when nothing fills", () => {
    expect(new OrderBook().market("buy", 1)!.vwap).toBeNull();
  });
  it("quote does not change the book", () => {
    const b = seeded();
    const before = b.levels("sell");
    expect(b.quote("buy", 12)!.vwap).toBeCloseTo((10 * 101 + 2 * 102) / 12, 12);
    expect(b.levels("sell")).toEqual(before);
  });
  it("slippage is worse for bigger orders", () => {
    const b = seeded();
    const mid = b.mid()!;
    const small = slippage(b.quote("buy", 2)!, mid)!;
    const big = slippage(b.quote("buy", 18)!, mid)!;
    expect(big).toBeGreaterThan(small);
    expect(slippage(new OrderBook().market("buy", 1)!, 100)).toBeNull();
  });
});

describe("marketable limit orders", () => {
  it("trades through the book up to its price, then rests the rest", () => {
    const b = seeded();
    const x = b.limit("buy", 101, 12)!;
    expect(x.filledQty).toBe(10);
    expect(x.unfilledQty).toBe(2);
    expect(x.restingId).not.toBeNull();
    expect(b.bestBid()).toBe(101);
    expect(b.levels("buy")[0]).toEqual({ price: 101, qty: 2, orders: 1 });
  });
  it("rests untouched when it does not cross", () => {
    const b = seeded();
    const x = b.limit("buy", 98, 3)!;
    expect(x.filledQty).toBe(0);
    expect(x.vwap).toBeNull();
    expect(b.levels("buy").at(-1)).toEqual({ price: 98, qty: 3, orders: 1 });
  });
  it("is deterministic", () => {
    const run = () => { const b = seeded(); return [b.market("buy", 9), b.limit("sell", 99, 20), b.levels("buy"), b.levels("sell")]; };
    expect(run()).toEqual(run());
  });
});
