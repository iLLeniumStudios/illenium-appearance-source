import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { cx } from "./components/cx";
import { ConfirmProvider } from "./components/Dialog";
import { ToastProvider } from "./components/Toast";
import { DEFAULT_STRINGS, UiContext, type UiContextValue, type UiStrings } from "./context";
import { fetchNui } from "./nui/bridge";
import { useNuiEvent } from "./nui/hooks";
import type { BaseNui } from "./protocol";
import { resolveLight, THEME_DEFAULTS, type UiTheme } from "./theme/defaults";
import { applyScreenScale, setInterfaceScale } from "./screen";
import { normalizeTheme, themeVars } from "./theme/tokens";

export interface UiProviderProps {
  children: ReactNode;
  /** Translations of the kit's own strings (Close, Cancel, validation messages…). */
  strings?: Partial<UiStrings>;
  /** Fixed theme; disables the `theme` message and the `ready` request (tests, standalone pages). */
  theme?: Partial<UiTheme>;
  className?: string;
  /**
   * Scale the page with the screen and `theme.scale` (default true): the kit is sized in CSS pixels for 1080p, so the
   * whole document is zoomed (`zoom` on <html>, see {@link applyScreenScale}). Pages that place things by viewport units
   * themselves (the HUD) turn it off.
   */
  scaleToScreen?: boolean;
}

function useScreenScale(enabled: boolean, scale: number): void {
  useLayoutEffect(() => (enabled ? applyScreenScale() : undefined), [enabled]);
  useLayoutEffect(() => setInterfaceScale(scale), [scale]);
}

/**
 * Root of every illenium NUI: applies the `ui.*` theme as CSS variables, provides kit strings, toasts and
 * `useConfirm`. On mount it calls the `ready` callback (the game client answers with the current theme), then
 * follows the `theme` messages the client pushes on live changes.
 */
export function UiProvider({ children, strings, theme: fixed, className, scaleToScreen = true }: UiProviderProps) {
  const [received, setReceived] = useState<UiTheme>(THEME_DEFAULTS);
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
  const controlled = fixed !== undefined;

  useNuiEvent<BaseNui["messages"]["theme"]>("theme", (next) => {
    if (!controlled) setReceived(normalizeTheme(next));
  });
  useEffect(() => {
    if (controlled) return;
    let current = true;
    fetchNui<BaseNui["callbacks"]["ready"]["response"] | undefined>("ready")
      .then((response) => {
        if (current && response?.theme) setReceived(normalizeTheme(response.theme));
      })
      .catch((error: unknown) => console.warn("[ui] ready callback failed; using the default theme", error));
    return () => {
      current = false;
    };
  }, [controlled]);

  const theme = controlled ? normalizeTheme({ ...THEME_DEFAULTS, ...fixed }) : received;
  useScreenScale(scaleToScreen, theme.scale);
  const style = useMemo(() => themeVars(theme) as CSSProperties, [theme]);
  const value = useMemo<UiContextValue>(() => ({ theme, strings: { ...DEFAULT_STRINGS, ...strings }, portal }), [theme, strings, portal]);

  return (
    <UiContext.Provider value={value}>
      <div
        className={cx("il-root", className)}
        data-il-light={resolveLight(theme.light)}
        data-il-density={theme.density}
        data-il-motion={theme.animations ? "on" : "off"}
        style={style}
      >
        {/* Children mount once the portal host exists, so dialogs never move between containers (and lose focus). */}
        {portal && (
          <ToastProvider>
            <ConfirmProvider>{children}</ConfirmProvider>
          </ToastProvider>
        )}
        <div ref={setPortal} className="il-portal" />
      </div>
    </UiContext.Provider>
  );
}
