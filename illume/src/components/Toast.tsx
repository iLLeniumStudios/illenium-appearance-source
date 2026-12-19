import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useUi, useUiText } from "../context";
import { useNuiEvent } from "../nui/hooks";
import type { BaseNui, ToastInput, ToastKind } from "../protocol";
import { IconButton } from "./Button";
import { cx } from "./cx";
import { IconClose, IconError, IconInfo, IconSuccess, IconWarning } from "./icons";

export interface ToastApi {
  /** Shows a toast and returns its id. */
  show(toast: ToastInput): number;
  dismiss(id: number): void;
}

interface ToastEntry extends ToastInput {
  readonly id: number;
}

const DEFAULT_DURATION_MS = 5000;
/** A new toast arrives lit (edge + cut corner), then rests. */
const NEW_EDGE_MS = 1400;
const MAX_VISIBLE = 5;
const ICONS: Record<ToastKind, ReactNode> = {
  info: <IconInfo size={18} />,
  success: <IconSuccess size={18} />,
  warning: <IconWarning size={18} />,
  error: <IconError size={18} />,
};

const ToastContext = createContext<ToastApi | null>(null);

function ToastItem({ toast, onDismiss }: { toast: ToastEntry; onDismiss: (id: number) => void }) {
  const t = useUiText();
  const kind = toast.kind ?? "info";
  const duration = toast.durationMs ?? DEFAULT_DURATION_MS;
  const [paused, setPaused] = useState(false);
  const [fresh, setFresh] = useState(true);
  const remaining = useRef(duration);

  useEffect(() => {
    const timer = setTimeout(() => setFresh(false), NEW_EDGE_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (duration <= 0 || paused) return;
    const started = Date.now();
    const timer = setTimeout(() => onDismiss(toast.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - started;
    };
  }, [duration, paused, onDismiss, toast.id]);

  return (
    <li
      className={cx("il-toast", `il-toast--${kind}`, fresh && "il-toast--new")}
      role={kind === "error" ? "alert" : "status"}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
    >
      <span className="il-toast__icon">{ICONS[kind]}</span>
      <div className="il-toast__text">
        {toast.title && <p className="il-toast__title">{toast.title}</p>}
        <p className="il-toast__message">{toast.message}</p>
      </div>
      <IconButton label={t("dismiss")} icon={<IconClose />} size="sm" onClick={() => onDismiss(toast.id)} />
    </li>
  );
}

/** Toast stack (newest on top), fed by `useToast()` and the `toast` NUI message. `UiProvider` includes it. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { portal } = useUi();
  const t = useUiText();
  const [toasts, setToasts] = useState<readonly ToastEntry[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)), []);
  const show = useCallback((toast: ToastInput) => {
    const id = nextId.current++;
    setToasts((current) => [{ ...toast, id }, ...current].slice(0, MAX_VISIBLE));
    return id;
  }, []);
  const api = useMemo<ToastApi>(() => ({ show, dismiss }), [show, dismiss]);
  useNuiEvent<BaseNui["messages"]["toast"]>("toast", (toast) => {
    if (toast && typeof toast.message === "string") show(toast);
  });

  const region = (
    <ol className="il-toasts" aria-label={t("notifications")}>
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
      ))}
    </ol>
  );
  return (
    <ToastContext.Provider value={api}>
      {children}
      {portal ? createPortal(region, portal) : region}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast needs a UiProvider (or ToastProvider) above it");
  return api;
}
