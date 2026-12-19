import type { HTMLAttributes, ReactNode, Ref } from "react";
import { cx } from "./cx";

export interface SlotProps extends Omit<HTMLAttributes<HTMLElement>, "children" | "onClick"> {
  /** Item art: an `<img>` or an icon. Omit for an empty slot. */
  art?: ReactNode;
  /** Item name under the art; also the accessible name. */
  name?: string;
  /** Stack count, shown top-left (`x3`). */
  count?: number;
  /** Hotbar key, shown top-right. */
  hotkey?: string;
  /** Top-right text when there is no hotkey (weight, price). */
  meta?: ReactNode;
  /** Durability 0..1; below 0.2 it turns red. */
  durability?: number;
  selected?: boolean;
  /** Locked: dashed, art dimmed; give the reason next to it or in a Tooltip. */
  locked?: boolean;
  /** Refuses a drop (full, too heavy). */
  rejected?: boolean;
  /** A drop target under the dragged item. */
  over?: boolean;
  /** Faded (no match for the current search). */
  dimmed?: boolean;
  /** Makes the slot a button. */
  onClick?: () => void;
  ref?: Ref<HTMLElement>;
}

/**
 * An inventory / radial / need tile on a plate; selected = cut corner + lit edge. Other HTML attributes (drag and
 * pointer handlers, `tabIndex`, `data-*`) go on the root element.
 */
export function Slot({ art, name, count, hotkey, meta, durability, selected = false, locked = false, rejected = false, over = false, dimmed = false, onClick, className, ref, ...rest }: SlotProps) {
  const classes = cx(
    "il-slot",
    art === undefined && "il-slot--empty",
    selected && "il-slot--selected",
    locked && "il-slot--locked",
    rejected && "il-slot--reject",
    over && "il-slot--over",
    dimmed && "il-slot--dimmed",
    className,
  );
  const corner = hotkey ?? meta;
  const body = (
    <>
      {count !== undefined && count > 1 && <span className="il-slot__count">x{count}</span>}
      {corner !== undefined && <span className="il-slot__key">{corner}</span>}
      {art !== undefined && <span className="il-slot__art">{art}</span>}
      {name && <span className="il-slot__name">{name}</span>}
      {durability !== undefined && (
        <span className={cx("il-slot__dura", durability < 0.2 && "il-slot__dura--low")} aria-hidden="true">
          <i style={{ width: `${Math.round(Math.min(1, Math.max(0, durability)) * 100)}%` }} />
        </span>
      )}
    </>
  );
  if (!onClick) {
    return (
      <div role="img" aria-label={name} {...rest} ref={ref as Ref<HTMLDivElement>} className={classes}>
        {body}
      </div>
    );
  }
  return (
    <button type="button" aria-label={name} aria-pressed={selected} disabled={locked} {...rest} ref={ref as Ref<HTMLButtonElement>} className={classes} onClick={onClick}>
      {body}
    </button>
  );
}
