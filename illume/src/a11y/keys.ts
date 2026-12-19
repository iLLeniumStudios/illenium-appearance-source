/** Keyboard navigation over a linear collection (tabs, list boxes, select options). */

export interface MoveOptions {
  /** Which arrow keys move: up/down (vertical), left/right (horizontal). Default vertical. */
  orientation?: "vertical" | "horizontal";
  /** Wraps from the last item to the first and back. Default false. */
  wrap?: boolean;
  /** Items skipped by navigation. */
  isDisabled?: (index: number) => boolean;
  /** Items moved by PageUp/PageDown; 0 ignores those keys. Default 0. */
  pageSize?: number;
}

/**
 * The index a navigation key moves to from `current` (-1 = none) among `count` items, skipping disabled ones;
 * `null` when `key` is not a navigation key or nothing is enabled.
 */
export function moveIndex(count: number, current: number, key: string, options: MoveOptions = {}): number | null {
  const vertical = (options.orientation ?? "vertical") === "vertical";
  const enabled = (index: number): boolean => !options.isDisabled?.(index);
  const pageSize = options.pageSize ?? 0;

  const first = (): number | null => {
    for (let i = 0; i < count; i++) if (enabled(i)) return i;
    return null;
  };
  const last = (): number | null => {
    for (let i = count - 1; i >= 0; i--) if (enabled(i)) return i;
    return null;
  };
  /** Walks `delta` per step until an enabled item; clamps (or wraps) at the ends. */
  const walk = (from: number, delta: number): number | null => {
    if (count === 0) return null;
    if (from === -1) return delta > 0 ? first() : last();
    for (let step = 1; step <= count; step++) {
      let index = from + delta * step;
      if (options.wrap) index = ((index % count) + count) % count;
      else if (index < 0 || index >= count) return enabled(from) ? from : delta > 0 ? last() : first();
      if (enabled(index)) return index;
    }
    return null;
  };
  /** Moves `distance` items toward `delta`, stopping at the ends, then to the nearest enabled item. */
  const page = (delta: number): number | null => {
    const target = Math.min(count - 1, Math.max(0, (current === -1 ? 0 : current) + delta * pageSize));
    if (enabled(target)) return target;
    return walk(target, delta) ?? walk(target, -delta);
  };

  switch (key) {
    case vertical ? "ArrowDown" : "ArrowRight":
      return walk(current, 1);
    case vertical ? "ArrowUp" : "ArrowLeft":
      return walk(current, -1);
    case "Home":
      return first();
    case "End":
      return last();
    case "PageDown":
      return pageSize > 0 ? page(1) : null;
    case "PageUp":
      return pageSize > 0 ? page(-1) : null;
    default:
      return null;
  }
}
