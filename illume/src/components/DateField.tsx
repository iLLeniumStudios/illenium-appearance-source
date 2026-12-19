import { type ChangeEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useUiText } from "../context";
import { parseIsoDate, toIsoDate } from "../format/date";
import { cx } from "./cx";
import { type FieldBaseProps, FieldShell, useFieldIds } from "./Field";
import { IconCalendar } from "./icons";

type Segment = "day" | "month" | "year";
type Segments = Record<Segment, string>;

const ORDERS = {
  mdy: ["month", "day", "year"],
  dmy: ["day", "month", "year"],
  ymd: ["year", "month", "day"],
} as const satisfies Record<string, readonly Segment[]>;

const LENGTH: Record<Segment, number> = { day: 2, month: 2, year: 4 };

export interface DateFieldProps extends FieldBaseProps {
  /** ISO `YYYY-MM-DD`, or `null`. */
  value: string | null;
  /** The ISO date, or `null` while incomplete, impossible or out of range. */
  onChange: (value: string | null) => void;
  /** Earliest/latest allowed ISO dates (inclusive). */
  min?: string;
  max?: string;
  /** Segment order. Default `mdy`. */
  order?: keyof typeof ORDERS;
  required?: boolean;
  disabled?: boolean;
  id?: string;
}

function segmentsOf(iso: string | null): Segments {
  const parts = iso ? parseIsoDate(iso) : null;
  if (!parts) return { day: "", month: "", year: "" };
  return { day: String(parts.day).padStart(2, "0"), month: String(parts.month).padStart(2, "0"), year: String(parts.year) };
}

/**
 * Date as day/month/year number segments (dates of birth): typing a full segment moves to the next one,
 * Backspace in an empty segment goes back. Native date pickers are inconsistent in game overlays.
 */
export function DateField({ value, onChange, min, max, order = "mdy", required, disabled, id, error, hint, ...shell }: DateFieldProps) {
  const t = useUiText();
  const [segments, setSegments] = useState<Segments>(() => segmentsOf(value));
  const [touched, setTouched] = useState(false);
  const refs = useRef<Partial<Record<Segment, HTMLInputElement | null>>>({});
  const emitted = useRef(value);
  const segmentOrder = ORDERS[order];

  useEffect(() => {
    // Only values set by the parent (reset, prefill) replace the segments; echoes of our own emits keep what the
    // user typed, including incomplete input (emitted as null).
    if (value === emitted.current) return;
    emitted.current = value;
    setSegments(segmentsOf(value));
  }, [value]);

  const iso = isComplete(segments) ? toIsoDate(numbers(segments)) : null;
  const outOfRange = iso !== null && ((min !== undefined && iso < min) || (max !== undefined && iso > max));
  let own: string | undefined;
  if (touched && isComplete(segments) && iso === null) own = t("error_invalid_date");
  else if (touched && outOfRange) own = t("error_date_range", { min: min ?? "", max: max ?? "" });
  else if (touched && required && !isComplete(segments)) own = t("error_required");
  const shown = error ?? own;
  const ids = useFieldIds(id, (shown ?? hint) !== undefined);

  const update = (segment: Segment, text: string): void => {
    const next = { ...segments, [segment]: text.replace(/\D/g, "").slice(0, LENGTH[segment]) };
    setSegments(next);
    const date = isComplete(next) ? toIsoDate(numbers(next)) : null;
    const valid = date !== null && !(min !== undefined && date < min) && !(max !== undefined && date > max) ? date : null;
    if (valid !== value) {
      emitted.current = valid;
      onChange(valid);
    }
    if (next[segment].length === LENGTH[segment]) {
      const following = segmentOrder[segmentOrder.indexOf(segment) + 1];
      if (following) refs.current[following]?.focus();
    }
  };
  const onKeyDown = (segment: Segment, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Backspace" || segments[segment] !== "") return;
    const previous = segmentOrder[segmentOrder.indexOf(segment) - 1];
    if (previous) {
      event.preventDefault();
      refs.current[previous]?.focus();
    }
  };

  return (
    <FieldShell {...shell} hint={hint} error={shown} ids={ids} required={required} asGroup>
      <div
        role="group"
        aria-labelledby={ids.labelId}
        aria-describedby={ids.describedBy}
        className={cx("il-input", "il-date", disabled && "il-input--disabled")}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setTouched(true);
        }}
      >
        <IconCalendar className="il-date__icon" />
        {segmentOrder.map((segment, index) => (
          <span key={segment} className="il-date__segment">
            {index > 0 && (
              <span className="il-date__separator" aria-hidden="true">
                /
              </span>
            )}
            <input
              ref={(element) => {
                refs.current[segment] = element;
              }}
              id={index === 0 ? ids.controlId : undefined}
              className={cx("il-input__control", "il-date__input", `il-date__input--${segment}`)}
              inputMode="numeric"
              autoComplete="off"
              aria-label={t(segment)}
              aria-invalid={shown ? true : undefined}
              placeholder={segment === "year" ? "YYYY" : segment === "month" ? "MM" : "DD"}
              value={segments[segment]}
              maxLength={LENGTH[segment]}
              disabled={disabled}
              onChange={(event: ChangeEvent<HTMLInputElement>) => update(segment, event.target.value)}
              onKeyDown={(event) => onKeyDown(segment, event)}
            />
          </span>
        ))}
      </div>
    </FieldShell>
  );
}

function isComplete(segments: Segments): boolean {
  return segments.year.length === 4 && segments.month !== "" && segments.day !== "";
}

function numbers(segments: Segments): { year: number; month: number; day: number } {
  return { year: Number(segments.year), month: Number(segments.month), day: Number(segments.day) };
}
