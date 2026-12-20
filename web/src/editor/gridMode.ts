import { useCallback, useSyncExternalStore } from 'react';

/** How clothing and hair lists show: image tiles, or a stepper with a dense list of number chips */
export type GridMode = 'grid' | 'numbers';

const STORAGE_KEY = 'illenium-appearance:gridMode';
const listeners = new Set<() => void>();

function readStored(): GridMode | undefined {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'grid' || value === 'numbers' ? value : undefined;
  } catch {
    return undefined;
  }
}

/** The player's own choice wins; without one, numbers when the server has no images */
export const resolveGridMode = (stored: GridMode | undefined, hasImages: boolean): GridMode =>
  stored ?? (hasImages ? 'grid' : 'numbers');

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The list mode, remembered on the player's PC once they pick one */
export function useGridMode(hasImages: boolean): { mode: GridMode; setMode(mode: GridMode): void } {
  const stored = useSyncExternalStore(subscribe, readStored);
  const setMode = useCallback((mode: GridMode) => {
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch (error) {
      console.error('Grid mode could not be stored', error);
    }
    for (const listener of listeners) listener();
  }, []);
  return { mode: resolveGridMode(stored, hasImages), setMode };
}

/** Search: digits (optionally after "#") match within the number, words match the game name in any order */
export function matchesQuery(drawable: number, name: string | undefined, query: string): boolean {
  const text = query.trim().toLowerCase();
  if (text === '') return true;
  const number = text.replace(/^#/, '');
  if (/^-?\d+$/.test(number)) return String(drawable).includes(number);
  if (!name) return false;
  const lower = name.toLowerCase();
  return text.split(/\s+/).every(word => lower.includes(word));
}

/** The value a typed number jumps to: that exact value when it is in the list, else null */
export function jumpTarget(input: string, values: readonly number[]): number | null {
  const text = input.trim().replace(/^#/, '');
  if (!/^-?\d+$/.test(text)) return null;
  const value = Number(text);
  return values.includes(value) ? value : null;
}
