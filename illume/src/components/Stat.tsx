import type { CSSProperties, ReactNode } from "react";
import { cx } from "./cx";

/** HUD colours defined by the theme (`--il-stat-<name>`). */
const NAMED: Record<string, true> = { accent: true, health: true, armor: true, hunger: true, thirst: true, stress: true, stamina: true, oxygen: true };

/** A named HUD colour or any CSS colour. */
export type StatColor = "accent" | "health" | "armor" | "hunger" | "thirst" | "stress" | "stamina" | "oxygen" | (string & {});

function colorValue(color: StatColor): string {
  return Object.hasOwn(NAMED, color) ? `var(--il-stat-${color})` : color;
}

/** `value` as a 0..1 fraction of `max`, clamped. */
export function statFraction(value: number, max = 100): number {
  if (!Number.isFinite(value) || max <= 0) return 0;
  return Math.min(1, Math.max(0, value / max));
}

interface StatBaseProps {
  value: number;
  /** Default 100. */
  max?: number;
  /** Accessible name; also shown by `StatBar` unless `hideLabel`. */
  label: string;
  icon?: ReactNode;
  color?: StatColor;
  /** Pulses at or below this value (low hunger, bleeding). */
  warnAt?: number;
  /** Shows the rounded value. */
  showValue?: boolean;
  className?: string;
}

export interface StatBarProps extends StatBaseProps {
  hideLabel?: boolean;
  size?: "sm" | "md";
}

/** Horizontal status bar for HUDs and character sheets. */
export function StatBar({ value, max = 100, label, icon, color = "accent", warnAt, showValue = false, hideLabel = false, size = "md", className }: StatBarProps) {
  const fraction = statFraction(value, max);
  const warn = warnAt !== undefined && value <= warnAt;
  const style = { "--il-stat-color": colorValue(color), "--il-stat-fill": fraction } as CSSProperties;
  return (
    <div
      className={cx("il-statbar", `il-statbar--${size}`, warn && "il-stat--warn", className)}
      style={style}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
    >
      {(icon || !hideLabel || showValue) && (
        <div className="il-statbar__meta">
          {icon && <span className="il-statbar__icon">{icon}</span>}
          {!hideLabel && <span className="il-statbar__label">{label}</span>}
          {showValue && <span className="il-statbar__value">{Math.round(value)}</span>}
        </div>
      )}
      <div className="il-statbar__track">
        <div className="il-statbar__fill" />
      </div>
    </div>
  );
}

export interface RingStatProps extends StatBaseProps {
  /** Diameter in px. Default 44. */
  size?: number;
  /** Ring width in px. Default 4. */
  thickness?: number;
}

/** Circular status ring with an icon (or the value) in the middle: compact HUD statuses. */
export function RingStat({ value, max = 100, label, icon, color = "accent", warnAt, showValue = false, size = 44, thickness = 4, className }: RingStatProps) {
  const fraction = statFraction(value, max);
  const warn = warnAt !== undefined && value <= warnAt;
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const style = { "--il-stat-color": colorValue(color), width: size, height: size } as CSSProperties;
  return (
    <div
      className={cx("il-ring", warn && "il-stat--warn", className)}
      style={style}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="il-ring__track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={thickness} />
        <circle
          className="il-ring__fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={thickness}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="il-ring__center">{showValue ? Math.round(value) : icon}</span>
    </div>
  );
}
