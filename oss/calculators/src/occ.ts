/**
 * OCC option symbols (the 21-character OSI format). Pure, deterministic, no network. Education only.
 *
 * Layout: root padded with spaces to 6, YYMMDD expiry, C or P, then strike x 1000 in 8 digits
 * (5 whole digits and 3 decimals). Example: "AAPL  251219C00200000".
 */

export type OptionType = "call" | "put";

export interface OccExpiry { year: number; month: number; day: number }

export interface DecodedOccSymbol {
  /** Underlying root, no padding. */
  root: string;
  expiry: OccExpiry & { iso: string; weekday: string; /** Third Friday of the month: the usual monthly expiry. */ thirdFriday: boolean };
  type: OptionType;
  /** Strike in price units, for example 200 or 12.5. */
  strike: number;
  /** The raw 8 digits, strike x 1000. */
  strikeDigits: string;
  /** Exactly 21 characters, root padded to 6. */
  occ21: string;
  /** No padding, as many brokers write it. */
  compact: string;
  /** With the "O:" prefix some data APIs use. */
  prefixed: string;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}
function validDate(year: number, month: number, day: number): boolean {
  return Number.isInteger(year) && year >= 2000 && year <= 2099 && Number.isInteger(month) && month >= 1 && month <= 12 && Number.isInteger(day) && day >= 1 && day <= daysInMonth(year, month);
}
const pad2 = (n: number) => String(n).padStart(2, "0");

function expiryInfo(year: number, month: number, day: number) {
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return { year, month, day, iso: `${year}-${pad2(month)}-${pad2(day)}`, weekday: WEEKDAYS[dow]!, thirdFriday: dow === 5 && day >= 15 && day <= 21 };
}

const COMPACT = /^([A-Z0-9]{1,6})(\d{2})(\d{2})(\d{2})([CP])(\d{8})$/;

/**
 * Reads an OCC symbol. Accepts the padded 21-character form, the compact form with no padding,
 * and the "O:" prefix. Returns null when the text does not follow the format or the date is not real.
 */
export function decodeOccSymbol(input: string): DecodedOccSymbol | null {
  if (typeof input !== "string") return null;
  const text = input.trim().toUpperCase().replace(/^O:/, "").replace(/\s+/g, "");
  const m = COMPACT.exec(text);
  if (!m) return null;
  const root = m[1]!;
  const year = 2000 + Number(m[2]);
  const month = Number(m[3]);
  const day = Number(m[4]);
  if (!validDate(year, month, day)) return null;
  const strikeDigits = m[6]!;
  const strike = Number(strikeDigits) / 1000;
  if (!(strike > 0)) return null;
  const tail = `${m[2]}${m[3]}${m[4]}${m[5]}${strikeDigits}`;
  return {
    root,
    expiry: expiryInfo(year, month, day),
    type: m[5] === "C" ? "call" : "put",
    strike,
    strikeDigits,
    occ21: `${root.padEnd(6, " ")}${tail}`,
    compact: `${root}${tail}`,
    prefixed: `O:${root}${tail}`,
  };
}

/** Why a symbol could not be read, in plain words. Null when it decodes. */
export function describeOccSymbolProblem(input: string): string | null {
  if (typeof input !== "string" || !input.trim()) return "Paste an option symbol such as AAPL251219C00200000.";
  if (decodeOccSymbol(input)) return null;
  const text = input.trim().toUpperCase().replace(/^O:/, "").replace(/\s+/g, "");
  if (!/^[A-Z0-9]+$/.test(text)) return "Use letters and digits only. Spaces are fine.";
  const tail = /(\d{6})([CP])(\d{8})$/.exec(text);
  if (!tail) return "The end should be 6 date digits, C or P, then 8 strike digits.";
  const root = text.slice(0, text.length - 15);
  if (root.length < 1) return "There is no ticker in front of the date.";
  if (root.length > 6) return "The ticker part is longer than 6 characters.";
  const [yy, mm, dd] = [Number(tail[1]!.slice(0, 2)), Number(tail[1]!.slice(2, 4)), Number(tail[1]!.slice(4, 6))];
  if (!validDate(2000 + yy, mm, dd)) return "The date is not a real calendar date. It reads YYMMDD.";
  return "The strike is zero. It must be above 0.";
}

export interface BuildOccInput {
  root: string;
  /** Either an ISO date "2025-12-19" or the parts. */
  expiry: string | OccExpiry;
  type: OptionType;
  strike: number;
}

/** Builds the 21-character OCC symbol, or null for bad input. Strike supports up to 3 decimals and below 100000. */
export function buildOccSymbol(input: BuildOccInput): string | null {
  const { root, expiry, type, strike } = input ?? ({} as BuildOccInput);
  const r = typeof root === "string" ? root.trim().toUpperCase() : "";
  if (!/^[A-Z0-9]{1,6}$/.test(r)) return null;
  let parts: OccExpiry | null = null;
  if (typeof expiry === "string") {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(expiry.trim());
    if (m) parts = { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
  } else if (expiry && typeof expiry === "object") parts = expiry;
  if (!parts || !validDate(parts.year, parts.month, parts.day)) return null;
  if (type !== "call" && type !== "put") return null;
  if (typeof strike !== "number" || !Number.isFinite(strike) || strike <= 0 || strike >= 100000) return null;
  const scaled = Math.round(strike * 1000);
  if (Math.abs(strike * 1000 - scaled) > 1e-6 || scaled < 1) return null;
  return `${r.padEnd(6, " ")}${pad2(parts.year % 100)}${pad2(parts.month)}${pad2(parts.day)}${type === "call" ? "C" : "P"}${String(scaled).padStart(8, "0")}`;
}
