import { createContext, useContext } from "react";
import en from "../locales/en.json";
import { THEME_DEFAULTS, type UiTheme } from "./theme/defaults";

/** Text of the kit's own controls; override per language through `UiProvider strings`. */
export type UiStrings = typeof en;
export type UiStringKey = keyof UiStrings;
export const DEFAULT_STRINGS: UiStrings = en;

export interface UiContextValue {
  readonly theme: UiTheme;
  readonly strings: UiStrings;
  /** Portal host inside the themed root (dialogs, toasts), so portaled content inherits the theme. */
  readonly portal: HTMLElement | null;
}

export const UiContext = createContext<UiContextValue>({ theme: THEME_DEFAULTS, strings: DEFAULT_STRINGS, portal: null });

export function useUi(): UiContextValue {
  return useContext(UiContext);
}

/** The applied theme (after normalization). */
export function useTheme(): UiTheme {
  return useContext(UiContext).theme;
}

export type UiTranslate = (key: UiStringKey, vars?: Readonly<Record<string, string | number>>) => string;

/** `t(key, vars)` over the kit strings; `{name}` placeholders are replaced by `vars.name`. */
export function useUiText(): UiTranslate {
  const { strings } = useContext(UiContext);
  return (key, vars) => {
    const text = strings[key];
    return vars ? text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole)) : text;
  };
}
