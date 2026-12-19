import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

export interface PlateProps extends HTMLAttributes<HTMLDivElement> {
  /** Inner padding (8 / 12). Default true. */
  padded?: boolean;
  /**
   * No window face under it (HUD, world-anchored text): the plate composites over its own face so text keeps the
   * measured contrast over bright scenes. Default false (inside a window the face is already there).
   */
  solo?: boolean;
}

/**
 * The darker layer behind a text block on a translucent window face. Lists, tables, menus, toasts, banners and empty
 * states carry their own plate; use this for any other text block (details, descriptions, stats).
 */
export function Plate({ padded = true, solo = false, className, children, ...props }: PlateProps) {
  return (
    <div {...props} className={cx("il-plate", padded && "il-plate--pad", solo && "il-plate--solo", className)}>
      {children}
    </div>
  );
}

export type Tone = "accent" | "success" | "warning" | "danger" | "info";

export interface ToneTextProps {
  tone: Tone;
  children: ReactNode;
  className?: string;
}

/**
 * Accent or status coloured text. It takes its colour only inside a plate-backed container (Plate, List, Table, Menu,
 * Toast, Banner, Slot…): on bare glass it renders in the neutral text colour, because accent and status text fail
 * contrast there over bright scenes.
 */
export function ToneText({ tone, children, className }: ToneTextProps) {
  return <span className={cx("il-tone", `il-tone--${tone}`, className)}>{children}</span>;
}
