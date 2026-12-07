import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { generateCandles, type Candle } from "../src/index.ts";

const golden = JSON.parse(readFileSync(new URL("./golden.json", import.meta.url), "utf8"));
// Portable across V8 versions: libm last-bit differences must not break the golden, so floats are compared at 10 significant digits.
const portable = (_k: string, x: unknown) => (typeof x === "number" && !Number.isInteger(x) ? Number(x.toPrecision(10)) : x);
const sha = (v: unknown) => createHash("sha256").update(JSON.stringify(v, portable)).digest("hex");
const net = (c: Candle[]) => Math.log(c.at(-1)!.close / c[0]!.open);

describe("generateCandles", () => {
  it("is deterministic and valid OHLCV", () => {
    const options = { seed: "repeatable", bars: 250, timeframe: "4h" as const };
    expect(generateCandles(options)).toEqual(generateCandles(options));
    for (const timeframe of ["1h", "4h", "1d"] as const) {
      const bars = generateCandles({ seed: 42, bars: 120, timeframe });
      expect(bars).toHaveLength(120);
      expect(bars.every((b, i) => b.high >= Math.max(b.open, b.close) && b.low <= Math.min(b.open, b.close) && b.volume > 0 && (i === 0 || b.timestamp > bars[i - 1]!.timestamp))).toBe(true);
    }
  });
  it("rejects invalid lengths and presets", () => {
    expect(() => generateCandles({ seed: 1, bars: 0 })).toThrow(RangeError);
    expect(() => generateCandles({ seed: 1, bars: 10, regime: "sideways" as never })).toThrow(RangeError);
  });
  it("matches the golden series the app produced before the extraction", () => {
    for (const g of golden.generate) {
      const c = generateCandles({ seed: g.seed, bars: g.bars, timeframe: g.timeframe });
      expect(c[0]).toEqual(g.first);
      expect(c.at(-1)).toEqual(g.last);
      expect(sha(c)).toBe(g.sha);
    }
  });
});

describe("regime presets", () => {
  it("trend drifts in the requested direction", () => {
    expect(net(generateCandles({ seed: "t1", bars: 200, regime: "trend", bias: "up" }))).toBeGreaterThan(0.1);
    expect(net(generateCandles({ seed: "t1", bars: 200, regime: "trend", bias: "down" }))).toBeLessThan(-0.1);
    expect(new Set(generateCandles({ seed: "t1", bars: 50, regime: "trend", bias: "up" }).map((c) => c.regime))).toEqual(new Set(["trend_up"]));
  });
  it("range stays labeled range and wanders less than a trend", () => {
    const range = generateCandles({ seed: "r1", bars: 200, regime: "range" });
    expect(range.every((c) => c.regime === "range")).toBe(true);
    expect(Math.abs(net(range))).toBeLessThan(Math.abs(net(generateCandles({ seed: "r1", bars: 200, regime: "trend", bias: "up" }))));
  });
  it("breakout is quiet first, then breaks and keeps going", () => {
    const bars = generateCandles({ seed: "b1", bars: 100, regime: "breakout", bias: "up" });
    const at = bars.findIndex((c) => c.regime === "breakout");
    expect(at).toBe(60);
    expect(bars.slice(0, at).every((c) => c.regime === "range")).toBe(true);
    expect(bars.slice(at + 1).every((c) => c.regime === "trend_up")).toBe(true);
    expect(Math.log(bars.at(-1)!.close / bars[at - 1]!.close)).toBeGreaterThan(0.05);
  });
  it("presets are deterministic and the seed picks a direction when bias is omitted", () => {
    expect(generateCandles({ seed: 9, bars: 80, regime: "trend" })).toEqual(generateCandles({ seed: 9, bars: 80, regime: "trend" }));
    const dirs = new Set(Array.from({ length: 20 }, (_, i) => generateCandles({ seed: `d${i}`, bars: 5, regime: "trend" })[0]!.regime));
    expect(dirs.size).toBe(2);
  });
});
