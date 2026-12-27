import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  MAX_OUTFIT_FIGURES,
  type EditorOutfit,
  type EditorOutfitList,
  type OutfitFigure,
  type OutfitFiguresResponse,
  type SaveOutfitResponse,
} from '@illenium-appearance/contract';
import { cx, IconLock, InputDialog, KeyCap, LoadingState, useConfirm, useToast } from '@illume';
import { changedSlots, slotValue } from '../editor/appearance';
import { IconImport, IconRefresh, IconShuffle } from '../icons';
import { fmt, useLocales } from '../locales/i18n';
import { post, send } from '../nui';
import { CLOTHING_SLOTS } from '../sections';
import { useRoom, useRoomKeys } from './context';
import { useAction, useInterfaceScale, useStageHeight, useStageWidth, useStandAt } from './hooks';
import { FREE_LEFT } from './layout';
import { Act, Note, Pips, Quiet } from './parts';
import { ShareDialog } from './ShareDialog';

/** The look the player came to the outfits with, before the first of them */
const NOW = 'now';
/** An outfit goes on the ped once the player rests on it this long */
const SETTLE_MS = 120;
/** The game's camera moves for up to a second: names wait until the figures stand still on the screen */
const CAMERA_MS = 1100;
/** Between two figures, in pixels of a 1080-high screen: the game puts them up (game/figures.lua) */
const APART = 316;
/** Lowest a name may stand above the edge of the screen: over the actions */
const NAME_FLOOR = 140;

type Entry = { id: typeof NOW; outfit?: undefined } | { id: string; outfit: EditorOutfit };

interface LineupProps {
  /** Outfit and locker rooms: choosing one is the whole visit, Enter wears it and leaves */
  only: boolean;
  /** Where the list goes: the body list's rows */
  list: HTMLElement | null;
  /** Where the main action goes when `only`: the till's place */
  foot: HTMLElement | null;
  /** Changes whenever the camera looks somewhere else */
  view: number;
  onLeave: () => void;
}

