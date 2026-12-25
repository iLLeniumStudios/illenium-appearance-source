import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { documentZoom, REFERENCE_HEIGHT, screenScale } from '@illume';
import { send } from '../nui';
import { useRoom } from './context';

const onResize = (listener: () => void) => {
  window.addEventListener('resize', listener);
  return () => window.removeEventListener('resize', listener);
};

/** Width of the screen in the page's pixels: 1440 on 4:3, 1920, 2560 on ultrawide; more with a smaller interface */
export const useStageWidth = (): number =>
  useSyncExternalStore(onResize, () => Math.round(window.innerWidth / documentZoom()));

const interfaceScale = (): number => documentZoom() / screenScale(window.innerHeight);

/** Size of the interface (theme `scale`): the page's pixels against the 1080-high ones the game is laid out in */
export const useInterfaceScale = (): number => useSyncExternalStore(onResize, interfaceScale);

/** Height of the screen in the page's pixels: 1080, more with a smaller interface */
export const useStageHeight = (): number =>
  useSyncExternalStore(onResize, () => {
    const lines = window.innerHeight / screenScale(window.innerHeight);
    // The zoom is rounded, so a screen of 1080 lines comes out up to one line off
    return Math.round((Math.abs(lines - REFERENCE_HEIGHT) < 1 ? REFERENCE_HEIGHT : lines) / interfaceScale());
  });

/** A pointer's x in the page's pixels */
export const stageX = (event: { clientX: number }): number => event.clientX / documentZoom();

export const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** One action at a time: `busy` names the one that takes longer than a blink */
export function useAction(): { busy: string | undefined; run(id: string, task: () => Promise<void>): Promise<void> } {
  const locked = useRef(false);
  const [busy, setBusy] = useState<string>();
  const run = useCallback(async (id: string, task: () => Promise<void>) => {
    if (locked.current) return;
    locked.current = true;
    const timer = setTimeout(() => setBusy(id), 150);
    try {
      await task();
    } finally {
      clearTimeout(timer);
      locked.current = false;
      setBusy(undefined);
    }
  }, []);
  return { busy, run };
}

/** Taken after this pause, or at once with Enter */
export const TYPED_PAUSE_MS = 750;
export const TYPED_WRONG_MS = 420;
const TYPED_DIGITS = 4;

/** Typing a number anywhere: it is taken after a short pause or with Enter; a number that does not exist shakes */
export function useTyped(exists: (value: number) => boolean, take: (value: number) => void) {
  const [typed, setTyped] = useState('');
  const [wrong, setWrong] = useState(false);
  const text = useRef('');
  const timer = useRef<number | undefined>(undefined);

  const set = (value: string) => {
    text.current = value;
    setTyped(value);
  };

  const commit = (): boolean => {
    window.clearTimeout(timer.current);
    if (text.current === '') return false;
    const value = Number(text.current);
    if (exists(value)) {
      take(value);
      set('');
      return true;
    }
    setWrong(true);
    timer.current = window.setTimeout(() => {
      setWrong(false);
      set('');
    }, TYPED_WRONG_MS);
    return true;
  };
  // The pause ends after later renders: it takes the number with that render's list
  const latest = useRef(commit);
  useEffect(() => {
    latest.current = commit;
  });
  useEffect(() => () => window.clearTimeout(timer.current), []);

  /** Returns true when the key belonged to the number */
  const key = (pressed: string): boolean => {
    if (/^\d$/.test(pressed)) {
      // The shaken number is gone: the next digit starts a new one
      if (wrong) {
        setWrong(false);
        set('');
      }
      if (text.current.length < TYPED_DIGITS) set(text.current + pressed);
    } else if (pressed === 'Backspace' && text.current !== '') set(text.current.slice(0, -1));
    else if (pressed === 'Escape' && text.current !== '') set('');
    else return pressed === 'Enter' && commit();
    window.clearTimeout(timer.current);
    if (text.current !== '') timer.current = window.setTimeout(() => latest.current(), TYPED_PAUSE_MS);
    return true;
  };

  return { typed, wrong, key };
}

/** The game gets at most one piece per this time while somebody runs along the tape or wall; the last one always */
export const PICK_INTERVAL_MS = 90;

/**
 * Shows a picked value at once and hands it on at a pace the game can load clothes in. `shown` is the value to draw.
 */
export function usePacedPick(
  value: number,
  pick: (value: number) => void,
): {
  shown: number;
  choose(value: number): void;
  /** Hands on at once what waits (before a save) */
  flush(): void;
} {
  const [ahead, setAhead] = useState<number>();
  const latest = useRef(pick);
  useEffect(() => {
    latest.current = pick;
  });
  const waiting = useRef<number | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  const last = useRef(0);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    const next = waiting.current;
    waiting.current = undefined;
    if (next === undefined) return;
    last.current = Date.now();
    latest.current(next);
    setAhead(undefined);
  }, []);

  const choose = useCallback(
    (next: number) => {
      waiting.current = next;
      const wait = last.current + PICK_INTERVAL_MS - Date.now();
      if (wait <= 0 && timer.current === undefined) {
        flush();
        return;
      }
      setAhead(next);
      timer.current ??= window.setTimeout(flush, wait);
    },
    [flush],
  );

  // Another part opens or the look is saved: what was chosen last still counts
  useEffect(() => () => flush(), [flush]);

  return { shown: ahead ?? value, choose, flush };
}

const sameValues = (a: readonly number[], b: readonly number[]): boolean =>
  a === b || (a.length === b.length && a.every((value, index) => value === b[index]));

/** The same list as long as it holds the same numbers: the game sends its settings again after every change */
export function useStable(values: readonly number[]): readonly number[] {
  const [stable, setStable] = useState(values);
  if (sameValues(stable, values)) return stable;
  setStable(values);
  return values;
}

/** Puts the ped in the free part of the screen (feature viewShift): `x` in the page's pixels */
export function useStandAt(x: number): void {
  const { has } = useRoom();
  const width = useStageWidth();
  const shift = Math.round((x / width - 0.5) * 1000) / 1000;
  const shifts = has('viewShift');
  useEffect(() => {
    if (shifts) send('appearance_set_view', { shift });
  }, [shifts, shift]);
}
