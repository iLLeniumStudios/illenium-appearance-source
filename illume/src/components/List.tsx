import { type HTMLAttributes, type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { moveIndex } from "../a11y/keys";
import { cx } from "./cx";
import { scrollToReveal, visibleRange } from "./virtual";

export interface ListProps extends HTMLAttributes<HTMLUListElement> {
  /** Lines between items. Default true. */
  divided?: boolean;
}

/** A plain list of `ListItem`s (short lists; use `VirtualList` for hundreds of rows). */
export function List({ divided = true, className, children, ...props }: ListProps) {
  return (
    <ul {...props} className={cx("il-list", divided && "il-list--divided", className)}>
      {children}
    </ul>
  );
}

export interface ListItemProps {
  title: ReactNode;
  description?: ReactNode;
  /** Avatar or icon before the text. */
  leading?: ReactNode;
  /** Value, badge or actions after the text. */
  trailing?: ReactNode;
  selected?: boolean;
  disabled?: boolean;
  /** Makes the row a button. */
  onClick?: () => void;
  className?: string;
}

function ListItemBody({ title, description, leading, trailing }: Pick<ListItemProps, "title" | "description" | "leading" | "trailing">) {
  return (
    <>
      {leading && <span className="il-list-item__leading">{leading}</span>}
      <span className="il-list-item__text">
        <span className="il-list-item__title">{title}</span>
        {description && <span className="il-list-item__description">{description}</span>}
      </span>
      {trailing && <span className="il-list-item__trailing">{trailing}</span>}
    </>
  );
}

export function ListItem({ selected = false, disabled = false, onClick, className, ...body }: ListItemProps) {
  const classes = cx("il-list-item", selected && "il-list-item--selected", disabled && "il-list-item--disabled", className);
  if (!onClick) {
    return (
      <li className={classes}>
        <ListItemBody {...body} />
      </li>
    );
  }
  return (
    <li className="il-list__row">
      <button type="button" className={cx(classes, "il-list-item--action")} aria-pressed={selected} disabled={disabled} onClick={onClick}>
        <ListItemBody {...body} />
      </button>
    </li>
  );
}

export interface VirtualRowState {
  readonly index: number;
  /** Keyboard cursor. */
  readonly active: boolean;
  readonly selected: boolean;
}

export interface VirtualListProps<T> {
  items: readonly T[];
  /** Fixed row height in px. */
  rowHeight: number;
  /** Viewport height in px. Default 320. */
  height?: number;
  getKey: (item: T, index: number) => string | number;
  renderItem: (item: T, state: VirtualRowState) => ReactNode;
  /** Accessible name of the list box. */
  label: string;
  selectedKey?: string | number | null;
  /** Click, Enter or Space on a row. */
  onSelect?: (item: T, index: number) => void;
  isDisabled?: (item: T, index: number) => boolean;
  /** Shown instead of the list when `items` is empty. */
  empty?: ReactNode;
  overscan?: number;
  className?: string;
}

/**
 * A virtualized list box: only visible rows are in the DOM, so thousands of rows (statements, members, logs) stay
 * cheap. Focus stays on the list; arrows, PageUp/PageDown, Home/End move the cursor, Enter/Space select.
 */
export function VirtualList<T>({
  items,
  rowHeight,
  height = 320,
  getKey,
  renderItem,
  label,
  selectedKey = null,
  onSelect,
  isDisabled,
  empty,
  overscan = 4,
  className,
}: VirtualListProps<T>) {
  const baseId = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [active, setActive] = useState(-1);
  const count = items.length;
  const cursor = active < count ? active : count - 1;

  useEffect(() => {
    const element = viewport.current;
    if (!element || cursor < 0) return;
    const next = scrollToReveal(cursor, rowHeight, element.scrollTop, height);
    if (next !== element.scrollTop) element.scrollTop = next;
  }, [cursor, rowHeight, height]);

  if (count === 0 && empty !== undefined) return <>{empty}</>;

  const disabled = (index: number): boolean => {
    const item = items[index];
    return item === undefined || (isDisabled?.(item, index) ?? false);
  };
  const select = (index: number): void => {
    const item = items[index];
    if (item !== undefined && !disabled(index)) onSelect?.(item, index);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.key === "Enter" || event.key === " ") && cursor >= 0) {
      event.preventDefault();
      select(cursor);
      return;
    }
    const next = moveIndex(count, cursor, event.key, { isDisabled: disabled, pageSize: Math.max(1, Math.floor(height / rowHeight) - 1) });
    if (next === null) return;
    event.preventDefault();
    setActive(next);
  };

  const { start, end } = visibleRange(scrollTop, height, rowHeight, count, overscan);
  const rows: ReactNode[] = [];
  for (let index = start; index < end; index++) {
    const item = items[index] as T;
    const key = getKey(item, index);
    const state: VirtualRowState = { index, active: index === cursor, selected: key === selectedKey };
    rows.push(
      <div
        key={key}
        id={`${baseId}-${index}`}
        role="option"
        aria-selected={state.selected}
        aria-disabled={disabled(index) || undefined}
        aria-posinset={index + 1}
        aria-setsize={count}
        className={cx("il-vlist__row", state.active && "il-vlist__row--active", state.selected && "il-vlist__row--selected")}
        style={{ height: rowHeight, transform: `translateY(${index * rowHeight}px)` }}
        onPointerDown={(event) => event.preventDefault()}
        onClick={() => {
          setActive(index);
          select(index);
          viewport.current?.focus();
        }}
      >
        {renderItem(item, state)}
      </div>,
    );
  }

  return (
    <div
      ref={viewport}
      role="listbox"
      aria-label={label}
      aria-activedescendant={cursor >= 0 && cursor >= start && cursor < end ? `${baseId}-${cursor}` : undefined}
      tabIndex={0}
      className={cx("il-vlist", className)}
      style={{ height }}
      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      onKeyDown={onKeyDown}
      onFocus={() => active === -1 && count > 0 && setActive(moveIndex(count, -1, "Home", { isDisabled: disabled }) ?? -1)}
    >
      <div className="il-vlist__spacer" style={{ height: count * rowHeight }}>
        {rows}
      </div>
    </div>
  );
}
