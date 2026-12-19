import { Slider } from '@illume';

/** A game range as Lua sends it (game/customization.lua): the bounds are game values, `factor` the step */
export interface RangeSettings {
  min: number;
  max: number;
  factor: number;
}

/** A slider value rounded to the step's precision, so steps of 0.1 never send 0.30000000000000004 */
export const roundToStep = (value: number): number => Math.round(value * 1000) / 1000;

/** "+40%" / "-20%" for ranges around 0, "60%" for 0..1 ranges */
export function rangePercent(value: number, { min, max }: Pick<RangeSettings, 'min' | 'max'>): string {
  const share = Math.round((value / Math.max(Math.abs(min), Math.abs(max), Number.EPSILON)) * 100);
  return min < 0 && share > 0 ? `+${share}%` : `${share}%`;
}

interface RangeProps {
  label: string;
  settings: RangeSettings;
  value: number;
  onChange: (value: number) => void;
  /** Words under the two ends ("Father" / "Mother") */
  ends?: [string, string];
}

/** A game range (face features, mixes, opacities) on the kit slider: arrows, PageUp / PageDown, Home / End */
export function Range({ label, settings, value, onChange, ends }: RangeProps) {
  const { min, max, factor } = settings;
  return (
    <div className="ap-range">
      <Slider
        label={label}
        min={min}
        max={max}
        step={factor}
        value={Math.min(max, Math.max(min, value))}
        format={current => rangePercent(current, settings)}
        onChange={current => onChange(roundToStep(current))}
      />
      {ends && (
        <div className="ap-range__ends" aria-hidden="true">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </div>
      )}
    </div>
  );
}
