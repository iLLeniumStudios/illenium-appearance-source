import { type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { moveIndex } from "../a11y/keys";
import { useUi } from "../context";
import { useEscape } from "../nui/hooks";
import { documentZoom } from "../screen";
import { cx } from "./cx";

export interface MenuItem {
  readonly id: string;
  readonly label: ReactNode;
  readonly description?: ReactNode;
  readonly icon?: ReactNode;
  /** A single key that picks the item while the menu has focus; shown as a key cap. */
  readonly hotkey?: string;
  /** Text at the right (a value, a submenu chevron). */
  readonly trail?: ReactNode;
  readonly disabled?: boolean;
  /** Destructive: red text. */
  readonly danger?: boolean;
  readonly onSelect: () => void;
}

/** A menu row, or `"separator"`. */
export type MenuEntry = MenuItem | "separator";

export interface MenuProps {
  items: readonly MenuEntry[];
  /** Accessible name. */
  label: string;
  /** Heading above the items. */
  title?: ReactNode;
  /** Called after an item is picked (close the menu here). */
  onPicked?: (item: MenuItem) => void;
  /** Focuses the first enabled item on mount. Default false. */
  autoFocus?: boolean;
  className?: string | undefined;
  style?: CSSProperties;
}

/** A keyboard menu (ox_lib context/menu replacement): arrows, Home/End, Enter, and each item's hotkey. */
export function Menu({ items, label, title, onPicked, autoFocus = false, className, style }: MenuProps) {
  const rows = items.filter((entry): entry is MenuItem => entry !== "separator");
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const [active, setActive] = useState(-1);
  const isDisabled = (index: number): boolean => !!rows[index]?.disabled;

  useEffect(() => {
    if (!autoFocus) return;
    const first = moveIndex(rows.length, -1, "Home", { isDisabled });
    if (first !== null) refs.current[first]?.focus();
    // Mount only: re-focusing on every items change would steal focus while the player navigates.
  }, []);

  const pick = (item: MenuItem): void => {
    if (item.disabled) return;
    item.onSelect();
    onPicked?.(item);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = refs.current.findIndex((element) => element === document.activeElement);
    const next = moveIndex(rows.length, current, event.key, { wrap: true, isDisabled });
    if (next !== null) {
      event.preventDefault();
      refs.current[next]?.focus();
      return;
    }
    if (event.key.length !== 1 || event.ctrlKey || event.altKey || event.metaKey) return;
    const item = rows.find((row) => row.hotkey?.toLowerCase() === event.key.toLowerCase());
    if (item && !item.disabled) {
      event.preventDefault();
      pick(item);
    }
  };

  let index = -1;
  return (
    <div role="menu" aria-label={label} className={cx("il-menu", className)} style={style} onKeyDown={onKeyDown}>
      {title && <div className="il-menu__title il-label">{title}</div>}
      {items.map((entry, position) => {
        if (entry === "separator") return <div key={`separator-${position}`} role="separator" className="il-menu__separator" />;
        const own = ++index;
        return (
          <button
            key={entry.id}
            ref={(element) => {
              refs.current[own] = element;
            }}
            type="button"
            role="menuitem"
            tabIndex={own === Math.max(0, active) ? 0 : -1}
            aria-disabled={entry.disabled || undefined}
            className={cx("il-menu__item", own === active && "il-menu__item--active", entry.disabled && "il-menu__item--disabled", entry.danger && "il-menu__item--danger")}
            onFocus={() => setActive(own)}
            onPointerEnter={() => !entry.disabled && refs.current[own]?.focus()}
            onClick={() => pick(entry)}
          >
            {entry.icon}
            <span className="il-menu__label">
              <span>{entry.label}</span>
              {entry.description && <span className="il-menu__description">{entry.description}</span>}
            </span>
            {entry.trail && <span className="il-menu__trail">{entry.trail}</span>}
            {entry.hotkey && <kbd className="il-kbd">{entry.hotkey}</kbd>}
          </button>
        );
      })}
    </div>
  );
}

export interface ContextMenuProps extends Omit<MenuProps, "autoFocus" | "style" | "onPicked"> {
  open: boolean;
  /** Screen position (e.g. the pointer event's clientX/clientY). */
  x: number;
  y: number;
  onClose: () => void;
}

/** A menu at a point (right click on a slot or row): focus moves in, Escape or a click outside closes it. */
export function ContextMenu({ open, x, y, onClose, className, ...menu }: ContextMenuProps) {
  const { portal } = useUi();
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<CSSProperties>({ left: 0, top: 0, visibility: "hidden" });
  useEscape(onClose, open);

  // Client coordinates are screen pixels; flip into the viewport using the menu's measured size.
  useLayoutEffect(() => {
    if (!open || !ref.current) return;
    const zoom = documentZoom();
    const rect = ref.current.getBoundingClientRect();
    const width = rect.width / zoom;
    const height = rect.height / zoom;
    const left = Math.min(x / zoom, window.innerWidth / zoom - width - 8);
    const top = Math.min(y / zoom, window.innerHeight / zoom - height - 8);
    setPosition({ left: Math.max(8, left), top: Math.max(8, top) });
  }, [open, x, y]);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!(event.target instanceof Node && ref.current?.contains(event.target))) onClose();
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div ref={ref} className="il-menu--context" style={position}>
      <Menu {...menu} className={className} autoFocus onPicked={onClose} />
    </div>,
    portal ?? document.body,
  );
}
