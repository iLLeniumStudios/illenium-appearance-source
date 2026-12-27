import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx, formatMoney, IconLock, KeyCap } from '@illume';
import type { ImageRef, ThumbnailStore } from '../editor/thumbnails';
import { reducedMotion } from './hooks';

/** The number of a piece on a paper tag; the small number is its colour */
export const Ticket = ({ value, colour, className }: { value: ReactNode; colour?: number; className?: string }) => (
  <span className={cx('rm-ticket', className)}>
    {value}
    {colour !== undefined && <small>{colour}</small>}
  </span>
);

interface FaceProps {
  store: ThumbnailStore;
  /** undefined: the part has no pictures at all */
  image: ImageRef | undefined;
  value: number;
  texture?: number;
  /** false: numbers only (the server has no pictures or the player turned them off) */
  pictures: boolean;
}

/** A piece wherever it shows: its picture, or its number on a paper tag */
export function Face({ store, image, value, texture = 0, pictures }: FaceProps) {
  const url = pictures && image ? store.url(image, value, texture) : undefined;
  if (url) return <Picture key={url} url={url} onFail={() => store.markFailed(url)} />;
  return <Ticket value={value} colour={texture > 0 ? texture + 1 : undefined} />;
}

/** Fades in over its own place; nothing around it moves */
function Picture({ url, onFail }: { url: string; onFail: () => void }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <img
      className={cx('rm-garment', loaded && 'is-in')}
      src={url}
      alt=""
      draggable={false}
      decoding="async"
      onLoad={() => setLoaded(true)}
      onError={onFail}
    />
  );
}

/** The one main action of a view, with its key */
export function Act({
  hotkey,
  children,
  busy = false,
  disabled = false,
  onClick,
}: {
  hotkey?: string;
  children: ReactNode;
  busy?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={cx('rm-act', busy && 'is-busy')}
      disabled={disabled}
      aria-busy={busy}
      onClick={onClick}
    >
      <span className="rm-act__label">{children}</span>
      {hotkey && <KeyCap>{hotkey}</KeyCap>}
      <i className="rm-act__run" aria-hidden="true" />
    </button>
  );
}

/** A small action next to the main one */
export function Quiet({
  hotkey,
  children,
  pressed,
  danger,
  disabled,
  label,
  onClick,
}: {
  hotkey?: string;
  children: ReactNode;
  pressed?: boolean;
  danger?: boolean;
  disabled?: boolean;
  /** Accessible name and tooltip when `children` is only a picture */
  label?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={cx('rm-quiet', danger && 'rm-quiet--danger')}
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
      {hotkey && <KeyCap>{hotkey}</KeyCap>}
    </button>
  );
}

const COUNT_MS = 420;

/** An amount that counts to its new value, so the change is seen */
export function Count({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const first = from.current;
    if (first === value) return;
    const start = performance.now();
    const still = reducedMotion();
    let frame = 0;
    const step = (now: number) => {
      const t = still ? 1 : Math.min(1, (now - start) / COUNT_MS);
      const next = Math.round(first + (value - first) * (1 - (1 - t) ** 3));
      from.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span className={cx('il-num', className)}>{formatMoney(shown)}</span>;
}

/** Nothing there, or no answer: one line and the way on, where the things would be */
export const Note = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="rm-note">
    <p>{children}</p>
    {action}
  </div>
);

export const IconCross = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M3 3l10 10M13 3L3 13" />
  </svg>
);

/** Marks a piece the player owns already */
export const OwnedMark = ({ label }: { label: string }) => (
  <svg
    className="rm-owned"
    width="26"
    height="18"
    viewBox="0 0 26 18"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinejoin="round"
    role="img"
    aria-label={label}
  >
    <path d="M10.500 3.500a2.500 2.500 0 1 1 2.500 2.800v2L2 15.500h22L13 8.300" />
  </svg>
);

/** Clothes hanger of the wardrobe */
export const Hanger = () => (
  <svg className="rm-hanger" viewBox="0 0 118 78" fill="none" aria-hidden="true">
    <path d="M59 34v-9c0-4 9-5 9-13a9 9 0 0 0-18-1" stroke="#c9ccd4" strokeWidth="4" strokeLinecap="round" />
    <path d="M59 33 109 64c5 4 3 9-3 9H12c-6 0-8-5-3-9z" stroke="#c58f55" strokeWidth="8" strokeLinejoin="round" />
    <path d="M59 31 108 62" stroke="#e0b27c" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

/** The grade of a work outfit as bars, up to five; a number above that */
export const Pips = ({ grade }: { grade: number }) =>
  grade > 4 ? (
    <b className="rm-pips__n il-num">{grade}</b>
  ) : (
    <span className="rm-pips" aria-hidden="true">
      {Array.from({ length: grade + 1 }, (_, index) => (
        <i key={index} />
      ))}
    </span>
  );

/** Staff mode: the piece is kept for some jobs or gangs */
export const LimitedMark = ({ label }: { label: string }) => (
  <span className="rm-limited" role="img" aria-label={label}>
    <IconLock size={18} />
  </span>
);
