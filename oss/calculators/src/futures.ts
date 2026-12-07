/**
 * Futures month codes. The twelve letters are an industry convention (F G H J K M N Q U V X Z),
 * not a licensed data set. Pure, deterministic, no network. Education only.
 */

export const FUTURES_MONTH_CODES = ["F", "G", "H", "J", "K", "M", "N", "Q", "U", "V", "X", "Z"] as const;
export type FuturesMonthCode = (typeof FUTURES_MONTH_CODES)[number];

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;

export interface FuturesMonthRow {
  code: FuturesMonthCode;
  /** 1 to 12. */
  month: number;
  name: string;
  /** True for the March, June, September and December cycle (H M U Z). */
  quarterly: boolean;
}

/** The full code table, January to December. */
export const FUTURES_MONTH_TABLE: readonly FuturesMonthRow[] = FUTURES_MONTH_CODES.map((code, i) => ({
  code,
  month: i + 1,
  name: MONTH_NAMES[i]!,
  quarterly: code === "H" || code === "M" || code === "U" || code === "Z",
}));

/** Month code for a month number 1 to 12, or null. */
export function futuresMonthCode(month: number): FuturesMonthCode | null {
  return Number.isInteger(month) && month >= 1 && month <= 12 ? FUTURES_MONTH_CODES[month - 1]! : null;
}

export interface DecodedFuturesSymbol {
  /** Cleaned input, upper case, no leading slash. */
  symbol: string;
  /** The product root, for example "ES" or "6E". */
  root: string;
  monthCode: FuturesMonthCode;
  monthName: string;
  month: number;
  quarterly: boolean;
  /** The digits as typed: "6", "26" or "2026". */
  yearDigits: string;
  /** Best reading of the year. */
  year: number;
  /** True when the year came from a single digit, so the decade is a guess. */
  yearInferred: boolean;
  /** Years the digit could mean: the best reading first, then the decade before and after. */
  candidateYears: number[];
  /** "ESZ6" style and "ESZ26" style spellings of the same contract. */
  oneDigit: string;
  twoDigit: string;
}

export interface DecodeFuturesOptions {
  /**
   * The year used to place a one-digit year. Pass the current year in an app. It is explicit so the
   * function stays deterministic. Default 2026.
   */
  referenceYear?: number;
}

const PATTERN = /^([A-Z0-9]{1,5}?)([FGHJKMNQUVXZ])(\d{4}|\d{1,2})$/;

function clean(input: string): string {
  return typeof input === "string" ? input.trim().toUpperCase().replace(/^\//, "").replace(/\s+/g, "") : "";
}

/**
 * Splits a futures symbol into root, month and year. Accepts one, two or four year digits
 * ("ESZ6", "ESZ26", "ESZ2026") and an optional leading slash ("/ESZ6").
 * A single digit means the year ending in that digit, from the reference year up to nine years ahead.
 * Returns null when the text is not root + month letter + year.
 */
export function decodeFuturesSymbol(input: string, options: DecodeFuturesOptions = {}): DecodedFuturesSymbol | null {
  const text = clean(input);
  const m = PATTERN.exec(text);
  if (!m) return null;
  const root = m[1]!;
  const monthCode = m[2] as FuturesMonthCode;
  const yearDigits = m[3]!;
  const reference = Number.isInteger(options.referenceYear) ? options.referenceYear! : 2026;
  if (/^\d+$/.test(root)) return null; // a bare number is not a product root

  let year: number;
  let candidateYears: number[];
  const yearInferred = yearDigits.length === 1;
  if (yearDigits.length === 4) {
    year = Number(yearDigits);
    if (year < 1990 || year > 2099) return null;
    candidateYears = [year];
  } else if (yearDigits.length === 2) {
    year = 2000 + Number(yearDigits);
    candidateYears = [year];
  } else {
    const digit = Number(yearDigits);
    // First year at or after the reference year that ends in this digit.
    const first = reference + ((digit - (reference % 10) + 10) % 10);
    year = first;
    candidateYears = [first, first - 10, first + 10];
  }
  const idx = FUTURES_MONTH_CODES.indexOf(monthCode);
  return {
    symbol: text,
    root,
    monthCode,
    monthName: MONTH_NAMES[idx]!,
    month: idx + 1,
    quarterly: FUTURES_MONTH_TABLE[idx]!.quarterly,
    yearDigits,
    year,
    yearInferred,
    candidateYears,
    oneDigit: `${root}${monthCode}${year % 10}`,
    twoDigit: `${root}${monthCode}${String(year % 100).padStart(2, "0")}`,
  };
}

/** Why a symbol could not be decoded, in plain words. Null when it decodes. */
export function describeFuturesSymbolProblem(input: string): string | null {
  const text = clean(input);
  if (!text) return "Type a futures symbol such as ESZ6.";
  if (decodeFuturesSymbol(text)) return null;
  if (!/^[A-Z0-9]+$/.test(text)) return "Use letters and digits only, with an optional leading slash.";
  if (!/\d{1,4}$/.test(text)) return "A futures symbol ends in the year, such as the 6 in ESZ6.";
  if (!/[FGHJKMNQUVXZ]\d{1,4}$/.test(text)) return "The character before the year must be a month code: F G H J K M N Q U V X Z.";
  return "Could not find a product root in front of the month code.";
}

/** Builds a symbol from a root, month number and year. `digits` is how many year digits to write. */
export function buildFuturesSymbol(root: string, month: number, year: number, digits: 1 | 2 | 4 = 1): string | null {
  const r = typeof root === "string" ? root.trim().toUpperCase().replace(/^\//, "") : "";
  const code = futuresMonthCode(month);
  if (!/^[A-Z0-9]{1,5}$/.test(r) || /^\d+$/.test(r) || !code || !Number.isInteger(year) || year < 1990 || year > 2099) return null;
  const y = digits === 4 ? String(year) : digits === 2 ? String(year % 100).padStart(2, "0") : String(year % 10);
  return `${r}${code}${y}`;
}
