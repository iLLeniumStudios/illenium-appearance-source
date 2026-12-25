import { type CSSProperties, type HTMLAttributes, type ReactNode, useId, useRef } from "react";
import { useUiText } from "../context";
import { useFocusTrap } from "../nui/hooks";
import { IconButton } from "./Button";
import { cx } from "./cx";
import { IconClose } from "./icons";

export interface WindowProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  /** Header controls next to the close button. */
  actions?: ReactNode;
  footer?: ReactNode;
  /** Shows the close button; pair it with `useVisibility().close`. */
  onClose?: () => void;
  /** Width in px (or any CSS length). Default 560. */
  width?: number | string;
  /** Max body height before it scrolls. Default 70% of the screen height, less with a smaller interface (`--il-win-vh`). */
  maxHeight?: number | string;
  /** Where the window sits on screen. Default center. */
  placement?: "center" | "left" | "right";
  /**
   * Renders the full-screen placement layer around the window (default true). Off, the window is a plain block for
   * a page that lays several windows out itself (inventory: body | pockets | ground); `placement` is then ignored.
   */
  layer?: boolean;
  /** Keeps keyboard focus inside the window (NUI with focus). Default: `layer`. */
  trapFocus?: boolean;
  /**
   * The key that opens the window, shown on the chamfered key tab above it (`F10`). Every keyboard-opened window
   * should show it; the tab is the signature of an illenium window.
   */
  hotkey?: string;
  /** Text after the key on the tab. Default the title when it is a string. */
  hotkeyLabel?: ReactNode;
}

/** A top-level NUI window: header, scrolling body, optional footer. */
export function Window({
  title,
  subtitle,
  icon,
  actions,
  footer,
  onClose,
  width = 560,
  maxHeight = "calc(70 * var(--il-win-vh))",
  placement = "center",
  layer = true,
  trapFocus = layer,
  hotkey,
  hotkeyLabel,
  className,
  style,
  children,
  ...props
}: WindowProps) {
  const t = useUiText();
  const titleId = useId();
  const ref = useRef<HTMLElement>(null);
  // Base trap: dialogs opened from (or rendered inside) the window take focus over it.
  useFocusTrap(ref, trapFocus, { base: true });
  const sizing: CSSProperties = { width, ...style };
  const section = (
      <section
        {...props}
        ref={ref}
        role="dialog"
        aria-labelledby={titleId}
        className={cx("il-window", hotkey !== undefined && "il-window--keyed", className)}
        style={sizing}
      >
        {hotkey !== undefined && (
          <div className="il-window__key" aria-hidden="true">
            <kbd className="il-kbd">{hotkey}</kbd>
            {hotkeyLabel ?? (typeof title === "string" ? title : null)}
          </div>
        )}
        <header className="il-window__header">
          {icon && <span className="il-window__icon">{icon}</span>}
          <div className="il-window__titles">
            <h1 id={titleId} className="il-window__title">
              {title}
            </h1>
            {subtitle && <p className="il-window__subtitle">{subtitle}</p>}
          </div>
          {actions && <div className="il-window__actions">{actions}</div>}
          {onClose && <IconButton label={t("close")} icon={<IconClose />} size="sm" onClick={onClose} data-skip-initial-focus />}
        </header>
        <div className="il-window__body" style={{ maxHeight }}>
          {children}
        </div>
        {footer && <footer className="il-window__footer">{footer}</footer>}
      </section>
  );
  return layer ? <div className={cx("il-window-layer", `il-window-layer--${placement}`)}>{section}</div> : section;
}

export interface PanelProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title?: ReactNode;
  actions?: ReactNode;
  /** Flat panels have no background (sections inside a window). */
  variant?: "raised" | "flat";
}

/** A surface for grouping content inside a window or on its own (HUD blocks). */
export function Panel({ title, actions, variant = "raised", className, children, ...props }: PanelProps) {
  const titleId = useId();
  return (
    <section {...props} aria-labelledby={title ? titleId : undefined} className={cx("il-panel", `il-panel--${variant}`, className)}>
      {(title || actions) && (
        <header className="il-panel__header">
          {title && (
            <h2 id={titleId} className="il-panel__title">
              {title}
            </h2>
          )}
          {actions && <div className="il-panel__actions">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
