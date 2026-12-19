import { type ChangeEvent, type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { type UiStringKey, type UiTranslate, useUiText } from "../context";
import { formatMoney, type MoneyParseError, parseMoney } from "../format/money";
import { type NumberParseError, parseNumber, stepNumber } from "../format/number";
import { Button } from "./Button";
import { cx } from "./cx";
import { type FieldBaseProps, FieldShell, useFieldIds } from "./Field";
import { IconMinus, IconPlus } from "./icons";

type ParseResult<E extends string> = { readonly ok: true; readonly value: number } | { readonly ok: false; readonly error: E };

interface ParsedTextOptions<E extends string> {
  value: number | null;
  onChange: (value: number | null) => void;
  parse: (text: string) => ParseResult<E>;
  format: (value: number) => string;
}

/**
 * Text state of a numeric input: free typing while focused (the value is `null` while the text is invalid),
 * formatted text when blurred, and external value changes shown while not editing.
 */
function useParsedText<E extends string>({ value, onChange, parse, format }: ParsedTextOptions<E>) {
  const [text, setText] = useState(() => (value === null ? "" : format(value)));
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false);
  const formatted = value === null ? "" : format(value);
  const shownValue = useRef(formatted);

  useEffect(() => {
    // The value changed (reset, Max button): show it unless the user is mid-edit. A blur alone never rewrites
    // the text, so invalid input stays visible next to its error.
    if (formatted === shownValue.current) return;
    shownValue.current = formatted;
    if (!focused) setText(formatted);
  }, [formatted, focused]);

  const result = parse(text);
  const emit = (next: string): void => {
    setText(next);
    const parsed = parse(next);
    const nextValue = parsed.ok ? parsed.value : null;
    if (nextValue !== value) onChange(nextValue);
  };
  return {
    text,
    result,
    touched,
    emit,
    inputProps: {
      value: text,
      onChange: (event: ChangeEvent<HTMLInputElement>) => emit(event.target.value),
      onFocus: () => setFocused(true),
      onBlur: () => {
        setFocused(false);
        setTouched(true);
        if (result.ok) setText(format(result.value));
      },
    },
  };
}

interface NumericFieldProps extends FieldBaseProps {
  value: number | null;
  /** `null` while the input is empty or invalid. */
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  id?: string;
  autoFocus?: boolean;
}

export interface NumberFieldProps extends NumericFieldProps {
  /** Arrow-key and stepper increment. Default 1. */
  step?: number;
  integer?: boolean;
  /** Shows −/+ buttons. Default true. */
  stepper?: boolean;
  /** Unit after the number (`km/h`, `%`). */
  unit?: ReactNode;
}

const NUMBER_ERRORS: Record<Exclude<NumberParseError, "empty">, UiStringKey> = {
  invalid: "error_invalid_number",
  not_integer: "error_not_integer",
  too_small: "error_too_small",
  too_large: "error_too_large",
};

/** Number input with min/max/step, ArrowUp/ArrowDown (Shift ×10) and optional stepper buttons. */
export function NumberField({
  value,
  onChange,
  min,
  max,
  step = 1,
  integer = false,
  stepper = true,
  unit,
  required,
  disabled,
  placeholder,
  id,
  autoFocus,
  error,
  hint,
  ...shell
}: NumberFieldProps) {
  const t = useUiText();
  const bounds = { min, max, step, integer };
  const field = useParsedText({ value, onChange, parse: (text) => parseNumber(text, bounds), format: String });
  const own = !field.result.ok && field.touched ? fieldError(field.result.error, required, NUMBER_ERRORS, t, { min, max }) : undefined;
  const shown = error ?? own;
  const ids = useFieldIds(id, (shown ?? hint) !== undefined);

  const stepBy = (count: number): void => {
    const base = field.result.ok ? field.result.value : (min ?? 0);
    field.emit(String(stepNumber(base, count, bounds)));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    stepBy((event.key === "ArrowUp" ? 1 : -1) * (event.shiftKey ? 10 : 1));
  };

  return (
    <FieldShell {...shell} hint={hint} error={shown} ids={ids} required={required}>
      <div className={cx("il-input", disabled && "il-input--disabled")}>
        {stepper && (
          <Button variant="ghost" size="sm" className="il-input__step" icon={<IconMinus />} aria-label={t("decrease")} tabIndex={-1} disabled={disabled || (min !== undefined && value !== null && value <= min)} onClick={() => stepBy(-1)} />
        )}
        <input
          {...field.inputProps}
          id={ids.controlId}
          className="il-input__control il-input__control--numeric"
          inputMode={integer ? "numeric" : "decimal"}
          role="spinbutton"
          aria-valuenow={value ?? undefined}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-invalid={shown ? true : undefined}
          aria-describedby={ids.describedBy}
          required={required}
          disabled={disabled}
          placeholder={placeholder}
          autoFocus={autoFocus}
          autoComplete="off"
          onKeyDown={onKeyDown}
        />
        {unit && <span className="il-input__adornment">{unit}</span>}
        {stepper && (
          <Button variant="ghost" size="sm" className="il-input__step" icon={<IconPlus />} aria-label={t("increase")} tabIndex={-1} disabled={disabled || (max !== undefined && value !== null && value >= max)} onClick={() => stepBy(1)} />
        )}
      </div>
    </FieldShell>
  );
}

