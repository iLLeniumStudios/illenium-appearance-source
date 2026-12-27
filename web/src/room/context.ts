import { createContext, useContext, useEffect, useLayoutEffect, useRef } from 'react';
import { isFeatureEnabled, type DisplayPayload, type UIFeature } from '@illenium-appearance/contract';
import type { ClothesOff, EditorActions, EditorData } from '../editor/useEditor';
import type { ThumbnailStore } from '../editor/thumbnails';
import type { QuoteState } from '../editor/useQuote';
import type { Staff } from './useStaff';

/** The open part's own keys; returns true when it used the key */
export type KeyHandler = (event: KeyboardEvent) => boolean;

export interface RoomContextValue {
  editor: EditorData;
  actions: EditorActions;
  /** Clothes taken off for a look (dock): saving an outfit waits until they are back on */
  clothesOff: ClothesOff;
  display: DisplayPayload;
  has: (feature: UIFeature) => boolean;
  thumbnails: ThumbnailStore;
  quote: QuoteState;
  staff: Staff;
  /** The open part's own keys (pieces, colours, favourite, search) */
  keysRef: { current: KeyHandler | undefined };
}

export const RoomContext = createContext<RoomContextValue | null>(null);

export function useRoom(): RoomContextValue {
  const value = useContext(RoomContext);
  if (!value) throw new Error('useRoom outside the room');
  return value;
}

export const featureCheck = (display: DisplayPayload) => (feature: UIFeature) =>
  isFeatureEnabled(display.features, feature);

/** Registers the open part's keys for as long as it is mounted */
export function useRoomKeys(handler: KeyHandler): void {
  const { keysRef } = useRoom();
  const latestRef = useRef(handler);
  useLayoutEffect(() => {
    latestRef.current = handler;
  });
  useEffect(() => {
    const forward: KeyHandler = event => latestRef.current(event);
    keysRef.current = forward;
    return () => {
      if (keysRef.current === forward) keysRef.current = undefined;
    };
  }, [keysRef]);
}

/** Text inputs keep every key: the room's single-key shortcuts never fire while the player types */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)
    return true;
  return target instanceof HTMLInputElement && !['range', 'checkbox', 'radio', 'button'].includes(target.type);
}
