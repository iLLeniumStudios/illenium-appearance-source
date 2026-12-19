import { cx } from "./cx";
import { KeyHint } from "./KeyHint";

export interface KeyCapProps {
  children: string;
  /** The key to press right now: neon fill. */
  active?: boolean;
  className?: string;
}

/** One key cap (square, mono). */
export function KeyCap({ children, active = false, className }: KeyCapProps) {
  return <kbd className={cx("il-kbd", children.length > 1 && "il-kbd--wide", active && "il-kbd--active", className)}>{children}</kbd>;
}

export interface KeyBarItem {
  /** Keys pressed together. */
  readonly keys: readonly string[];
  readonly label: string;
}

export interface KeyBarProps {
  items: readonly KeyBarItem[];
  className?: string;
}

/** The keys of the current context on a plate (window footers, world prompts): `E Open · G Give · Esc Close`. */
export function KeyBar({ items, className }: KeyBarProps) {
  return (
    <div className={cx("il-keybar", className)}>
      {items.map((item) => (
        <KeyHint key={`${item.keys.join("+")}-${item.label}`} keys={item.keys} label={item.label} />
      ))}
    </div>
  );
}
