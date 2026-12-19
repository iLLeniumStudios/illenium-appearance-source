/**
 * Money is always an integer number of dollars (docs/resources.md). These helpers parse what players type into
 * money inputs and format amounts for display. Parsing is exact (string arithmetic), so `1.1k` is 1100 and
 * never 1100.0000000000002.
 */

export interface MoneyFormatOptions {
  /** Currency symbol placed before the amount. Default `$`. */
  symbol?: string;
  /** BCP 47 locale of the digit grouping. Default `en-US`. */
  locale?: string;
}

const groupFormats = new Map<string, Intl.NumberFormat>();
const compactFormats = new Map<string, Intl.NumberFormat>();

function cached(cache: Map<string, Intl.NumberFormat>, locale: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  let format = cache.get(locale);
  if (!format) cache.set(locale, (format = new Intl.NumberFormat(locale, options)));
  return format;
}

/** `$1,234,567`, `-$50`. Fractions are truncated toward zero (amounts are integers). */
export function formatMoney(amount: number, options: MoneyFormatOptions = {}): string {
  const whole = Math.trunc(amount);
  const digits = cached(groupFormats, options.locale ?? "en-US", { maximumFractionDigits: 0 }).format(Math.abs(whole));
  return `${whole < 0 ? "-" : ""}${options.symbol ?? "$"}${digits}`;
}

/** `$950`, `$12.5K`, `$3.2M`: for HUDs and tight cells. */
export function formatMoneyCompact(amount: number, options: MoneyFormatOptions = {}): string {
  const whole = Math.trunc(amount);
  const digits = cached(compactFormats, options.locale ?? "en-US", { notation: "compact", maximumFractionDigits: 1 }).format(Math.abs(whole));
  return `${whole < 0 ? "-" : ""}${options.symbol ?? "$"}${digits}`;
}

export type MoneyParseError = "empty" | "invalid" | "fraction" | "negative" | "too_small" | "too_large";
export type MoneyParseResult = { readonly ok: true; readonly value: number } | { readonly ok: false; readonly error: MoneyParseError };

export interface MoneyParseOptions {
  /** Smallest accepted amount. Default 0. A negative `min` allows negative input. */
  min?: number;
  /** Largest accepted amount. Default `Number.MAX_SAFE_INTEGER`. */
  max?: number;
}

const SUFFIX_ZEROS: Record<string, number> = { k: 3, m: 6, b: 9 };
// Currency symbols, whitespace (incl. no-break and thin spaces), grouping commas, underscores and apostrophes.
const NOISE = /[$€£\s\u00a0\u202f,_']/g;
const AMOUNT = /^(-)?(\d*)(?:\.(\d*))?([kmb])?$/i;

/**
 * Parses typed money input into whole dollars: `1234`, `$1,234`, `1 234`, `12.00`, and the shorthands `1.5k`,
 * `2m`, `1b`. A dot is always the decimal separator; a result with cents (`12.50`, `1.2345k`) is a `fraction` error.
 */
export function parseMoney(input: string, options: MoneyParseOptions = {}): MoneyParseResult {
  const min = options.min ?? 0;
  const max = Math.min(options.max ?? Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER);
  const text = input.replace(NOISE, "");
  if (text === "" || text === "-") return { ok: false, error: "empty" };
  const match = AMOUNT.exec(text);
  if (!match) return { ok: false, error: "invalid" };
  const [, sign, intDigits = "", fracDigits = "", suffix] = match;
  if (intDigits === "" && fracDigits === "") return { ok: false, error: "invalid" };

  const zeros = suffix ? (SUFFIX_ZEROS[suffix.toLowerCase()] ?? 0) : 0;
  // Shift the decimal point right by `zeros`: the shifted-out fraction digits join the integer part.
  const shifted = fracDigits.slice(0, zeros).padEnd(zeros, "0");
  const remainder = fracDigits.slice(zeros);
  if (/[1-9]/.test(remainder)) return { ok: false, error: "fraction" };
  const digits = (intDigits + shifted).replace(/^0+(?=\d)/, "");
  // Longer than MAX_SAFE_INTEGER's 16 digits: certainly too large, and Number() would round it.
  const magnitude = digits.length > 16 ? Infinity : Number(digits);
  const value = sign && magnitude !== 0 ? -magnitude : magnitude;

  if (value < 0 && min >= 0) return { ok: false, error: "negative" };
  if (value < min) return { ok: false, error: "too_small" };
  if (value > max) return { ok: false, error: "too_large" };
  return { ok: true, value };
}
