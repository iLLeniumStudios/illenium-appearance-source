import { createContext, useContext } from 'react';
import type { Locales } from '@illenium-appearance/contract';
import en, { type AppLocales } from './en';

type Tree = { [key: string]: unknown };

const isTree = (value: unknown): value is Tree => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The server's strings over the bundled English: a key the server lacks, or sends with another type, keeps English, so a
 * 6.x locale (without the 2.x `ui` strings) or a partial translation still shows every label. Maps whose keys are data
 * (tattoo zones, account names, issue errors) also take keys English does not have.
 */
export function mergeLocales<T extends object>(base: T, server: unknown): T {
  if (!isTree(server)) return base;
  const merged: Tree = Object.fromEntries(Object.entries(base));
  for (const [key, value] of Object.entries(base)) {
    const incoming = server[key];
    if (isTree(value)) merged[key] = mergeLocales(value, incoming);
    else if (typeof incoming === typeof value) merged[key] = incoming;
  }
  for (const [key, value] of Object.entries(server)) {
    if (!(key in base) && typeof value === 'string' && Object.values(base).every(entry => typeof entry === 'string'))
      merged[key] = value;
  }
  return merged as T;
}

/** Fills `%d` / `%s` in order */
export function fmt(template: string, ...values: (string | number)[]): string {
  let index = 0;
  return template.replace(/%[ds]/g, match => (index < values.length ? String(values[index++]) : match));
}

export const resolveLocales = (server: Locales | null | undefined): AppLocales => mergeLocales(en, server);

export const LocalesContext = createContext<AppLocales>(en);

export const useLocales = (): AppLocales => useContext(LocalesContext);
