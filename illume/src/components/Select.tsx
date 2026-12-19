import { type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { moveIndex } from "../a11y/keys";
import { useUiText } from "../context";
import { documentZoom } from "../screen";
import { cx } from "./cx";
import { type FieldBaseProps, FieldShell, useFieldIds } from "./Field";
import { IconCheck, IconChevronDown } from "./icons";

export interface SelectOption<V extends string | number = string> {
  readonly value: V;
  /** Also used for typeahead. */
  readonly label: string;
  readonly description?: string;
  readonly icon?: ReactNode;
  readonly disabled?: boolean;
}

export interface SelectFieldProps<V extends string | number> extends FieldBaseProps {
  options: readonly SelectOption<V>[];
  value: V | null;
  onChange: (value: V) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  id?: string;
}

const TYPEAHEAD_RESET_MS = 600;
const POPUP_MAX_HEIGHT = 280;

/**
 * Select-only combobox with a custom list box (CEF's native `<select>` popup ignores the theme). Keyboard:
 * arrows/Home/End move, Enter/Space/Tab pick, Escape closes, typing jumps to a label.
 */
export function SelectField<V extends string | number>({
  options,
  value,
  onChange,
  placeholder,
  required,
  disabled = false,
  id,
  error,
  hint,
  ...shell
}: SelectFieldProps<V>) {
  const t = useUiText();
  const ids = useFieldIds(id, (error ?? hint) !== undefined);
  const listId = `${ids.controlId}-list`;
  const trigger = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [popupStyle, setPopupStyle] = useState<CSSProperties>({});
  const typeahead = useRef({ text: "", at: 0 });
  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = options[selectedIndex];
  const isDisabled = (index: number): boolean => !!options[index]?.disabled;

  // Fixed position from the trigger's box: the list escapes scrolling window bodies instead of being clipped.
  useLayoutEffect(() => {
    if (!open || !trigger.current) return;
    // Boxes and innerHeight are screen pixels; styles are CSS pixels of the zoomed document (see applyScreenScale).
    const zoom = documentZoom();
    const rect = trigger.current.getBoundingClientRect();
    const box = { left: rect.left / zoom, top: rect.top / zoom, bottom: rect.bottom / zoom, width: rect.width / zoom };
    const viewport = window.innerHeight / zoom;
    const below = viewport - box.bottom;
    const up = below < Math.min(POPUP_MAX_HEIGHT, options.length * 40) && box.top > below;
    setPopupStyle({
      left: box.left,
      width: box.width,
      ...(up ? { bottom: viewport - box.top + 4 } : { top: box.bottom + 4 }),
    });
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      const inside = event.target instanceof Node && trigger.current?.parentElement?.contains(event.target);
      // The list scrolls itself (wheel, scrollbar, keyboard via scrollIntoView): only outside scrolling moves it away.
      if (inside && (event.type === "pointerdown" || event.type === "scroll")) return;
      setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  const openList = (): void => {
    if (disabled) return;
    setActive(selectedIndex >= 0 ? selectedIndex : (moveIndex(options.length, -1, "Home", { isDisabled }) ?? -1));
    setOpen(true);
  };
  const pick = (index: number): void => {
    const option = options[index];
    if (!option || option.disabled) return;
    setOpen(false);
    if (option.value !== value) onChange(option.value);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
        event.preventDefault();
        openList();
      }
      return;
    }
    if (event.key === "Escape") {
      // Handled here: the escape stack ignores prevented events, so the window stays open.
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key === "Enter" || event.key === " " || event.key === "Tab") {
      if (event.key !== "Tab") event.preventDefault();
      if (event.key === " " && typeahead.current.text !== "" && Date.now() - typeahead.current.at < TYPEAHEAD_RESET_MS) {
        typeaheadTo(" ");
        return;
      }
      pick(active);
      return;
    }
    const next = moveIndex(options.length, active, event.key, { isDisabled, pageSize: 5 });
    if (next !== null) {
      event.preventDefault();
      setActive(next);
      return;
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) typeaheadTo(event.key);
  };

  const typeaheadTo = (char: string): void => {
    const now = Date.now();
    const state = typeahead.current;
    state.text = now - state.at > TYPEAHEAD_RESET_MS ? char : state.text + char;
    state.at = now;
    const needle = state.text.toLowerCase();
    const start = Math.max(0, active);
    for (let offset = 0; offset < options.length; offset++) {
      const index = (start + offset + (state.text.length === 1 ? 1 : 0)) % options.length;
      const option = options[index];
      if (option && !option.disabled && option.label.toLowerCase().startsWith(needle)) {
        setActive(index);
        return;
      }
    }
  };

  useEffect(() => {
    if (open && active >= 0) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, listId]);

  return (
    <FieldShell {...shell} hint={hint} error={error} ids={ids} required={required}>
      <div className="il-select">
        <div
          ref={trigger}
          id={ids.controlId}
          role="combobox"
          tabIndex={disabled ? -1 : 0}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-labelledby={ids.labelId}
          aria-describedby={ids.describedBy}
          aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
          aria-invalid={error ? true : undefined}
          aria-required={required}
          aria-disabled={disabled || undefined}
          className={cx("il-input", "il-select__trigger", disabled && "il-input--disabled", open && "il-select__trigger--open")}
          onClick={() => (open ? setOpen(false) : openList())}
          onKeyDown={onKeyDown}
          onBlur={() => setOpen(false)}
        >
          {selected?.icon}
          <span className={cx("il-select__value", !selected && "il-select__placeholder")}>{selected?.label ?? placeholder ?? t("select_placeholder")}</span>
          <IconChevronDown className="il-select__chevron" />
        </div>
        {open && (
          <ul
            id={listId}
            role="listbox"
            aria-labelledby={ids.labelId}
            className="il-select__popup"
            style={popupStyle}
            // Dragging the list's scrollbar must not blur the combobox (which closes the list).
            onPointerDown={(event) => event.preventDefault()}
          >
            {options.length === 0 && <li className="il-select__empty">{t("no_options")}</li>}
            {options.map((option, index) => (
              <li
                key={option.value}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === selectedIndex}
                aria-disabled={option.disabled || undefined}
                className={cx(
                  "il-select__option",
                  index === active && "il-select__option--active",
                  index === selectedIndex && "il-select__option--selected",
                  option.disabled && "il-select__option--disabled",
                )}
                // Keep focus on the combobox: a blur would close the list before the click lands.
                onPointerDown={(event) => event.preventDefault()}
                onPointerEnter={() => !option.disabled && setActive(index)}
                onClick={() => pick(index)}
              >
                {option.icon}
                <span className="il-select__option-text">
                  <span>{option.label}</span>
                  {option.description && <span className="il-select__option-description">{option.description}</span>}
                </span>
                {index === selectedIndex && <IconCheck className="il-select__check" />}
              </li>
            ))}
          </ul>
        )}
      </div>
    </FieldShell>
  );
}
