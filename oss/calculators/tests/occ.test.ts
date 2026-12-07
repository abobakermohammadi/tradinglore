import { describe, expect, it } from "vitest";
import { buildOccSymbol, decodeOccSymbol, describeOccSymbolProblem } from "../src/index.ts";

describe("decodeOccSymbol", () => {
  it("decodes the padded 21-character form", () => {
    const d = decodeOccSymbol("AAPL  251219C00200000")!;
    expect(d).toMatchObject({ root: "AAPL", type: "call", strike: 200, strikeDigits: "00200000" });
    expect(d.expiry).toMatchObject({ year: 2025, month: 12, day: 19, iso: "2025-12-19", weekday: "Friday", thirdFriday: true });
    expect(d.occ21).toBe("AAPL  251219C00200000");
    expect(d.occ21).toHaveLength(21);
    expect(d.compact).toBe("AAPL251219C00200000");
    expect(d.prefixed).toBe("O:AAPL251219C00200000");
  });
  it("accepts compact, prefixed and lower case input", () => {
    expect(decodeOccSymbol("aapl251219c00200000")!.occ21).toBe("AAPL  251219C00200000");
    expect(decodeOccSymbol("O:SPY260116P00450500")).toMatchObject({ root: "SPY", type: "put", strike: 450.5 });
  });
  it("reads fractional strikes and tiny strikes", () => {
    expect(decodeOccSymbol("F     261218C00012500")!.strike).toBe(12.5);
    expect(decodeOccSymbol("XYZ   261218P00000500")!.strike).toBe(0.5);
    expect(decodeOccSymbol("NVDA  261218C99999999")!.strike).toBe(99999.999);
  });
  it("handles a 6-character root and digits in the root", () => {
    expect(decodeOccSymbol("ABCDEF251219C00010000")!.root).toBe("ABCDEF");
    expect(decodeOccSymbol("AAPL1 251219C00010000")!.root).toBe("AAPL1");
  });
  it("flags weekly (non third Friday) expiries", () => {
    expect(decodeOccSymbol("SPY   251224C00500000")!.expiry).toMatchObject({ weekday: "Wednesday", thirdFriday: false });
    expect(decodeOccSymbol("SPY   251212C00500000")!.expiry.thirdFriday).toBe(false);
  });
  it("accepts leap day only in a leap year", () => {
    expect(decodeOccSymbol("SPY   280229C00500000")).not.toBeNull();
    expect(decodeOccSymbol("SPY   270229C00500000")).toBeNull();
  });
  it("rejects bad input", () => {
    for (const bad of ["", "AAPL", "AAPL251219X00200000", "AAPL251319C00200000", "AAPL251232C00200000", "AAPL251219C00000000", "AAPL251219C0020000", "TOOLONG251219C00200000", "251219C00200000"]) expect(decodeOccSymbol(bad)).toBeNull();
    expect(decodeOccSymbol(null as never)).toBeNull();
  });
  it("explains why", () => {
    expect(describeOccSymbolProblem("")).toMatch(/Paste/);
    expect(describeOccSymbolProblem("AAPL")).toMatch(/end should be/);
    expect(describeOccSymbolProblem("AAPL251319C00200000")).toMatch(/real calendar date/);
    expect(describeOccSymbolProblem("AAPL251219C00000000")).toMatch(/zero/);
    expect(describeOccSymbolProblem("TOOLONG251219C00200000")).toMatch(/longer than 6/);
    expect(describeOccSymbolProblem("251219C00200000")).toMatch(/no ticker/);
    expect(describeOccSymbolProblem("AAPL-251219C00200000")).toMatch(/letters and digits/);
    expect(describeOccSymbolProblem("AAPL251219C00200000")).toBeNull();
  });
});

describe("buildOccSymbol", () => {
  it("builds the padded symbol", () => {
    expect(buildOccSymbol({ root: "aapl", expiry: "2025-12-19", type: "call", strike: 200 })).toBe("AAPL  251219C00200000");
    expect(buildOccSymbol({ root: "SPY", expiry: { year: 2026, month: 1, day: 16 }, type: "put", strike: 450.5 })).toBe("SPY   260116P00450500");
    expect(buildOccSymbol({ root: "ABCDEF", expiry: "2026-03-20", type: "call", strike: 0.001 })).toBe("ABCDEF260320C00000001");
  });
  it("is the inverse of decode", () => {
    for (const s of ["AAPL  251219C00200000", "F     261218P00012500", "ABCDEF271217C99999999"]) {
      const d = decodeOccSymbol(s)!;
      expect(buildOccSymbol({ root: d.root, expiry: d.expiry.iso, type: d.type, strike: d.strike })).toBe(s);
    }
  });
  it("handles float noise in strikes", () => {
    expect(buildOccSymbol({ root: "X", expiry: "2026-03-20", type: "call", strike: 0.1 + 0.2 })).toBe("X     260320C00000300");
  });
  it("rejects bad input", () => {
    const ok = { root: "AAPL", expiry: "2025-12-19", type: "call" as const, strike: 200 };
    expect(buildOccSymbol({ ...ok, root: "" })).toBeNull();
    expect(buildOccSymbol({ ...ok, root: "TOOLONGX" })).toBeNull();
    expect(buildOccSymbol({ ...ok, expiry: "2025-02-30" })).toBeNull();
    expect(buildOccSymbol({ ...ok, expiry: "19/12/2025" })).toBeNull();
    expect(buildOccSymbol({ ...ok, type: "straddle" as never })).toBeNull();
    for (const strike of [0, -5, Number.NaN, 100000, 1.2345]) expect(buildOccSymbol({ ...ok, strike })).toBeNull();
  });
});
