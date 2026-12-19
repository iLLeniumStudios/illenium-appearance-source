import { useCallback, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'illenium-appearance:favourites';
const MAX_PER_SCOPE = 200;

type FavouriteMap = Record<string, number[]>;

let cache: FavouriteMap | undefined;
const listeners = new Set<() => void>();

function read(): FavouriteMap {
  if (cache) return cache;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    cache = typeof parsed === 'object' && parsed !== null ? (parsed as FavouriteMap) : {};
  } catch {
    cache = {};
  }
  return cache;
}

/** Adds or removes `value` in a scope; the newest favourite comes first, the oldest drop past the limit */
export function toggleFavourite(map: FavouriteMap, scope: string, value: number): FavouriteMap {
  const current = map[scope] ?? [];
  const next = current.includes(value) ? current.filter(entry => entry !== value) : [value, ...current].slice(0, MAX_PER_SCOPE);
  return { ...map, [scope]: next };
}

function write(map: FavouriteMap): void {
  cache = map;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch (error) {
    console.error('Favourites could not be stored', error);
  }
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const EMPTY: number[] = [];

/**
 * Favourite values (drawables, parents, styles) of one scope, kept on the player's PC across visits. Scope them by
 * model and slot: `mp_m_freemode_01:component:11`.
 */
export function useFavourites(scope: string): { favourites: readonly number[]; toggle(value: number): void } {
  const favourites = useSyncExternalStore(subscribe, () => read()[scope] ?? EMPTY);
  const toggle = useCallback((value: number) => write(toggleFavourite(read(), scope, value)), [scope]);
  return { favourites, toggle };
}