/** Outfits: the list on the left, the ped wearing the one the player rests on, its neighbours beside it */
export function Lineup({ only, list: listPlace, foot, view, onLeave }: LineupProps) {
  const locales = useLocales();
  const { ui, outfits: strings } = locales;
  const { editor, actions, has, display, clothesOff, staff } = useRoom();
  const toast = useToast();
  const confirm = useConfirm();
  const { busy, run } = useAction();
  const width = useStageWidth();
  const height = useStageHeight();
  const apart = APART / useInterfaceScale();
  useStandAt((FREE_LEFT + width) / 2);

  const manage = has('outfitManagement');
  const listed = has('outfitsInEditor') && (only || editor.config.components);
  const starters = !only && has('starterOutfits') && !!editor.config.starterOutfits;
  const locker = display.menu === 'locker';
  const { model } = editor.data;

  const [saved, setSaved] = useState<EditorOutfitList>();
  const [starting, setStarting] = useState<EditorOutfit[]>();
  const [failed, setFailed] = useState(false);
  const [focus, setFocus] = useState<string>();
  const [naming, setNaming] = useState<'new' | 'old' | 'sell'>();
  const [dialog, setDialog] = useState<'share' | 'import'>();
  const [taken, setTaken] = useState<ReadonlySet<string>>(new Set());
  const [before] = useState(() => ({ components: editor.data.components, props: editor.data.props }));

  const refresh = useCallback(
    () =>
      Promise.all([
        listed ? post('appearance_get_outfits') : undefined,
        starters ? post('appearance_get_starter_outfits') : undefined,
      ])
        .then(([outfits, starter]) => {
          setSaved(outfits);
          setStarting(starter?.outfits ?? []);
          setFailed(false);
        })
        .catch(error => {
          console.error(error);
          setFailed(true);
        }),
    [listed, starters],
  );
  // The lists belong to the ped model
  useEffect(() => {
    void refresh();
  }, [refresh, model]);

  const loading = !starting && !failed;
  const outfits = useMemo(() => [...(saved?.outfits ?? []), ...(starting ?? [])], [saved, starting]);
  const entries = useMemo<Entry[]>(
    () => [...(locker ? [] : [{ id: NOW } as const]), ...outfits.map(outfit => ({ id: outfit.id, outfit }))],
    [locker, outfits],
  );
  // A locker room opens on the first uniform the player may wear, everything else on what the player wears
  const firstId = locker
    ? (entries.find(entry => entry.outfit && entry.outfit.source !== 'own' && !entry.outfit.locked) ?? entries[0])?.id
    : NOW;
  const at = Math.max(
    0,
    entries.findIndex(entry => entry.id === (focus ?? firstId)),
  );
  const current: Entry | undefined = entries[at];
  const outfit = current?.outfit;
  // Staff mode is about the store: the player's own outfits rest meanwhile
  const selling = staff.on && staff.stock;
  const own = outfit?.source === 'player' && !staff.on ? outfit : undefined;
  const sold = outfit?.source === 'store' && selling ? outfit : undefined;
  const work = outfit?.source === 'job' || outfit?.source === 'gang' ? outfit : undefined;
  const nameOf = (entry: Entry) =>
    !entry.outfit ? ui.room.now : entry.outfit.source === 'own' ? ui.room.ownClothes : entry.outfit.name;

  // Trying on: what the player rests on goes on the ped, one after the other; a newer choice skips the ones between
  const onPed = useRef<string>(NOW);
  const wanted = useRef<string>(NOW);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const latest = useRef({ editor, actions });
  useEffect(() => {
    latest.current = { editor, actions };
  });
  const [dressed, setDressed] = useState(0);
  const applyFailed = strings.errors.apply;
  const wear = useCallback(
    (id: string) => {
      wanted.current = id;
      chain.current = chain.current.then(async () => {
        if (wanted.current !== id || onPed.current === id) return;
        const { editor: now, actions: change } = latest.current;
        if (id === NOW) {
          const look = { ...now.data, ...before };
          const slots = changedSlots(
            look,
            now.data,
            CLOTHING_SLOTS.map(entry => entry.slot),
          );
          // The jacket first: the game dresses arms and shirt after it
          slots.sort(
            (a, b) => Number(b.kind === 'component' && b.id === 11) - Number(a.kind === 'component' && a.id === 11),
          );
          for (const slot of slots) await change.changeSlot(slot, slotValue(look, slot));
        } else {
          const update = await post('appearance_apply_outfit', { id }).catch(() => undefined);
          if (!update) {
            toast.show({ kind: 'error', message: applyFailed });
            return;
          }
          change.applyUpdate(update);
        }
        onPed.current = id;
        setDressed(count => count + 1);
      });
    },
    [before, toast, applyFailed],
  );
  const currentId = current?.id;
  const locked = outfit?.locked === true;
  useEffect(() => {
    if (loading || currentId === undefined || locked) return;
    const timer = window.setTimeout(() => wear(currentId), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [loading, currentId, locked, wear]);

  // The neighbours stand beside the ped in the game itself
  const figures = has('outfitFigures');
  const beside = Math.min(MAX_OUTFIT_FIGURES / 2, Math.max(0, Math.floor(((width - FREE_LEFT) / 2 - 60) / apart)));
  const neighbours: { place: number; entry: Entry }[] = [];
  if (figures && !loading) {
    for (let place = -beside; place <= beside; place++) {
      const entry = place === 0 ? undefined : entries[at + place];
      if (entry) neighbours.push({ place, entry });
    }
  }
  const request = JSON.stringify(
    neighbours.map(({ place, entry }): OutfitFigure =>
      entry.outfit ? { place, id: entry.id } : { place, look: before },
    ),
  );
  const [settled, setSettled] = useState(-1);
  const [places, setPlaces] = useState<OutfitFiguresResponse['figures']>([]);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(view), CAMERA_MS);
    return () => window.clearTimeout(timer);
  }, [view]);
  useEffect(() => {
    if (!figures) return;
    let live = true;
    const timer = window.setTimeout(() => {
      post('appearance_show_figures', { figures: JSON.parse(request) as OutfitFigure[] })
        .then(answer => live && setPlaces(answer.figures ?? []))
        .catch(error => console.error(error));
    }, SETTLE_MS);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [figures, request, settled]);
  useEffect(() => {
    if (!figures) return;
    return () => send('appearance_show_figures', { figures: [] });
  }, [figures]);

  const nakedLook = clothesOff.head || clothesOff.body || clothesOff.bottom;
  const full = !!saved && saved.saved >= saved.max;
  const canSave = listed && !locker && !nakedLook && !staff.on;
  const canSell = selling && !sold && !nakedLook;

  const attempt = (id: string, task: () => Promise<void>) =>
    run(id, async () => {
      try {
        await task();
      } catch (error) {
        console.error(error);
        toast.show({ kind: 'error', message: strings.errors.failed });
      }
    });

  const keep = (result: SaveOutfitResponse, message: string) => {
    setSaved(result);
    toast.show(
      result.success
        ? { kind: 'success', message }
        : { kind: 'error', message: strings.errors[result.error ?? 'failed'] },
    );
    return result.success;
  };
  const submitName = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get('name') ?? '').trim();
    if (name === '') return;
    void attempt('name', async () => {
      if (naming === 'sell') {
        const result = await post('appearance_staff_save_outfit', { name });
        if (!result.success || !result.id) {
          const { error = 'failed' } = result;
          toast.show({ kind: 'error', message: error === 'failed' ? ui.staff.failed : ui.staff.outfitErrors[error] });
          return;
        }
        toast.show({ kind: 'success', message: ui.staff.outfitSaved });
        await refresh();
        // The ped wears it already
        onPed.current = result.id;
        setFocus(result.id);
      } else if (naming === 'new') {
        const result = await post('appearance_save_outfit', { name });
        if (!keep(result, strings.saved)) return;
        const added = result.outfits.find(entry => entry.source === 'player' && entry.name === name);
        if (added) {
          // The ped wears it already
          onPed.current = added.id;
          setFocus(added.id);
        }
      } else if (own) {
        const result = await post('appearance_rename_outfit', { id: own.id, name });
        if (!result.success) {
          toast.show({
            kind: 'error',
            message: result.error === 'exists' ? strings.errors.exists : strings.errors.invalid,
          });
          return;
        }
        toast.show({ kind: 'success', message: ui.outfits.renamed });
        await refresh();
      }
      setNaming(undefined);
    });
  };
  /** Overwrites a saved outfit with what the player came in with or tried on; the ped wears it while another row is asked */
  const overwrite = async (target: EditorOutfit) => {
    if (
      !(await confirm({
        title: fmt(ui.outfits.overwriteTitle, target.name),
        message: ui.outfits.overwriteBody,
        confirmLabel: strings.update,
      }))
    )
      return;
    await attempt('overwrite', async () => {
      if (keep(await post('appearance_save_outfit', { id: target.id }), strings.updated)) {
        onPed.current = target.id;
        setFocus(target.id);
      }
    });
  };
  const remove = async (target: EditorOutfit) => {
    const ok = await confirm({
      title: fmt(ui.outfits.deleteTitle, target.name),
      message: ui.outfits.deleteBody,
      confirmLabel: ui.outfits.delete,
      danger: true,
    });
    if (!ok) return;
    await attempt('delete', async () => {
      const { success } = await post('appearance_delete_outfit', { id: target.id });
      if (!success) {
        toast.show({ kind: 'error', message: strings.errors.failed });
        return;
      }
      setFocus((entries[at + 1] ?? entries[at - 1])?.id);
      toast.show({ kind: 'success', message: ui.outfits.deleted });
      await refresh();
    });
  };
  const unsell = async (target: EditorOutfit) => {
    const ok = await confirm({
      title: fmt(ui.staff.unsellTitle, target.name),
      message: ui.staff.unsellBody,
      confirmLabel: ui.staff.unsell,
      danger: true,
    });
    if (!ok) return;
    await attempt('unsell', async () => {
      const { success } = await post('appearance_staff_delete_outfit', { id: target.id });
      if (!success) {
        toast.show({ kind: 'error', message: ui.staff.failed });
        return;
      }
      setFocus((entries[at + 1] ?? entries[at - 1])?.id);
      await refresh();
    });
  };
  const take = (target: EditorOutfit) =>
    attempt('take', async () => {
      const result = await post('appearance_issue_outfit', { id: target.id });
      if (result.success) setTaken(all => new Set(all).add(target.id));
      toast.show(
        result.success
          ? { kind: 'success', message: ui.outfits.issued }
          : {
              kind: 'error',
              message: ui.outfits.issueErrors[result.error ?? 'failed'] ?? ui.outfits.issueErrors.failed,
            },
      );
    });
  const finish = () => {
    if (failed) void refresh();
    else if (!outfit) {
      if (canSave && !full) setNaming('new');
    } else if (!locked)
      void attempt('wear', async () => {
        if (!(await post('appearance_wear_outfit', { id: outfit.id })))
          toast.show({ kind: 'error', message: strings.errors.apply });
      });
  };

  const go = (by: number) => {
    const next = entries[Math.max(0, Math.min(entries.length - 1, at + by))];
    if (next) setFocus(next.id);
  };
  /** Q / E in the locker room: the first outfit of the next grade */
  const goGrade = (by: number) => {
    const grades = [...new Set(entries.map(entry => entry.outfit?.grade ?? -1))];
    const grade = grades[Math.max(0, Math.min(grades.length - 1, grades.indexOf(outfit?.grade ?? -1) + by))];
    const next = entries.find(entry => (entry.outfit?.grade ?? -1) === grade);
    if (next) setFocus(next.id);
  };
  const canTake = work && has('issuedOutfits') && !locked && !staff.on;

  useRoomKeys(event => {
    if (naming) {
      if (event.key !== 'Escape') return false;
      setNaming(undefined);
      return true;
    }
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const step = event.shiftKey ? 5 : 1;
    if (key === 'ArrowRight' || key === 'ArrowDown') go(step);
    else if (key === 'ArrowLeft' || key === 'ArrowUp') go(-step);
    else if (locker && key === 'q') goGrade(-1);
    else if (locker && key === 'e') goGrade(1);
    // Space too: A on a controller
    else if (only && (key === 'Enter' || key === ' ')) finish();
    else if (failed && key === 'r') void refresh();
    else if (key === 'n' && canSell) setNaming('sell');
    else if (key === 'Delete' && sold) void unsell(sold);
    else if (key === 'n' && own && manage) setNaming('old');
    else if (key === 'n' && !outfit && canSave && !full) setNaming('new');
    else if (key === 'g' && own && manage) setDialog('share');
    else if (key === 'Delete' && own && manage) void remove(own);
    else if (key === 'i' && canTake) void take(work);
    else return false;
    return true;
  });

  const importFields = useMemo(
    () => [
      { id: 'name', label: ui.outfits.name, required: true },
      { id: 'code', label: ui.outfits.codeLabel, required: true },
    ],
    [ui.outfits.name, ui.outfits.codeLabel],
  );

  // Keeps the focused row in view
  const chosen = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    chosen.current?.scrollIntoView({ block: 'nearest' });
  }, [currentId, dressed]);

  const headings: Partial<Record<EditorOutfit['source'], string>> = {
    store: ui.staff.storeOutfits,
    player: ui.outfits.saved,
    starter: locales.starterOutfits.title,
  };
  const rows = (
    <>
      {loading && (
        <li className="rm-row__wait">
          <LoadingState rows={4} />
        </li>
      )}
      {entries.map((entry, index) => {
        const heading = headingOf(entry, entries[index - 1]);
        const on = index === at;
        return (
          <li key={entry.id}>
            {heading !== undefined && <h3>{heading || headings[entry.outfit?.source ?? 'job'] || ui.outfits.work}</h3>}
            <div className={cx('rm-row', on && 'is-on', entry.outfit?.locked && 'is-locked')} style={{ height: 50 }}>
              <button
                ref={on ? chosen : undefined}
                type="button"
                className="rm-row__go"
                aria-current={on || undefined}
                onClick={() => setFocus(entry.id)}
              >
                <span className="rm-oneline">{nameOf(entry)}</span>
                {taken.has(entry.id) && <small>{ui.outfits.issued}</small>}
                {entry.outfit?.locked && <IconLock size={18} />}
                {entry.outfit?.grade !== undefined && <Pips grade={entry.outfit.grade} />}
              </button>
              {entry.outfit?.source === 'player' && canSave && (
                <button
                  type="button"
                  className="rm-row__off"
                  title={ui.outfits.overwrite}
                  aria-label={`${ui.outfits.overwrite}: ${entry.outfit.name}`}
                  onClick={() => entry.outfit && void overwrite(entry.outfit)}
                >
                  <IconRefresh size={16} />
                </button>
              )}
            </div>
          </li>
        );
      })}
      {!loading && (manage || has('randomOutfit')) && !locker && !staff.on && (
        <li className="rm-row__tools">
          {manage && listed && (
            <Quiet onClick={() => setDialog('import')}>
              <IconImport size={16} />
              {ui.outfits.import}
            </Quiet>
          )}
          {!only && has('randomOutfit') && (editor.config.components || editor.config.props) && (
            <Quiet
              label={locales.randomOutfit}
              onClick={() =>
                void attempt('random', async () => {
                  actions.applyUpdate(await post('appearance_random_outfit'));
                  onPed.current = 'random';
                })
              }
            >
              <IconShuffle size={18} />
            </Quiet>
          )}
        </li>
      )}
    </>
  );

  const finishLabel = locked ? (outfit.gradeLabel ?? ui.outfits.locked) : outfit ? ui.outfits.wear : ui.shell.save;

  return (
    <>
      {listPlace && createPortal(rows, listPlace)}
      {only &&
        foot &&
        createPortal(
          <footer className="rm-till">
            <Act
              hotkey="Enter"
              busy={busy === 'wear'}
              disabled={locked || (!outfit && (!canSave || full))}
              onClick={finish}
            >
              {finishLabel}
            </Act>
            <div className="rm-till__quiet">
              <Quiet hotkey="Esc" onClick={onLeave}>
                {ui.shell.leave}
              </Quiet>
            </div>
          </footer>,
          foot,
        )}
      {failed && (
        <div className="rm-lineup__note">
          <Note
            action={
              <Act hotkey="R" onClick={() => void refresh()}>
                {ui.shell.retry}
              </Act>
            }
          >
            {ui.shell.loadFailed}
          </Note>
        </div>
      )}
      {!failed && !loading && outfits.length === 0 && (
        <div className="rm-lineup__note">
          <Note>{ui.outfits.empty}</Note>
        </div>
      )}
      {settled === view &&
        places.map(({ place, x, y }) => {
          const entry = neighbours.find(neighbour => neighbour.place === place)?.entry;
          return (
            entry && (
              <button
                key={place}
                type="button"
                tabIndex={-1}
                className={cx('rm-stand', entry.outfit?.locked && 'is-locked')}
                style={{ left: x * width, top: Math.min(height - NAME_FLOOR, y * height + 16) }}
                onClick={() => setFocus(entry.id)}
              >
                {entry.outfit?.locked && <IconLock size={18} />}
                <span className="rm-oneline">{nameOf(entry)}</span>
              </button>
            )
          );
        })}
      {current && (
        <div className="rm-outfitacts" style={{ left: FREE_LEFT }}>
          {naming ? (
            <form className="rm-naming" onSubmit={submitName}>
              <input
                name="name"
                autoFocus
                maxLength={50}
                aria-label={ui.outfits.name}
                placeholder={ui.outfits.name}
                defaultValue={naming === 'old' ? own?.name : ''}
              />
              <button type="submit" className="rm-act" aria-busy={busy === 'name'}>
                <span className="rm-act__label">{ui.shell.save}</span>
                <KeyCap>Enter</KeyCap>
              </button>
            </form>
          ) : (
            <>
              {own && manage && (
                <>
                  <Quiet hotkey="N" onClick={() => setNaming('old')}>
                    {ui.outfits.rename}
                  </Quiet>
                  <Quiet hotkey="G" onClick={() => setDialog('share')}>
                    {ui.room.share}
                  </Quiet>
                </>
              )}
              <h2 className={cx('rm-outfitacts__name', locked && 'is-locked')}>
                {locked && <IconLock size={22} />}
                <span className="rm-oneline">{nameOf(current)}</span>
              </h2>
              {!outfit && canSave && (
                <Quiet hotkey="N" disabled={full} onClick={() => setNaming('new')}>
                  {full ? strings.errors.limit : ui.outfits.saveAs}
                </Quiet>
              )}
              {canSell && (
                <Quiet hotkey="N" onClick={() => setNaming('sell')}>
                  {ui.staff.sellLook}
                </Quiet>
              )}
              {sold && (
                <Quiet hotkey="Del" danger onClick={() => void unsell(sold)}>
                  {ui.staff.unsell}
                </Quiet>
              )}
              {own && manage && (
                <Quiet hotkey="Del" danger onClick={() => void remove(own)}>
                  {ui.outfits.delete}
                </Quiet>
              )}
              {canTake && (
                <Quiet hotkey="I" onClick={() => void take(work)}>
                  {ui.outfits.takeItem}
                </Quiet>
              )}
            </>
          )}
        </div>
      )}
      {dialog === 'share' && own && <ShareDialog outfit={own} onClose={() => setDialog(undefined)} />}
      <InputDialog
        open={dialog === 'import'}
        title={ui.outfits.importTitle}
        fields={importFields}
        submitLabel={ui.outfits.import}
        onCancel={() => setDialog(undefined)}
        onSubmit={async values => {
          const { success } = await post('appearance_import_outfit_code', {
            name: (values.name ?? '').trim(),
            code: (values.code ?? '').trim(),
          });
          if (!success) {
            toast.show({ kind: 'error', message: ui.outfits.importFailed });
            return;
          }
          setDialog(undefined);
          toast.show({ kind: 'success', message: ui.outfits.imported });
          await refresh();
        }}
      />
    </>
  );
}

/** A new group of the list starts here: its name ("" for one the page names itself), else undefined */
function headingOf(entry: Entry, previous: Entry | undefined): string | undefined {
  const outfit = entry.outfit;
  if (!outfit || outfit.source === 'own') return undefined;
  // The player's own need a heading only below the store's
  if (outfit.source === 'player') return previous?.outfit?.source === 'store' ? '' : undefined;
  if (previous?.outfit?.source === outfit.source && previous.outfit.group === outfit.group) return undefined;
  return outfit.group ?? '';
}
