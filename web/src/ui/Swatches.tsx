import { useRef, type KeyboardEvent } from 'react';
import { cx } from '@illume';

export interface SwatchesProps {
  label: string;
  /** One rgb colour per value 0..n-1 */
  colours: readonly (readonly number[])[];
  value: number;
  onChange: (value: number) => void;
  /** Accessible text of a value */
  describe: (value: number) => string;
  /** Swatches per row (arrow up / down move by this) */
  columns: number;
}

/** A palette (hair, makeup): roving focus, arrows in two dimensions, selection follows focus */
export function Swatches({ label, colours, value, onChange, describe, columns }: SwatchesProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const count = colours.length;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns };
    let next: number | undefined;
    if (event.key in moves) next = Math.min(count - 1, Math.max(0, value + moves[event.key]));
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = count - 1;
    if (next === undefined) return;
    event.preventDefault();
    refs.current[next]?.focus();
    if (next !== value) onChange(next);
  };

  return (
    <div
      className="ap-swatches"
      role="radiogroup"
      aria-label={label}
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      onKeyDown={onKeyDown}
    >
      {colours.map((rgb, index) => {
        const selected = index === value;
        return (
          <button
            key={index}
            ref={element => {
              refs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={describe(index)}
            tabIndex={selected || (value < 0 && index === 0) ? 0 : -1}
            className={cx('ap-swatch', selected && 'is-active')}
            style={{ background: `rgb(${rgb.slice(0, 3).join(', ')})` }}
            onClick={() => onChange(index)}
          />
        );
      })}
    </div>
  );
}
