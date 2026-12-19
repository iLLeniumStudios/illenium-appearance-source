import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { cx } from "./cx";
import { Spinner } from "./Spinner";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  /** Shows a spinner and blocks clicks (`aria-busy`). */
  loading?: boolean;
  icon?: ReactNode;
  iconEnd?: ReactNode;
  block?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  icon,
  iconEnd,
  block = false,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={cx("il-button", `il-button--${variant}`, `il-button--${size}`, block && "il-button--block", className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading ? <Spinner size="sm" /> : icon}
      {children !== undefined && <span className="il-button__label">{children}</span>}
      {iconEnd}
    </button>
  );
}

export interface IconButtonProps extends Omit<ButtonProps, "children" | "icon" | "iconEnd" | "block"> {
  /** Accessible name; icon-only buttons have no visible text. */
  label: string;
  icon: ReactNode;
}

export function IconButton({ label, icon, variant = "ghost", className, ...props }: IconButtonProps) {
  return <Button {...props} variant={variant} icon={icon} aria-label={label} title={label} className={cx("il-icon-button", className)} />;
}
