import type { CSSProperties, ReactNode } from "react";
import { cx } from "./cx";
import { statFraction } from "./Stat";

export interface ProgressBarProps {
  /** Omit for an indeterminate bar (unknown duration). */
  value?: number;
  /** Default 100. */
  max?: number;
  /** Accessible name; shown above the bar unless `hideLabel`. */
  label: string;
  hideLabel?: boolean;
  /** Text at the right of the label (`18.4 / 30 kg`, `64%`). */
  valueText?: ReactNode;
  /** Over the limit (too heavy, over balance): danger bar, and the label sits on a plate. */
  over?: boolean;
  thin?: boolean;
  className?: string;
}

/** A light bar on a dark track; linear and truthful. */
export function ProgressBar({ value, max = 100, label, hideLabel = false, valueText, over = false, thin = false, className }: ProgressBarProps) {
  const indeterminate = value === undefined;
  const style = indeterminate ? undefined : ({ "--il-progress": statFraction(value, max) } as CSSProperties);
  return (
    <div
      className={cx("il-progress", over && "il-progress--over", thin && "il-progress--thin", indeterminate && "il-progress--indeterminate", className)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={indeterminate ? undefined : 0}
      aria-valuemax={indeterminate ? undefined : max}
      aria-valuenow={indeterminate ? undefined : Math.round(value)}
      style={style}
    >
      {(!hideLabel || valueText !== undefined) && (
        <div className="il-progress__top">
          {!hideLabel && <span>{label}</span>}
          {valueText !== undefined && <span className="il-progress__value">{valueText}</span>}
        </div>
      )}
      <div className="il-progress__track">
        <div className="il-progress__fill" />
      </div>
    </div>
  );
}

export interface ProgressCircleProps {
  value: number;
  max?: number;
  label: string;
  /** Diameter in px. Default 48. */
  size?: number;
  /** Ring width in px. Default 4. */
  thickness?: number;
  /** Centre content; default the percentage. */
  children?: ReactNode;
  className?: string;
}

/** A circular progress (world-anchored actions, cooldowns). */
export function ProgressCircle({ value, max = 100, label, size = 48, thickness = 4, children, className }: ProgressCircleProps) {
  const fraction = statFraction(value, max);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <div
      className={cx("il-pcircle", className)}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="il-pcircle__track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={thickness} />
        <circle
          className="il-pcircle__fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={thickness}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="il-pcircle__value">{children ?? `${Math.round(fraction * 100)}%`}</span>
    </div>
  );
}
