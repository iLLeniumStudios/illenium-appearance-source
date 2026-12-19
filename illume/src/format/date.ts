/** Calendar dates as ISO `YYYY-MM-DD` strings (no time zone), as used for dates of birth. */

export interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Parts of a valid ISO date; `null` for malformed or impossible dates (`2023-02-29`). */
export function parseIsoDate(iso: string): DateParts | null {
  const match = ISO_DATE.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

/** ISO string of the parts; `null` when they do not form a real date. */
export function toIsoDate(parts: DateParts): string | null {
  const { year, month, day } = parts;
  if (![year, month, day].every(Number.isInteger)) return null;
  if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Whole years between `birth` and `on` (both ISO); `null` if either is invalid. */
export function ageOn(birth: string, on: string): number | null {
  const b = parseIsoDate(birth);
  const d = parseIsoDate(on);
  if (!b || !d) return null;
  const hadBirthday = d.month > b.month || (d.month === b.month && d.day >= b.day);
  return d.year - b.year - (hadBirthday ? 0 : 1);
}
