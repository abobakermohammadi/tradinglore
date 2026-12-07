import { describe, expect, it } from "vitest";
import { buildFuturesSymbol, decodeFuturesSymbol, describeFuturesSymbolProblem, FUTURES_MONTH_TABLE, futuresMonthCode } from "../src/index.ts";

describe("month table", () => {
  it("maps all twelve codes in order", () => {
    expect(FUTURES_MONTH_TABLE.map((r) => r.code).join("")).toBe("FGHJKMNQUVXZ");
    expect(FUTURES_MONTH_TABLE[0]).toMatchObject({ month: 1, name: "January" });
    expect(FUTURES_MONTH_TABLE[11]).toMatchObject({ month: 12, name: "December", code: "Z" });
    expect(FUTURES_MONTH_TABLE.filter((r) => r.quarterly).map((r) => r.code).join("")).toBe("HMUZ");
  });
  it("skips letters that are not month codes", () => {
    for (const l of "ABCDEILOPRSTWY") expect(FUTURES_MONTH_TABLE.some((r) => r.code === l)).toBe(false);
  });
  it("converts month numbers", () => {
    expect(futuresMonthCode(3)).toBe("H");
    expect(futuresMonthCode(8)).toBe("Q");
    expect(futuresMonthCode(0)).toBeNull();
    expect(futuresMonthCode(13)).toBeNull();
    expect(futuresMonthCode(1.5)).toBeNull();
  });
});

describe("decodeFuturesSymbol", () => {
  it("decodes ESZ6 as December 2026 when the reference year is 2026", () => {
    const d = decodeFuturesSymbol("ESZ6", { referenceYear: 2026 })!;
    expect(d).toMatchObject({ root: "ES", monthCode: "Z", month: 12, monthName: "December", year: 2026, yearInferred: true, quarterly: true });
    expect(d.candidateYears).toEqual([2026, 2016, 2036]);
    expect(d.twoDigit).toBe("ESZ26");
  });
  it("places a one-digit year in the next ten years", () => {
    expect(decodeFuturesSymbol("ESH5", { referenceYear: 2026 })!.year).toBe(2035);
    expect(decodeFuturesSymbol("ESH7", { referenceYear: 2026 })!.year).toBe(2027);
    expect(decodeFuturesSymbol("ESH6", { referenceYear: 2026 })!.year).toBe(2026);
  });
  it("reads two and four digit years exactly", () => {
    expect(decodeFuturesSymbol("CLK27")).toMatchObject({ root: "CL", month: 5, year: 2027, yearInferred: false });
    expect(decodeFuturesSymbol("NQM2026")).toMatchObject({ root: "NQ", month: 6, year: 2026, yearDigits: "2026" });
  });
  it("handles roots that contain digits or month letters", () => {
    expect(decodeFuturesSymbol("6EZ6")).toMatchObject({ root: "6E", month: 12 });
    expect(decodeFuturesSymbol("ZNZ6")).toMatchObject({ root: "ZN", monthCode: "Z" });
    expect(decodeFuturesSymbol("M2KH7")).toMatchObject({ root: "M2K", monthCode: "H" });
    expect(decodeFuturesSymbol("GCG27")).toMatchObject({ root: "GC", month: 2 });
  });
  it("accepts a slash, lower case and spaces", () => {
    expect(decodeFuturesSymbol(" /esz6 ")!.symbol).toBe("ESZ6");
  });
  it("rejects things that are not futures symbols", () => {
    for (const bad of ["", "ES", "ESZ", "ESA6", "Z6", "123", "ESZ266", "ES-Z6", "ESZ1899", "AAPL"]) expect(decodeFuturesSymbol(bad)).toBeNull();
    expect(decodeFuturesSymbol(undefined as never)).toBeNull();
  });
  it("explains why a symbol failed", () => {
    expect(describeFuturesSymbolProblem("")).toMatch(/Type a futures symbol/);
    expect(describeFuturesSymbolProblem("ES")).toMatch(/ends in the year/);
    expect(describeFuturesSymbolProblem("ESA6")).toMatch(/month code/);
    expect(describeFuturesSymbolProblem("ES-6")).toMatch(/letters and digits/);
    expect(describeFuturesSymbolProblem("ESZ6")).toBeNull();
  });
});

describe("buildFuturesSymbol", () => {
  it("builds with 1, 2 or 4 year digits", () => {
    expect(buildFuturesSymbol("es", 12, 2026)).toBe("ESZ6");
    expect(buildFuturesSymbol("ES", 3, 2027, 2)).toBe("ESH27");
    expect(buildFuturesSymbol("/NQ", 6, 2028, 4)).toBe("NQM2028");
    expect(buildFuturesSymbol("ES", 1, 2005, 2)).toBe("ESF05");
  });
  it("round-trips through the decoder", () => {
    const s = buildFuturesSymbol("CL", 8, 2029, 2)!;
    expect(decodeFuturesSymbol(s)).toMatchObject({ root: "CL", month: 8, year: 2029 });
  });
  it("rejects bad input", () => {
    expect(buildFuturesSymbol("ES", 13, 2026)).toBeNull();
    expect(buildFuturesSymbol("", 3, 2026)).toBeNull();
    expect(buildFuturesSymbol("123", 3, 2026)).toBeNull();
    expect(buildFuturesSymbol("ES", 3, 1800)).toBeNull();
  });
});
