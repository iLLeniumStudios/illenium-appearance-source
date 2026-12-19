import { type KeyboardEvent, type ReactNode, useId } from 'react';
import { IconButton, IconChevronDown, IconChevronUp, cx } from '@illume';
import { useLocales } from '../locales/i18n';

export interface StepperProps {
  label: ReactNode;
  /** Values to step through, in order */
  values: readonly number[];
  value: number;
  onChange: (value: number) => void;
  /** Text of a value (a name, "None"); default its number */
  format?: (value: number) => string;
  /** Next to the value (a favourite star) */
  trailing?: ReactNode;
  disabled?: boolean;
  className?: string;
}

/** Steps through a list of values: arrows (←/→ or ↑/↓), Home/End and the two buttons; wraps at the ends */
export function Stepper({ label, values, value, onChange, format, trailing, disabled = false, className }: StepperProps) {
  const id = useId();
  const { ui } = useLocales();
  const index = values.indexOf(value);
  const count = values.length;
  const step = (delta: number) => {
    if (count === 0) return;
    const from = index === -1 ? (delta > 0 ? -1 : 0) : index;
    onChange(values[(((from + delta) % count) + count) % count]);
  };
  const text = format ? format(value) : String(value);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys: Record<string, () => void> = {
      ArrowLeft: () => step(-1),
      ArrowDown: () => step(-1),
      ArrowRight: () => step(1),
      ArrowUp: () => step(1),
      PageDown: () => step(-10),
      PageUp: () => step(10),
      Home: () => count > 0 && onChange(values[0]),
      End: () => count > 0 && onChange(values[count - 1]),
    };
    const action = keys[event.key];
    if (!action || disabled) return;
    event.preventDefault();
    action();
  };

  return (
    <div className={cx('ap-stepper', disabled && 'is-disabled', className)}>
      <span className="ap-stepper__label" id={`${id}-label`}>
        {label}
      </span>
      <div className="ap-stepper__control">
        <IconButton
          label={ui.heritage.previous}
          icon={<IconChevronDown className="ap-rot-90" />}
          size="sm"
          disabled={disabled || count < 2}
          tabIndex={-1}
          onClick={() => step(-1)}
        />
        <div
          className="ap-stepper__value"
          role="spinbutton"
          tabIndex={disabled ? -1 : 0}
          aria-labelledby={`${id}-label`}
          aria-valuenow={value}
          aria-valuetext={text}
          aria-valuemin={values[0]}
          aria-valuemax={values[count - 1]}
          aria-disabled={disabled || undefined}
          onKeyDown={onKeyDown}
        >
          <span className="ap-stepper__text">{text}</span>
          {count > 0 && (
            <span className="ap-stepper__pos">
              {index + 1}/{count}
            </span>
          )}
        </div>
        <IconButton
          label={ui.heritage.next}
          icon={<IconChevronUp className="ap-rot-90" />}
          size="sm"
          disabled={disabled || count < 2}
          tabIndex={-1}
          onClick={() => step(1)}
        />
        {trailing}
      </div>
    </div>
  );
}
