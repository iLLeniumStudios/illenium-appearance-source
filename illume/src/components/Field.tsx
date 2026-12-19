import { type InputHTMLAttributes, type ReactNode, type Ref, useId } from "react";
import { cx } from "./cx";

export interface FieldBaseProps {
  label: ReactNode;
  /** Help text below the control. */
  hint?: ReactNode | undefined;
  /** Error text; marks the control invalid. Replaces the hint. */
  error?: ReactNode | undefined;
  /** Visually hides the label (still announced). */
  hideLabel?: boolean | undefined;
  className?: string | undefined;
}

export interface FieldIds {
  readonly controlId: string;
  readonly labelId: string;
  readonly describedBy: string | undefined;
}

/** Stable ids for a field's control, label and description. */
export function useFieldIds(id: string | undefined, hasDescription: boolean): FieldIds {
  const generated = useId();
  const controlId = id ?? `${generated}-control`;
  return { controlId, labelId: `${controlId}-label`, describedBy: hasDescription ? `${controlId}-description` : undefined };
}

interface FieldShellProps extends FieldBaseProps {
  ids: FieldIds;
  required?: boolean | undefined;
  /** Labels a group (date segments) instead of one input. */
  asGroup?: boolean;
  children: ReactNode;
}

/** Label, control slot and hint/error text, shared by every field. */
export function FieldShell({ label, hint, error, hideLabel, className, ids, required, asGroup, children }: FieldShellProps) {
  const description = error ?? hint;
  return (
    <div className={cx("il-field", error !== undefined && error !== null && "il-field--invalid", className)}>
      {asGroup ? (
        <span id={ids.labelId} className={cx("il-field__label", hideLabel && "il-sr-only")}>
          {label}
          {required && <span aria-hidden="true"> *</span>}
        </span>
      ) : (
        <label id={ids.labelId} htmlFor={ids.controlId} className={cx("il-field__label", hideLabel && "il-sr-only")}>
          {label}
          {required && <span aria-hidden="true"> *</span>}
        </label>
      )}
      {children}
      {description !== undefined && description !== null && (
        <p id={ids.describedBy} className={cx("il-field__description", error !== undefined && error !== null && "il-field__error")} role={error ? "alert" : undefined}>
          {description}
        </p>
      )}
    </div>
  );
}

export interface TextFieldProps extends FieldBaseProps, Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "className"> {
  /** Content inside the field before the text (icon, prefix). */
  leading?: ReactNode;
  trailing?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

export function TextField({ label, hint, error, hideLabel, className, leading, trailing, id, ...input }: TextFieldProps) {
  const ids = useFieldIds(id, (error ?? hint) !== undefined);
  return (
    <FieldShell label={label} hint={hint} error={error} hideLabel={hideLabel} className={className} ids={ids} required={input.required}>
      <div className="il-input">
        {leading && <span className="il-input__adornment">{leading}</span>}
        <input
          type="text"
          {...input}
          id={ids.controlId}
          className="il-input__control"
          aria-invalid={error ? true : undefined}
          aria-describedby={ids.describedBy}
        />
        {trailing && <span className="il-input__adornment">{trailing}</span>}
      </div>
    </FieldShell>
  );
}

export interface ToggleProps {
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  description?: ReactNode;
  disabled?: boolean;
  id?: string;
  className?: string | undefined;
}

/** An on/off switch (`role="switch"`); Space or Enter toggles. */
export function Toggle({ label, checked, onChange, description, disabled = false, id, className }: ToggleProps) {
  const ids = useFieldIds(id, description !== undefined);
  return (
    <div className={cx("il-toggle", disabled && "il-toggle--disabled", className)}>
      <button
        id={ids.controlId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={ids.labelId}
        aria-describedby={ids.describedBy}
        disabled={disabled}
        className={cx("il-toggle__switch", checked && "il-toggle__switch--on")}
        onClick={() => onChange(!checked)}
      >
        <span className="il-toggle__thumb" />
      </button>
      <span className="il-toggle__text">
        <label id={ids.labelId} htmlFor={ids.controlId} className="il-toggle__label">
          {label}
        </label>
        {description && (
          <span id={ids.describedBy} className="il-toggle__description">
            {description}
          </span>
        )}
      </span>
    </div>
  );
}
