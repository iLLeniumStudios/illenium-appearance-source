import { useCallback, useMemo, useRef, useState } from 'react';
import type { StaffArms, StaffPiece, StaffSlot, StaffWriting } from '@illenium-appearance/contract';
import { slotKey, type SlotRef } from '../editor/appearance';
import type { EditorActions } from '../editor/useEditor';
import { post } from '../nui';

/** The arms follow the top and the hair belongs to the barber: a store has no stock of them */
export const hasStock = (slot: SlotRef): boolean => slot.kind === 'prop' || (slot.id !== 2 && slot.id !== 3);

export interface Staff {
  on: boolean;
  /** The room is a store: its stock can be chosen */
  stock: boolean;
  /** Pieces the store does not sell; undefined until the game answered */
  hidden(slot: SlotRef): ReadonlySet<number> | undefined;
  /** Pieces kept for some jobs or gangs */
  limited(slot: SlotRef): ReadonlySet<number> | undefined;
  /** What the worn top gets by itself */
  arms: StaffArms | undefined;
  /** false: the game refused */
  turn(on: boolean): Promise<boolean>;
  load(slot: SlotRef): Promise<void>;
  sell(slot: SlotRef, drawables: readonly number[], sold: boolean): Promise<boolean>;
  saveArms(reset: boolean): Promise<boolean>;
  /** What staff wrote on a piece */
  piece(slot: SlotRef, drawable: number): Promise<StaffPiece>;
  write(slot: SlotRef, drawable: number, writing: StaffWriting): Promise<boolean>;
}

/** Staff mode of a clothing store (feature staffMode): Lua and the server decide, this keeps what they answered */
export function useStaff(applyUpdate: EditorActions['applyUpdate']): Staff {
  const [mode, setMode] = useState({ on: false, stock: false });
  const [slots, setSlots] = useState<Record<string, ReadonlySet<number>>>({});
  const [kept, setKept] = useState<Record<string, ReadonlySet<number>>>({});
  const [arms, setArms] = useState<StaffArms>();
  // Only the newest answer about a top counts: somebody runs along the tape
  const asked = useRef(0);

  const turn = useCallback(
    async (on: boolean) => {
      const answer = await post('appearance_staff_mode', { enabled: on });
      if (!answer.success) return false;
      const { appearanceSettings, appearanceData } = answer;
      if (appearanceSettings && appearanceData) applyUpdate({ appearanceSettings, appearanceData });
      setSlots({});
      setKept({});
      setArms(undefined);
      setMode({ on, stock: answer.stock });
      return true;
    },
    [applyUpdate],
  );

  const load = useCallback(async (slot: SlotRef) => {
    const mine = ++asked.current;
    const answer: StaffSlot = await post('appearance_staff_slot', { kind: slot.kind, id: slot.id });
    if (mine !== asked.current) return;
    setSlots(current => ({ ...current, [slotKey(slot)]: new Set(answer.hidden) }));
    setKept(current => ({ ...current, [slotKey(slot)]: new Set(answer.limited) }));
    setArms(answer.arms);
  }, []);

  const piece = useCallback(
    (slot: SlotRef, drawable: number) => post('appearance_staff_piece', { kind: slot.kind, id: slot.id, drawable }),
    [],
  );

  const write = useCallback(async (slot: SlotRef, drawable: number, writing: StaffWriting) => {
    const answer = await post('appearance_staff_save_piece', { kind: slot.kind, id: slot.id, drawable, ...writing });
    if (answer.success) setKept(current => ({ ...current, [slotKey(slot)]: new Set(answer.limited) }));
    return answer.success;
  }, []);

  const sell = useCallback(async (slot: SlotRef, drawables: readonly number[], sold: boolean) => {
    const answer = await post('appearance_staff_stock', {
      kind: slot.kind,
      id: slot.id,
      drawables: [...drawables],
      sold,
    });
    if (answer.success) setSlots(current => ({ ...current, [slotKey(slot)]: new Set(answer.hidden) }));
    return answer.success;
  }, []);

  const saveArms = useCallback(
    async (reset: boolean) => {
      const answer = await post('appearance_staff_arms', { reset });
      if (!answer.success) return false;
      asked.current++;
      setArms(answer.arms);
      const { appearanceSettings, appearanceData } = answer;
      if (appearanceSettings && appearanceData) applyUpdate({ appearanceSettings, appearanceData });
      return true;
    },
    [applyUpdate],
  );

  return useMemo(
    () => ({
      ...mode,
      hidden: slot => slots[slotKey(slot)],
      limited: slot => kept[slotKey(slot)],
      arms,
      turn,
      load,
      sell,
      saveArms,
      piece,
      write,
    }),
    [mode, slots, kept, arms, turn, load, sell, saveArms, piece, write],
  );
}
