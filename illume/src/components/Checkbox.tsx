import type { ReactNode } from "react";
import { useFieldIds } from "./Field";
import { cx } from "./cx";
import { IconCheck } from "./icons";

export interface CheckboxProps {
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  className?: string;
}

/** A square checkbox (native input underneath: Space toggles, forms and screen readers work). */
export function Checkbox({ label, checked, onChange, disabled = false, id, className }: CheckboxProps) {
  const { controlId } = useFieldIds(id, false);
  return (
    <label htmlFor={controlId} className={cx("il-check", disabled && "il-check--disabled", className)}>
      <input
        id={controlId}
        type="checkbox"
        className="il-check__input"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="il-check__box" aria-hidden="true">
        <IconCheck size={12} strokeWidth={2.5} />
      </span>
      <span className="il-check__label">{label}</span>
    </label>
  );
}
