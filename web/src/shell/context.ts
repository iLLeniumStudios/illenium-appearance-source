import { createContext, useContext, useEffect, useLayoutEffect, useRef } from 'react';
import { isFeatureEnabled, type DisplayPayload, type UIFeature } from '@illenium-appearance/contract';
import type { ClothesOff, EditorActions, EditorData } from '../editor/useEditor';
import type { ThumbnailStore } from '../editor/thumbnails';
import type { QuoteState } from '../editor/useQuote';

/** Handles a key the shell did not; returns true when it used it */
export type PaneKeyHandler = (event: KeyboardEvent) => boolean;

export interface ShellContextValue {
  editor: EditorData;
  actions: EditorActions;
  /** Clothes taken off for a look (dock): saving an outfit waits until they are back on */
  clothesOff: ClothesOff;
  display: DisplayPayload;
  has: (feature: UIFeature) => boolean;
  thumbnails: ThumbnailStore;
  quote: QuoteState;
  /** The open pane's own keys (colourway, favourite, search) */
  paneKeysRef: { current: PaneKeyHandler | undefined };
}

export const ShellContext = createContext<ShellContextValue | null>(null);

export function useShell(): ShellContextValue {
  const value = useContext(ShellContext);
  if (!value) throw new Error('useShell outside the editor shell');
  return value;
}

export const featureCheck = (display: DisplayPayload) => (feature: UIFeature) => isFeatureEnabled(display.features, feature);

/** Registers the open pane's keys for as long as it is mounted */
export function usePaneKeys(handler: PaneKeyHandler): void {
  const { paneKeysRef } = useShell();
  const latestRef = useRef(handler);
  useLayoutEffect(() => {
    latestRef.current = handler;
  });
  useEffect(() => {
    const forward: PaneKeyHandler = event => latestRef.current(event);
    paneKeysRef.current = forward;
    return () => {
      if (paneKeysRef.current === forward) paneKeysRef.current = undefined;
    };
  }, [paneKeysRef]);
}

/** Text inputs keep every key: the shell's single-key shortcuts never fire while the player types */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  return target instanceof HTMLInputElement && !['range', 'checkbox', 'radio', 'button'].includes(target.type);
}