export interface MoneyFieldProps extends NumericFieldProps {
  /** Shows a Max button that fills in `max` (e.g. the balance). */
  showMax?: boolean;
  /** Currency symbol shown before the amount. Default `$`. */
  symbol?: string;
}

const MONEY_ERRORS: Record<Exclude<MoneyParseError, "empty">, UiStringKey> = {
  invalid: "error_invalid_amount",
  fraction: "error_amount_fraction",
  negative: "error_amount_negative",
  too_small: "error_too_small",
  too_large: "error_too_large",
};

/**
 * Whole-dollar amount input: accepts `1500`, `1,500`, `$1 500`, `1.5k`, `2m`; shows grouped digits when blurred.
 * The value is an integer, or `null` while the text is empty or invalid.
 */
export function MoneyField({
  value,
  onChange,
  min = 0,
  max,
  showMax = false,
  symbol = "$",
  required,
  disabled,
  placeholder,
  id,
  autoFocus,
  error,
  hint,
  ...shell
}: MoneyFieldProps) {
  const t = useUiText();
  const field = useParsedText({
    value,
    onChange,
    parse: (text) => parseMoney(text, { min, ...(max === undefined ? {} : { max }) }),
    format: (amount) => formatMoney(amount, { symbol: "" }),
  });
  const own =
    !field.result.ok && field.touched
      ? fieldError(field.result.error, required, MONEY_ERRORS, t, { min: formatMoney(min, { symbol }), max: max === undefined ? "" : formatMoney(max, { symbol }) })
      : undefined;
  const shown = error ?? own;
  const ids = useFieldIds(id, (shown ?? hint) !== undefined);

  return (
    <FieldShell {...shell} hint={hint} error={shown} ids={ids} required={required}>
      <div className={cx("il-input", disabled && "il-input--disabled")}>
        <span className="il-input__adornment il-input__currency" aria-hidden="true">
          {symbol}
        </span>
        <input
          {...field.inputProps}
          id={ids.controlId}
          className="il-input__control il-input__control--numeric"
          inputMode="decimal"
          aria-invalid={shown ? true : undefined}
          aria-describedby={ids.describedBy}
          required={required}
          disabled={disabled}
          placeholder={placeholder}
          autoFocus={autoFocus}
          autoComplete="off"
        />
        {showMax && max !== undefined && (
          <Button variant="ghost" size="sm" disabled={disabled} onClick={() => field.emit(String(max))}>
            {t("max")}
          </Button>
        )}
      </div>
    </FieldShell>
  );
}

function fieldError<E extends string>(
  error: E,
  required: boolean | undefined,
  messages: Record<Exclude<E, "empty">, UiStringKey>,
  t: UiTranslate,
  vars: Readonly<Record<string, string | number | undefined>>,
): string | undefined {
  if (error === "empty") return required ? t("error_required") : undefined;
  const defined = Object.fromEntries(Object.entries(vars).filter((entry): entry is [string, string | number] => entry[1] !== undefined));
  return t(messages[error as Exclude<E, "empty">], defined);
}
