/** Number input helpers: parsing, clamping and keyboard stepping without float drift. */

export interface NumberBounds {
  min?: number | undefined;
  max?: number | undefined;
  /** Arrow-key increment; also the precision of stepped values. Default 1. */
  step?: number | undefined;
  /** Only whole numbers are valid. */
  integer?: boolean | undefined;
}

export type NumberParseError = "empty" | "invalid" | "not_integer" | "too_small" | "too_large";
export type NumberParseResult = { readonly ok: true; readonly value: number } | { readonly ok: false; readonly error: NumberParseError };

export function clampNumber(value: number, { min = -Infinity, max = Infinity }: NumberBounds): number {
  return Math.min(max, Math.max(min, value));
}

/** Parses `1234`, `-12.5`, `1,234.5` (commas are grouping) and checks the bounds. */
export function parseNumber(input: string, bounds: NumberBounds = {}): NumberParseResult {
  const text = input.replace(/[\s,_]/g, "");
  if (text === "" || text === "-") return { ok: false, error: "empty" };
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(text)) return { ok: false, error: "invalid" };
  const value = Number(text);
  if (bounds.integer && !Number.isInteger(value)) return { ok: false, error: "not_integer" };
  if (bounds.min !== undefined && value < bounds.min) return { ok: false, error: "too_small" };
  if (bounds.max !== undefined && value > bounds.max) return { ok: false, error: "too_large" };
  return { ok: true, value };
}

function decimals(value: number): number {
  const text = String(value);
  const dot = text.indexOf(".");
  return dot === -1 ? 0 : text.length - dot - 1;
}

/** `value` moved by `count` steps, rounded to the step's precision and clamped (`0.1 + 0.2` gives `0.3`). */
export function stepNumber(value: number, count: number, bounds: NumberBounds = {}): number {
  const step = bounds.step ?? 1;
  const precision = Math.max(decimals(step), decimals(value));
  const next = Number((value + step * count).toFixed(precision));
  return clampNumber(next, bounds);
}
