import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

const GAP = 10;
/** Room for the scrollbar */
const SIDE = 16;

interface WallProps {
  list: readonly number[];
  width: number;
  height: number;
  columns: number;
  /** Height of a tile for a width of 1 */
  ratio: number;
  /** Position of the chosen tile; -1: none */
  focus: number;
  label: string;
  tile: (value: number, index: number, style: CSSProperties) => ReactNode;
  /** The rows on the screen changed: load their pictures and names */
  onRange: (first: number, last: number) => void;
}

/** A wall of tiles for hundreds of pieces: only the rows on the screen exist, and the chosen tile is always in view */
export function Wall({ list, width, height, columns, ratio, focus, label, tile, onRange }: WallProps) {
  const size = (width - SIDE - GAP * (columns - 1)) / columns;
  const row = size * ratio + GAP;
  const box = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);

  const show = () => {
    const element = box.current;
    if (!element || focus < 0) return;
    const at = Math.floor(focus / columns);
    const whole = Math.max(1, Math.floor((height + GAP) / row));
    const y = at * row;
    // Whole rows from the top edge down, so nothing is cut there
    if (y < element.scrollTop) element.scrollTop = y;
    else if (y + row - GAP > element.scrollTop + height) element.scrollTop = (at - whole + 1) * row;
  };
  const latest = useRef(show);
  useLayoutEffect(() => {
    latest.current = show;
  });
  // Another list starts at its chosen tile
  useLayoutEffect(() => {
    if (box.current) box.current.scrollTop = 0;
    latest.current();
  }, [list, columns]);
  useEffect(() => latest.current(), [focus]);

  const first = Math.max(0, Math.floor(top / row) - 1) * columns;
  const end = Math.min(list.length, (Math.ceil((top + height) / row) + 1) * columns);
  const firstValue = list[first];
  const lastValue = list[end - 1];
  const rangeRef = useRef(onRange);
  useLayoutEffect(() => {
    rangeRef.current = onRange;
  });
  useEffect(() => {
    if (firstValue !== undefined && lastValue !== undefined) rangeRef.current(firstValue, lastValue);
  }, [firstValue, lastValue]);

  const shown: ReactNode[] = [];
  for (let i = first; i < end; i++) {
    shown.push(
      tile(list[i], i, {
        left: (i % columns) * (size + GAP),
        top: Math.floor(i / columns) * row,
        width: size,
        height: size * ratio,
      }),
    );
  }
  return (
    <div
      className="rm-wall rm-scroll"
      ref={box}
      style={{ width, height }}
      role="listbox"
      aria-label={label}
      onScroll={event => setTop(event.currentTarget.scrollTop)}
    >
      <div style={{ position: 'relative', height: Math.ceil(list.length / columns) * row }}>{shown}</div>
    </div>
  );
}
