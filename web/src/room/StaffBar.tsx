import { useEffect } from 'react';
import { cx, KeyCap, useConfirm, useToast } from '@illume';
import { allowedValues, slotSettings, slotValue, type SlotRef } from '../editor/appearance';
import { fmt, useLocales } from '../locales/i18n';
import { useRoom } from './context';
import { useAction } from './hooks';
import { Quiet } from './parts';

const TOP: SlotRef = { kind: 'component', id: 11 };
const ARMS: SlotRef = { kind: 'component', id: 3 };
/** Taking more than this off sale at once is asked for first */
const ASK_FROM = 10;

const isTop = (slot: SlotRef): boolean => slot.kind === TOP.kind && slot.id === TOP.id;

/** What staff do in the open part, for its keys and its bar */
export function useStaffDesk(slot: SlotRef | undefined, value: number, list: readonly number[]) {
  const { ui } = useLocales();
  const { editor, actions, staff } = useRoom();
  const toast = useToast();
  const confirm = useConfirm();
  const { busy, run } = useAction();
  const on = staff.on && slot !== undefined;
  const { load } = staff;
  // Again for every top: its arms are its own
  const top = on && isTop(slot) ? slotValue(editor.data, TOP).drawable : undefined;
  const kind = on ? slot.kind : undefined;
  const id = on ? slot.id : undefined;
  useEffect(() => {
    if (kind !== undefined && id !== undefined) load({ kind, id }).catch(error => console.error(error));
  }, [load, kind, id, top]);

  const hidden = on && staff.stock ? staff.hidden(slot) : undefined;
  const worn = slotValue(editor.data, ARMS).drawable;
  const settings = slotSettings(editor.settings, ARMS);
  const choices =
    top !== undefined && settings
      ? allowedValues(Math.max(0, settings.drawable.min), settings.drawable.max, settings.blacklist.drawables)
      : [];
  const changed = top !== undefined && staff.arms !== undefined && staff.arms.drawable !== worn;

  const save = (task: () => Promise<boolean>) =>
    void run('staff', async () => {
      if (!(await task().catch(() => false))) toast.show({ kind: 'error', message: ui.staff.failed });
    });
  const sell = (pieces: readonly number[], sold: boolean) => {
    if (!slot || !hidden) return;
    const change = pieces.filter(piece => hidden.has(piece) === sold);
    if (change.length === 0) return;
    save(async () => {
      if (
        !sold &&
        change.length >= ASK_FROM &&
        !(await confirm({
          title: fmt(ui.staff.hideTitle, change.length),
          message: ui.staff.hideBody,
          confirmLabel: ui.staff.hideAll,
        }))
      )
        return true;
      return staff.sell(slot, change, sold);
    });
  };

  return {
    hidden,
    /** The arms of the worn top; undefined for every other part */
    arms: top === undefined ? undefined : { worn, changed, known: staff.arms },
    busy: busy !== undefined,
    toggle: () => value >= 0 && hidden && sell([value], hidden.has(value)),
    sellAll: (sold: boolean) => sell(list, sold),
    stepArms: (by: number) => {
      if (choices.length === 0) return;
      const at = choices.indexOf(worn);
      const next = choices[(Math.max(0, at) + by + choices.length) % choices.length];
      void actions.changeSlot(ARMS, { drawable: next, texture: 0 });
    },
    saveArms: () => changed && save(() => staff.saveArms(false)),
    resetArms: () => save(() => staff.saveArms(true)),
  };
}

export type StaffDesk = ReturnType<typeof useStaffDesk>;

interface StaffBarProps {
  desk: StaffDesk;
  value: number;
  /** Every piece of the part */
  total: number;
  onlyHidden: boolean;
  onOnlyHidden: () => void;
  onEdit: () => void;
  className: string;
}

/** Below the wall or beside the tape: whether the store sells the chosen piece, and the arms of the chosen top */
export function StaffBar({ desk, value, total, onlyHidden, onOnlyHidden, onEdit, className }: StaffBarProps) {
  const { ui } = useLocales();
  const { hidden, arms } = desk;
  if (!hidden && !arms) return null;
  const sold = !hidden?.has(value);
  const source = arms?.known?.source;
  return (
    <section className={cx('rm-staff', className)} aria-label={ui.staff.title}>
      {hidden && (
        <div className="rm-staff__part">
          <div className="rm-staff__first">
            <button
              type="button"
              role="switch"
              aria-checked={sold}
              className="rm-staff__switch"
              disabled={value < 0 || desk.busy}
              onClick={desk.toggle}
            >
              <i aria-hidden="true" />
              <b>{sold ? ui.staff.sold : ui.staff.notSold}</b>
              <KeyCap>Space</KeyCap>
            </button>
            <Quiet hotkey="C" disabled={value < 0} onClick={onEdit}>
              {ui.staff.edit}
            </Quiet>
          </div>
          <div className="rm-staff__row">
            <span className="rm-staff__count il-num">{fmt(ui.staff.count, total - hidden.size, total)}</span>
            <Quiet hotkey="N" pressed={onlyHidden} onClick={onOnlyHidden}>
              {ui.staff.onlyHidden}
            </Quiet>
            <Quiet disabled={desk.busy} onClick={() => desk.sellAll(true)}>
              {ui.staff.sellAll}
            </Quiet>
            <Quiet disabled={desk.busy} onClick={() => desk.sellAll(false)}>
              {ui.staff.hideAll}
            </Quiet>
          </div>
        </div>
      )}
      {arms && (
        <div className="rm-staff__part">
          <div className="rm-staff__arms">
            <span>
              <b>{ui.staff.arms}</b>
              <small>{source && ui.staff.sources[source]}</small>
            </span>
            <Quiet label={ui.staff.armsBack} hotkey="," onClick={() => desk.stepArms(-1)}>
              ‹
            </Quiet>
            <strong className="il-num">{arms.worn}</strong>
            <Quiet label={ui.staff.armsNext} hotkey="." onClick={() => desk.stepArms(1)}>
              ›
            </Quiet>
          </div>
          <div className="rm-staff__row">
            <Quiet hotkey="Enter" disabled={!arms.changed || desk.busy} onClick={desk.saveArms}>
              {ui.staff.armsSave}
            </Quiet>
            {source === 'staff' && (
              <Quiet disabled={desk.busy} onClick={desk.resetArms}>
                {ui.staff.armsReset}
              </Quiet>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
