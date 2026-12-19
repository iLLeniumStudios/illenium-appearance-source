import { type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useRef } from 'react';
import { cx } from '@illume';

export interface SwatchesProps {
  label: string;
  /** One entry per value 0..n-1: an rgb colour or an image / number to show */
  items: readonly ({ rgb: readonly number[] } | { content: ReactNode })[];
  value: number;
  onChange: (value: number) => void;
  /** Accessible text of a value */
  describe: (value: number) => string;
  /** Swatches per row (arrow up / down move by this) */
  columns?: number;
  /** Marked with a square dot (owned colours) */
  marked?: ReadonlySet<number>;
  /** One scrolling row (colourways) instead of a wrapping grid; the selected swatch stays in view */
  row?: boolean;
  className?: string;
}

/** A palette (hair, makeup) or colourway picker: roving focus, arrows in two dimensions, selection follows focus */
export function Swatches({ label, items, value, onChange, describe, columns = 12, marked, row = false, className }: SwatchesProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const count = items.length;
  const perRow = row ? count : columns;

  // A value changed by a shortcut (Z / X) may sit outside the scrolling row
  useEffect(() => {
    if (row) refs.current[value]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [row, value]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -perRow, ArrowDown: perRow };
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
      className={cx('ap-swatches', row && 'ap-swatches--row', className)}
      role="radiogroup"
      aria-label={label}
      style={{ '--ap-swatch-columns': perRow } as CSSProperties}
      onKeyDown={onKeyDown}
    >
      {items.map((item, index) => {
        const selected = index === value;
        const style: CSSProperties | undefined =
          'rgb' in item ? { background: `rgb(${item.rgb.slice(0, 3).join(', ')})` } : undefined;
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
            className={cx('ap-swatch', 'rgb' in item && 'ap-swatch--colour', selected && 'il-cut is-active')}
            style={style}
            onClick={() => onChange(index)}
          >
            {'content' in item && item.content}
            {marked?.has(index) && <span className="ap-swatch__mark" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}
