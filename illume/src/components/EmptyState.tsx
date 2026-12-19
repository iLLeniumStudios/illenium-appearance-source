import type { ReactNode } from "react";
import { useUiText } from "../context";
import { cx } from "./cx";
import { IconInbox } from "./icons";

export interface EmptyStateProps {
  title?: string;
  description?: ReactNode;
  icon?: ReactNode;
  /** A call to action, usually a `Button`. */
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  const t = useUiText();
  return (
    <div className={cx("il-empty", className)}>
      <div className="il-empty__icon">{icon ?? <IconInbox size={28} />}</div>
      <p className="il-empty__title">{title ?? t("empty")}</p>
      {description && <p className="il-empty__description">{description}</p>}
      {action && <div className="il-empty__action">{action}</div>}
    </div>
  );
}
