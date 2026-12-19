import { type ReactNode, useId, useState } from "react";
import { cx } from "./cx";

export interface TooltipProps {
  /** The tip; keep it to a line or two. */
  content: ReactNode;
  /** The anchor; it must be focusable or contain a focusable element, so keyboard users get the tip too. */
  children: ReactNode;
  placement?: "top" | "bottom";
  className?: string;
}

/** A short description shown on hover and on keyboard focus of its anchor. */
export function Tooltip({ content, children, placement = "top", className }: TooltipProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <span
      className={cx("il-tooltip-anchor", className)}
      aria-describedby={open ? id : undefined}
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && (
        <span id={id} role="tooltip" className={cx("il-tooltip", placement === "bottom" && "il-tooltip--bottom")}>
          {content}
        </span>
      )}
    </span>
  );
}
