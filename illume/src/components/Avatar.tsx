import { useEffect, useState } from "react";
import { cx } from "./cx";
import { IconUser } from "./icons";

export interface AvatarProps {
  /** Person shown; gives the initials. */
  name?: string;
  /**
   * Image URL. A ped mugshot from the game client works as `https://nui-img/<txd>/<txd>` (the texture dictionary
   * returned by `GetPedheadshotTxdString` after `RegisterPedheadshot`).
   */
  src?: string | null;
  /** Diameter in px. Default 40. */
  size?: number;
  shape?: "circle" | "rounded";
  className?: string;
}

/** First letters of the first and last word: "John Michael Doe" → "JD". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

/** Mugshot or a monochrome initials placeholder; falls back to the placeholder when the image fails to load. */
export function Avatar({ name, src, size = 40, shape = "rounded", className }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const showImage = !!src && !failed;
  const letters = name ? initials(name) : "";
  return (
    <span
      className={cx("il-avatar", `il-avatar--${shape}`, className)}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      role="img"
      aria-label={name}
    >
      {showImage ? (
        <img src={src} alt="" className="il-avatar__image" onError={() => setFailed(true)} draggable={false} />
      ) : letters ? (
        <span aria-hidden="true">{letters}</span>
      ) : (
        <IconUser size={size * 0.55} />
      )}
    </span>
  );
}
