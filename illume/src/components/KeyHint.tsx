import { cx } from "./cx";

export interface KeyHintProps {
  /** Keys pressed together, e.g. `["Shift", "E"]`. */
  keys: readonly string[];
  /** What the key does. */
  label?: string;
  className?: string;
}

/** Keycaps plus an action label, for interaction prompts and window footers. */
export function KeyHint({ keys, label, className }: KeyHintProps) {
  return (
    <span className={cx("il-keyhint", className)}>
      <span className="il-keyhint__keys">
        {keys.map((key, index) => (
          <kbd key={`${key}-${index}`} className={cx("il-kbd", key.length > 1 && "il-kbd--wide")}>
            {key}
          </kbd>
        ))}
      </span>
      {label && <span className="il-keyhint__label">{label}</span>}
    </span>
  );
}
