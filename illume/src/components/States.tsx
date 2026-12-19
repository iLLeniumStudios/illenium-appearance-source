import type { CSSProperties, ReactNode } from "react";
import { useUiText } from "../context";
import { Button } from "./Button";
import { cx } from "./cx";
import { IconError, IconInfo, IconWarning } from "./icons";
import { Spinner } from "./Spinner";

export interface SkeletonProps {
  /** CSS width. Default 100%. */
  width?: number | string;
  /** Px. Default 12. */
  height?: number;
  className?: string;
}

/** A shimmering placeholder line or block, the shape of the content that is loading. */
export function Skeleton({ width = "100%", height = 12, className }: SkeletonProps) {
  return <span className={cx("il-skeleton", className)} style={{ width, height } satisfies CSSProperties} aria-hidden="true" />;
}

export interface LoadingStateProps {
  /** What is loading ("Fetching trunk"); default the kit's "Loading…". */
  label?: string;
  /** Placeholder rows. Default 3. */
  rows?: number;
  className?: string;
}

/** A loading region: skeleton rows the shape of a list, plus a labelled spinner. Never a lone centred spinner. */
export function LoadingState({ label, rows = 3, className }: LoadingStateProps) {
  const t = useUiText();
  return (
    <div className={cx("il-loading", className)} aria-busy="true">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="il-loading__row">
          <Skeleton width={28} height={28} />
          <div className="il-loading__lines">
            <Skeleton width={`${70 - index * 10}%`} />
            <Skeleton width={`${40 - index * 5}%`} height={9} />
          </div>
        </div>
      ))}
      <span className="il-loading__label">
        <Spinner size="sm" label={label ?? t("loading")} />
        {label ?? t("loading")}
      </span>
    </div>
  );
}

export interface BannerProps {
  tone?: "danger" | "warning" | "info";
  title: ReactNode;
  /** What happened and the way out. */
  message?: ReactNode;
  /** The recovery action, usually a `Button` (Retry). */
  action?: ReactNode;
  className?: string | undefined;
}

const BANNER_ICONS = { danger: <IconError size={18} />, warning: <IconWarning size={18} />, info: <IconInfo size={18} /> };

/** An inline message on a plate with a toned edge: errors with a retry, warnings, offline notices. */
export function Banner({ tone = "danger", title, message, action, className }: BannerProps) {
  return (
    <div className={cx("il-banner", `il-banner--${tone}`, className)} role={tone === "danger" ? "alert" : "status"}>
      <span className="il-banner__icon">{BANNER_ICONS[tone]}</span>
      <div className="il-banner__text">
        <p className="il-banner__title">{title}</p>
        {message && <p className="il-banner__message">{message}</p>}
      </div>
      {action}
    </div>
  );
}

export interface ErrorStateProps {
  title: ReactNode;
  message?: ReactNode;
  /** Retry handler; shows a Retry button. */
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

/** A region that failed to load: what happened and a retry. */
export function ErrorState({ title, message, onRetry, retryLabel, className }: ErrorStateProps) {
  const t = useUiText();
  return (
    <Banner
      tone="danger"
      title={title}
      message={message}
      className={className}
      action={
        onRetry && (
          <Button size="sm" onClick={onRetry}>
            {retryLabel ?? t("retry")}
          </Button>
        )
      }
    />
  );
}
