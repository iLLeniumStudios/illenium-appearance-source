import { useUiText } from "../context";
import { cx } from "./cx";

export interface SpinnerProps {
  size?: "sm" | "md" | "lg";
  /** Accessible label; default the kit's "Loading…". */
  label?: string;
  className?: string;
}

export function Spinner({ size = "md", label, className }: SpinnerProps) {
  const t = useUiText();
  return (
    <span className={cx("il-spinner", `il-spinner--${size}`, className)} role="status">
      <span className="il-sr-only">{label ?? t("loading")}</span>
    </span>
  );
}
