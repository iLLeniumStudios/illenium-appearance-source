import { type KeyboardEvent, type ReactNode, useId, useState } from 'react';
import { IconButton, IconChevronDown, IconChevronUp, cx } from '@illume';
import { fmt, useLocales } from '../locales/i18n';
import { jumpTarget } from '../editor/gridMode';

export interface PieceStepperProps {
  label: string;
  /** Values in list order (the filtered list) */
  values: readonly number[];
  value: number;
  onChange: (value: number) => void;
  /** Under the number: the piece's game name */
  caption?: ReactNode;
  className?: string;
}

/**
 * Numbers mode's piece picker: previous / the exact number / next. Typing a number and pressing Enter jumps to that
 * piece (not a search); an unknown number is refused and the field goes back to the current piece.
 */
export function PieceStepper({ label, values, value, onChange, caption, className }: PieceStepperProps) {
  const id = useId();
  const { ui } = useLocales();
  // What the player typed, for the piece it was typed on: a piece picked elsewhere shows its own number again
  const [typed, setTyped] = useState<{ on: number; text: string; invalid: boolean }>();
  const draft = typed?.on === value ? typed.text : undefined;
  const invalid = typed?.on === value && typed.invalid;
  const setDraft = (text: string | undefined) =>
    setTyped(text === undefined ? undefined : { on: value, text, invalid: false });
  const setInvalid = (next: boolean) => setTyped(current => (current ? { ...current, invalid: next } : current));
  const index = values.indexOf(value);
  const count = values.length;

  const step = (delta: number) => {
    if (count === 0) return;
    const from = index === -1 ? (delta > 0 ? -1 : 0) : index;
    onChange(values[(((from + delta) % count) + count) % count]);
  };

  const commit = () => {
    if (draft === undefined) return;
    const target = jumpTarget(draft, values);
    if (target === null) {
      setInvalid(true);
      return;
    }
    setDraft(undefined);
    if (target !== value) onChange(target);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commit();
    } else if (event.key === 'Escape' && draft !== undefined) {
      event.preventDefault();
      event.stopPropagation();
      setDraft(undefined);
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      step(event.key === 'ArrowUp' ? 1 : -1);
    }
  };

  return (
    <div className={cx('ap-piece', className)}>
      <label className="ap-piece__label il-label" htmlFor={`${id}-input`}>
        {label}
      </label>
      <div className="ap-piece__control">
        <IconButton
          label={ui.heritage.previous}
          icon={<IconChevronDown className="ap-rot-90" />}
          size="sm"
          disabled={count < 2}
          onClick={() => step(-1)}
        />
        <input
          id={`${id}-input`}
          className={cx('ap-piece__input il-num', invalid && 'is-invalid')}
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={invalid || undefined}
          aria-describedby={`${id}-pos`}
          value={draft ?? String(value)}
          onFocus={event => event.currentTarget.select()}
          onChange={event => setDraft(event.target.value)}
          onBlur={() => setDraft(undefined)}
          onKeyDown={onKeyDown}
        />
        <IconButton
          label={ui.heritage.next}
          icon={<IconChevronUp className="ap-rot-90" />}
          size="sm"
          disabled={count < 2}
          onClick={() => step(1)}
        />
      </div>
      <span className="ap-piece__pos" id={`${id}-pos`}>
        {invalid ? ui.grid.noSuchNumber : count > 0 ? fmt(ui.grid.position, index + 1, count) : ''}
      </span>
      {caption && <span className="ap-piece__caption">{caption}</span>}
    </div>
  );
}
