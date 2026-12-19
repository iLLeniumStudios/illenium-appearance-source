import type { ReactNode } from "react";
import { cx } from "./cx";

export type BadgeTone = "neutral" | "accent" | "success" | "warning" | "danger" | "info";

export interface BadgeProps {
  children: ReactNode;
  /** Colour of the square dot; the word stays neutral (meaning never rides on colour alone). Default neutral. */
  tone?: BadgeTone;
  /** A light plate with dark text, for a role or count the player must notice. Has no dot. */
  solid?: boolean;
  className?: string;
}

/** A status or label: a square tone dot plus a neutral word. */
export function Badge({ children, tone = "neutral", solid = false, className }: BadgeProps) {
  return (
    <span className={cx("il-badge", solid ? "il-badge--solid" : `il-badge--${tone}`, className)}>
      {!solid && tone !== "neutral" && <span className="il-badge__dot" aria-hidden="true" />}
      {children}
    </span>
  );
}
