import type { CSSProperties, ReactNode } from "react";
import { useFieldIds } from "./Field";
import { cx } from "./cx";

export interface SliderProps {
  label: ReactNode;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Text of the value shown next to the label (unit, percent). Default the number. */
  format?: (value: number) => string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

/** A range slider (native input: arrows, PageUp/PageDown, Home/End). */
export function Slider({ label, value, onChange, min = 0, max = 100, step = 1, format, disabled = false, id, className }: SliderProps) {
  const { controlId, labelId } = useFieldIds(id, false);
  const fill = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <div className={cx("il-slider", className)}>
      <div className="il-slider__top">
        <label id={labelId} htmlFor={controlId}>
          {label}
        </label>
        <span className="il-slider__value">{format ? format(value) : value}</span>
      </div>
      <input
        id={controlId}
        type="range"
        className="il-slider__input"
        style={{ "--il-slider-fill": `${fill}%` } as CSSProperties}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={format ? format(value) : undefined}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}
