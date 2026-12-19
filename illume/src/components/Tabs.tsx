import { type KeyboardEvent, type ReactNode, useId, useRef } from "react";
import { moveIndex } from "../a11y/keys";
import { cx } from "./cx";

export interface TabItem<K extends string = string> {
  readonly id: K;
  readonly label: ReactNode;
  readonly icon?: ReactNode;
  /** Small count or marker after the label. */
  readonly badge?: ReactNode;
  readonly disabled?: boolean;
  /** Panel content; omit to render panels yourself from `value`. */
  readonly content?: ReactNode;
}

export interface TabsProps<K extends string> {
  items: readonly TabItem<K>[];
  value: K;
  onChange: (id: K) => void;
  /** Accessible name of the tab list. */
  label: string;
  orientation?: "horizontal" | "vertical";
  className?: string;
}

/** ARIA tabs with roving focus: arrows (wrapping), Home/End; selection follows focus. */
export function Tabs<K extends string>({ items, value, onChange, label, orientation = "horizontal", className }: TabsProps<K>) {
  const baseId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = Math.max(
    0,
    items.findIndex((item) => item.id === value),
  );
  const active = items[selected];

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = moveIndex(items.length, selected, event.key, { orientation, wrap: true, isDisabled: (i) => !!items[i]?.disabled });
    if (next === null) return;
    event.preventDefault();
    const item = items[next];
    if (!item) return;
    refs.current[next]?.focus();
    if (item.id !== value) onChange(item.id);
  };

  return (
    <div className={cx("il-tabs", `il-tabs--${orientation}`, className)}>
      <div role="tablist" aria-label={label} aria-orientation={orientation} className="il-tabs__list" onKeyDown={onKeyDown}>
        {items.map((item, index) => {
          const isSelected = index === selected;
          return (
            <button
              key={item.id}
              ref={(element) => {
                refs.current[index] = element;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${item.id}`}
              aria-selected={isSelected}
              aria-controls={item.content === undefined ? undefined : `${baseId}-panel-${item.id}`}
              tabIndex={isSelected ? 0 : -1}
              disabled={item.disabled}
              className={cx("il-tab", isSelected && "il-tab--selected")}
              onClick={() => item.id !== value && onChange(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge !== undefined && <span className="il-tab__badge">{item.badge}</span>}
            </button>
          );
        })}
      </div>
      {active?.content !== undefined && (
        <div
          role="tabpanel"
          id={`${baseId}-panel-${active.id}`}
          aria-labelledby={`${baseId}-tab-${active.id}`}
          tabIndex={0}
          className="il-tabs__panel"
        >
          {active.content}
        </div>
      )}
    </div>
  );
}
