import type { ReactNode } from 'react';
import { cx } from '@illume';

export interface Chip<K extends string> {
  id: K;
  label: string;
  icon?: ReactNode;
  count?: number;
}

/** A row of filters, one active (lit and cut) */
export function Chips<K extends string>({ label, chips, value, onChange }: { label: string; chips: readonly Chip<K>[]; value: K; onChange: (id: K) => void }) {
  return (
    <div className="ap-chips" role="group" aria-label={label}>
      {chips.map(chip => {
        const selected = chip.id === value;
        return (
          <button
            key={chip.id}
            type="button"
            aria-pressed={selected}
            className={cx('ap-chip', selected && 'il-cut is-active')}
            onClick={() => onChange(chip.id)}
          >
            {chip.icon}
            <span>{chip.label}</span>
            {chip.count !== undefined && <span className="ap-chip__count il-num">{chip.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
