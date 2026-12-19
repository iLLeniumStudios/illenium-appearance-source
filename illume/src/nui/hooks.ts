import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { pushEscapeLayer } from "../a11y/escape";
import { createFocusTrap, type FocusTrapOptions } from "../a11y/focus";
import type { BaseNui } from "../protocol";
import { fetchNui, onNuiMessage } from "./bridge";

/** Latest value of `value` in a ref, so effects keep a stable subscription while handlers change every render. */
function useLatest<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

/** Runs `handler` for every NUI message with `action` while the component is mounted. */
export function useNuiEvent<D = unknown>(action: string, handler: (data: D) => void): void {
  const latest = useLatest(handler);
  useEffect(() => onNuiMessage(action, (data) => latest.current(data as D)), [action, latest]);
}

/** Calls `handler` on Escape while `active`; the newest layer wins (see `pushEscapeLayer`). */
export function useEscape(handler: () => void, active = true, options: { base?: boolean } = {}): void {
  const latest = useLatest(handler);
  const base = options.base ?? false;
  useEffect(() => {
    if (!active) return;
    return pushEscapeLayer(() => latest.current(), { base });
  }, [active, base, latest]);
}

/** Traps focus inside `ref` while `active` and restores it afterwards (see `createFocusTrap`). */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active = true, options: FocusTrapOptions = {}): void {
  const { restoreFocus, initialFocus, base } = options;
  useEffect(() => {
    const container = ref.current;
    if (!active || !container) return;
    const trap = createFocusTrap(container, { restoreFocus, initialFocus, base });
    return () => trap.release();
  }, [active, ref, restoreFocus, initialFocus, base]);
}

export interface VisibilityOptions {
  /** Visible before the first `visible` message (HUDs). Default false. */
  initial?: boolean;
  /** Escape closes the NUI. Default true. */
  closeOnEscape?: boolean;
  /** Runs when the user closes the NUI, before `fetchNui('close')`. */
  onClose?: () => void;
}

export interface Visibility {
  readonly visible: boolean;
  /** Hides the NUI and tells the client (`fetchNui('close')`), which drops NUI focus. */
  close(): void;
}

/**
 * Visibility driven by the `visible` message (`createNuiClient().open()/close()` on the game client). Escape
 * closes the NUI, after any open dialog (the visibility layer is a base escape layer).
 */
export function useVisibility(options: VisibilityOptions = {}): Visibility {
  const [visible, setVisible] = useState(options.initial ?? false);
  const onClose = useLatest(options.onClose);
  useNuiEvent<BaseNui["messages"]["visible"]>("visible", (next) => setVisible(next === true));
  const close = useCallback(() => {
    setVisible(false);
    onClose.current?.();
    fetchNui<BaseNui["callbacks"]["close"]["response"]>("close").catch((error: unknown) => console.error("[nui] close failed", error));
  }, [onClose]);
  useEscape(close, visible && (options.closeOnEscape ?? true), { base: true });
  return { visible, close };
}
