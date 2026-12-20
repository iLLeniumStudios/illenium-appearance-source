import { type CSSProperties, type KeyboardEvent, type ReactNode, type Ref, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { cx } from '@illume';

/** Grid geometry at 1080p (the document zooms with the screen); matches .ap-grid in app.css */
export const GRID_COLUMNS = 3;
export const GRID_ROW_HEIGHT = 132;
const OVERSCAN_ROWS = 2;

/** First and last rendered row for a scroll position (overscan rows each side) */
export function gridWindow(scrollTop: number, viewport: number, count: number, columns = GRID_COLUMNS, rowHeight = GRID_ROW_HEIGHT) {
  const rows = Math.ceil(count / columns);
  const first = Math.max(0, Math.floor(scrollTop / rowHeight) - OVERSCAN_ROWS);
  const last = Math.min(rows - 1, Math.floor((scrollTop + viewport) / rowHeight) + OVERSCAN_ROWS);
  return { first, last, rows };
}

/** The index an arrow / page key moves the cursor to in a grid of `count` items, or null for other keys */
export function gridMove(key: string, index: number, count: number, columns: number, pageRows: number): number | null {
  if (count === 0) return null;
  if (index < 0) return ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'PageDown'].includes(key) ? 0 : key === 'End' || key === 'PageUp' ? count - 1 : null;
  const clamp = (value: number) => Math.min(count - 1, Math.max(0, value));
  switch (key) {
    case 'ArrowLeft':
      return clamp(index - 1);
    case 'ArrowRight':
      return clamp(index + 1);
    case 'ArrowUp':
      return index - columns >= 0 ? index - columns : index;
    case 'ArrowDown':
      return index + columns < count ? index + columns : Math.floor(index / columns) < Math.floor((count - 1) / columns) ? count - 1 : index;
    case 'PageUp':
      return clamp(index - columns * pageRows);
    case 'PageDown':
      return clamp(index + columns * pageRows);
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

export interface ItemGridHandle {
  focus(): void;
}

export interface ItemGridProps {
  /** Values (drawables, styles) in display order */
  items: readonly number[];
  /** Selected value; selection follows the keyboard cursor */
  value: number | undefined;
  onSelect: (value: number) => void;
  label: string;
  renderTile: (value: number, selected: boolean) => ReactNode;
  /** Accessible name of a tile */
  describe: (value: number) => string;
  /** Values on screen changed (lazy image loading) */
  onVisible?: (values: readonly number[]) => void;
  empty?: ReactNode;
  className?: string;
  /** Tiles per row (numbers mode: dense chips) */
  columns?: number;
  /** Row pitch in px at 1080p, gap included */
  rowHeight?: number;
  ref?: Ref<ItemGridHandle>;
}

/**
 * A windowed grid list box of tiles (slots can have hundreds of drawables): only rows near the viewport are in the DOM.
 * Arrows move in two dimensions, PageUp / PageDown by a screen, Home / End; selection follows the cursor, so the ped
 * shows each piece as the player moves through them.
 */
export function ItemGrid({
  items,
  value,
  onSelect,
  label,
  renderTile,
  describe,
  onVisible,
  empty,
  className,
  columns = GRID_COLUMNS,
  rowHeight = GRID_ROW_HEIGHT,
  ref,
}: ItemGridProps) {
  const id = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(480);
  const cursor = value === undefined ? -1 : items.indexOf(value);
  const { first, last, rows } = gridWindow(scrollTop, height, items.length, columns, rowHeight);

  useImperativeHandle(ref, () => ({ focus: () => viewport.current?.focus() }), []);

  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setHeight(element.clientHeight));
    observer.observe(element);
    setHeight(element.clientHeight);
    return () => observer.disconnect();
  }, []);

  // Keep the selected row in view (keyboard, search, a value set elsewhere)
  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element || cursor < 0) return;
    const top = Math.floor(cursor / columns) * rowHeight;
    const bottom = top + rowHeight;
    if (top < element.scrollTop) element.scrollTop = top;
    else if (bottom > element.scrollTop + element.clientHeight) element.scrollTop = bottom - element.clientHeight;
  }, [cursor, columns, rowHeight]);

  const visible = items.slice(first * columns, (last + 1) * columns);
  // visible changes identity every render; its key says when the range moved
  const visibleKey = visible.length > 0 ? `${visible[0]}:${visible[visible.length - 1]}:${visible.length}` : '';
  const visibleRef = useRef({ visible, onVisible });
  useLayoutEffect(() => {
    visibleRef.current = { visible, onVisible };
  });
  useEffect(() => {
    if (visibleKey) visibleRef.current.onVisible?.(visibleRef.current.visible);
  }, [visibleKey]);

  if (items.length === 0 && empty !== undefined) return <>{empty}</>;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const pageRows = Math.max(1, Math.floor(height / rowHeight) - 1);
    const next = gridMove(event.key, cursor, items.length, columns, pageRows);
    if (next === null) return;
    event.preventDefault();
    if (next !== cursor) onSelect(items[next]);
  };

  return (
    <div
      ref={viewport}
      className={cx('ap-grid', className)}
      role="listbox"
      aria-label={label}
      aria-activedescendant={cursor >= 0 ? `${id}-${items[cursor]}` : undefined}
      tabIndex={0}
      onKeyDown={onKeyDown}
      style={{ '--ap-grid-columns': columns, '--ap-grid-row': `${rowHeight}px` } as CSSProperties}
      onScroll={event => setScrollTop(event.currentTarget.scrollTop)}
    >
      <div className="ap-grid__space" style={{ height: rows * rowHeight }}>
        {visible.map((item, offset) => {
          const index = first * columns + offset;
          const selected = index === cursor;
          return (
            <div
              key={item}
              id={`${id}-${item}`}
              role="option"
              aria-selected={selected}
              aria-label={describe(item)}
              className={cx('ap-tile', selected && 'il-cut is-active')}
              style={{
                transform: `translate(calc(${index % columns} * (100% + var(--ap-grid-gap))), ${Math.floor(index / columns) * rowHeight}px)`,
              }}
              onClick={() => {
                viewport.current?.focus();
                if (!selected) onSelect(item);
              }}
            >
              {renderTile(item, selected)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
