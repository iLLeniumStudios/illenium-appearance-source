import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import type { EditorOutfit, EditorOutfitList, NearbyPlayer } from '@illenium-appearance/contract';
import {
  Badge,
  Button,
  ContextMenu,
  Dialog,
  EmptyState,
  IconButton,
  IconLock,
  InputDialog,
  LoadingState,
  Plate,
  TextField,
  useConfirm,
  useToast,
  type MenuEntry,
} from '@illume';
import { post } from '../nui';
import { fmt, useLocales } from '../locales/i18n';
import { useShell } from '../shell/context';
import { copyText } from '../ui/clipboard';
import { IconHandOff, IconHanger, IconImport, IconLink, IconMore, IconPencil, IconRefresh, IconShuffle, IconTrash } from '../icons';
import type { Section } from '../sections';
import { PaneFrame } from './Pane';

type Dialogs =
  | { kind: 'rename'; outfit: EditorOutfit }
  | { kind: 'import' }
  | { kind: 'code'; outfit: EditorOutfit; code: string }
  | { kind: 'nearby'; outfit: EditorOutfit };

/** Issue state of a work outfit this visit: handed out, or refused with the reason */
type IssueState = { issued: true } | { issued: false; reason: string };

/** Starter outfits, the player's outfits with their management, work outfits and saving the current look */
export function OutfitsPane({ section }: { section: Section }) {
  const locales = useLocales();
  const { ui, outfits: strings } = locales;
  const { editor, actions, has, clothesOff } = useShell();
  const toast = useToast();
  const confirm = useConfirm();
  const manage = has('outfitManagement');
  const listed = has('outfitsInEditor') && editor.config.components;
  const starters = has('starterOutfits') && !!editor.config.starterOutfits;

  const [list, setList] = useState<EditorOutfitList>();
  const [starterList, setStarterList] = useState<EditorOutfit[]>();
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<string>();
  const [dialog, setDialog] = useState<Dialogs>();
  const [menu, setMenu] = useState<{ outfit: EditorOutfit; x: number; y: number }>();
  const [issues, setIssues] = useState<Record<string, IssueState>>({});
  const model = editor.data.model;
  const clothesOffAny = clothesOff.head || clothesOff.body || clothesOff.bottom;
  // Stable field lists: InputDialog resets its values when `fields` changes identity
  const importFields = useMemo(
    () => [
      { id: 'name', label: ui.outfits.name, required: true },
      { id: 'code', label: ui.outfits.codeLabel, required: true },
    ],
    [ui.outfits.name, ui.outfits.codeLabel],
  );
  const renaming = dialog?.kind === 'rename' ? dialog.outfit : undefined;
  const renameFields = useMemo(
    () => (renaming ? [{ id: 'name', label: ui.outfits.name, required: true, defaultValue: renaming.name }] : []),
    [renaming, ui.outfits.name],
  );

  const refresh = useCallback(async () => {
    try {
      const [outfits, starter] = await Promise.all([
        listed ? post('appearance_get_outfits') : undefined,
        starters ? post('appearance_get_starter_outfits') : undefined,
      ]);
      setList(outfits);
      setStarterList(starter?.outfits ?? []);
      setFailed(false);
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  }, [listed, starters]);

  // The lists belong to the ped model
  useEffect(() => {
    void refresh();
  }, [refresh, model]);

  const run = async (id: string, task: () => Promise<void>) => {
    setBusy(id);
    try {
      await task();
    } catch (error) {
      console.error(error);
      toast.show({ kind: 'error', message: strings.errors.failed });
    } finally {
      setBusy(undefined);
    }
  };

  const wear = (outfit: EditorOutfit) =>
    run(outfit.id, async () => {
      const update = await post('appearance_apply_outfit', { id: outfit.id });
      if (update) actions.applyUpdate(update);
      else toast.show({ kind: 'error', message: strings.errors.apply });
    });

  const saveNew = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed === '') return;
    void run('save', async () => {
      const result = await post('appearance_save_outfit', { name: trimmed });
      setList(result);
      if (result.success) {
        setName('');
        toast.show({ kind: 'success', message: strings.saved });
      } else toast.show({ kind: 'error', message: strings.errors[result.error ?? 'failed'] });
    });
  };

  const overwrite = async (outfit: EditorOutfit) => {
    if (!(await confirm({ title: ui.outfits.overwriteTitle, message: ui.outfits.overwriteBody, confirmLabel: strings.update }))) return;
    await run(outfit.id, async () => {
      const result = await post('appearance_save_outfit', { id: outfit.id });
      setList(result);
      toast.show(result.success ? { kind: 'success', message: strings.updated } : { kind: 'error', message: strings.errors[result.error ?? 'failed'] });
    });
  };

  const remove = async (outfit: EditorOutfit) => {
    const ok = await confirm({ title: fmt(ui.outfits.deleteTitle, outfit.name), message: ui.outfits.deleteBody, confirmLabel: ui.outfits.delete, danger: true });
    if (!ok) return;
    await run(outfit.id, async () => {
      const { success } = await post('appearance_delete_outfit', { id: outfit.id });
      toast.show(success ? { kind: 'success', message: ui.outfits.deleted } : { kind: 'error', message: strings.errors.failed });
      await refresh();
    });
  };

  const showCode = (outfit: EditorOutfit) =>
    run(outfit.id, async () => {
      const { code } = await post('appearance_outfit_code', { id: outfit.id });
      if (code) setDialog({ kind: 'code', outfit, code });
      else toast.show({ kind: 'error', message: ui.outfits.codeFailed });
    });

  const issue = (outfit: EditorOutfit) =>
    run(outfit.id, async () => {
      const result = await post('appearance_issue_outfit', { id: outfit.id });
      const reason = result.error ? (ui.outfits.issueErrors[result.error] ?? ui.outfits.issueErrors.failed) : ui.outfits.issueErrors.failed;
      setIssues(current => ({ ...current, [outfit.id]: result.success ? { issued: true } : { issued: false, reason } }));
      toast.show(result.success ? { kind: 'success', message: ui.outfits.issued } : { kind: 'error', message: reason });
    });

  const menuItems = (outfit: EditorOutfit): MenuEntry[] => [
    { id: 'wear', label: ui.outfits.wear, icon: <IconHanger size={15} />, onSelect: () => void wear(outfit) },
    { id: 'overwrite', label: ui.outfits.overwrite, icon: <IconRefresh size={15} />, disabled: clothesOffAny, onSelect: () => void overwrite(outfit) },
    ...(manage
      ? ([
          { id: 'rename', label: ui.outfits.rename, icon: <IconPencil size={15} />, onSelect: () => setDialog({ kind: 'rename', outfit }) },
          { id: 'code', label: ui.outfits.code, icon: <IconLink size={15} />, onSelect: () => void showCode(outfit) },
          ...(has('outfitSharing')
            ? [{ id: 'nearby', label: ui.outfits.handOff, icon: <IconHandOff size={15} />, onSelect: () => setDialog({ kind: 'nearby', outfit }) }]
            : []),
          'separator',
          { id: 'delete', label: ui.outfits.delete, icon: <IconTrash size={15} />, danger: true, onSelect: () => void remove(outfit) },
        ] satisfies MenuEntry[])
      : []),
  ];

  const player = list?.outfits.filter(outfit => outfit.source === 'player') ?? [];
  const work = list?.outfits.filter(outfit => outfit.source === 'job' || outfit.source === 'gang') ?? [];
  const loading = (listed && !list) || (starters && !starterList);
  const full = !!list && list.saved >= list.max;

  return (
    <PaneFrame
      section={section}
      meta={list ? fmt(strings.count, list.saved, list.max) : undefined}
      actions={
        <>
          {has('randomOutfit') && (editor.config.components || editor.config.props) && (
            <Button
              size="sm"
              icon={<IconShuffle size={15} />}
              onClick={() => void run('random', async () => actions.applyUpdate(await post('appearance_random_outfit')))}
            >
              {locales.randomOutfit}
            </Button>
          )}
          {manage && listed && (
            <Button size="sm" icon={<IconImport size={15} />} onClick={() => setDialog({ kind: 'import' })}>
              {ui.outfits.import}
            </Button>
          )}
        </>
      }
    >
      {failed ? (
        <EmptyState
          title={ui.shell.loadFailed}
          action={
            <Button size="sm" onClick={() => void refresh()}>
              {ui.shell.retry}
            </Button>
          }
        />
      ) : loading ? (
        <LoadingState rows={4} />
      ) : (
        <>
          {starters && starterList && starterList.length > 0 && (
            <section className="ap-outfits" aria-label={locales.starterOutfits.title}>
              <h3 className="il-label">{locales.starterOutfits.title}</h3>
              <p className="ap-hint">{locales.starterOutfits.description}</p>
              <ul className="ap-outfit-list il-plate">
                {starterList.map(outfit => (
                  <OutfitRow key={outfit.id} outfit={outfit} busy={busy === outfit.id} onWear={() => void wear(outfit)} wearLabel={ui.outfits.wear} />
                ))}
              </ul>
            </section>
          )}

          {listed && (
            <>
              <Plate className="ap-group">
                <form className="ap-save-outfit" onSubmit={saveNew}>
                  <TextField
                    label={ui.outfits.saveAs}
                    placeholder={strings.namePlaceholder}
                    maxLength={50}
                    value={name}
                    disabled={full || clothesOffAny}
                    hint={full ? strings.errors.limit : clothesOffAny ? locales.editor.clothes : undefined}
                    onChange={event => setName(event.target.value)}
                  />
                  <Button type="submit" variant="primary" loading={busy === 'save'} disabled={name.trim() === '' || full || clothesOffAny}>
                    {ui.shell.save}
                  </Button>
                </form>
              </Plate>

              <section className="ap-outfits" aria-label={ui.outfits.saved}>
                <h3 className="il-label">{ui.outfits.saved}</h3>
                {player.length === 0 ? (
                  <EmptyState icon={<IconHanger size={24} />} title={ui.outfits.empty} description={ui.outfits.emptyHint} />
                ) : (
                  <ul className="ap-outfit-list il-plate">
                    {player.map(outfit => (
                      <OutfitRow
                        key={outfit.id}
                        outfit={outfit}
                        busy={busy === outfit.id}
                        wearLabel={ui.outfits.wear}
                        onWear={() => void wear(outfit)}
                        trailing={
                          <IconButton
                            size="sm"
                            label={`${ui.outfits.actions}: ${outfit.name}`}
                            icon={<IconMore />}
                            onClick={event => {
                              const rect = event.currentTarget.getBoundingClientRect();
                              setMenu({ outfit, x: rect.right, y: rect.bottom });
                            }}
                          />
                        }
                      />
                    ))}
                  </ul>
                )}
              </section>

              {work.length > 0 && (
                <section className="ap-outfits" aria-label={ui.outfits.work}>
                  <h3 className="il-label">{ui.outfits.work}</h3>
                  <ul className="ap-outfit-list il-plate">
                    {work.map(outfit => {
                      const state = issues[outfit.id];
                      return (
                        <OutfitRow
                          key={outfit.id}
                          outfit={outfit}
                          busy={busy === outfit.id}
                          wearLabel={ui.outfits.wear}
                          onWear={() => void wear(outfit)}
                          badge={<Badge>{strings.sources[outfit.source]}</Badge>}
                          note={state && !state.issued ? state.reason : undefined}
                          trailing={
                            has('issuedOutfits') &&
                            (state?.issued ? (
                              <Badge tone="success">{ui.outfits.issued}</Badge>
                            ) : state ? (
                              <Badge tone="danger">
                                <IconLock size={11} /> {ui.outfits.locked}
                              </Badge>
                            ) : (
                              <Button size="sm" onClick={() => void issue(outfit)}>
                                {ui.outfits.takeItem}
                              </Button>
                            ))
                          }
                        />
                      );
                    })}
                  </ul>
                </section>
              )}
            </>
          )}
        </>
      )}

      <ContextMenu
        open={!!menu}
        x={menu?.x ?? 0}
        y={menu?.y ?? 0}
        label={ui.outfits.actions}
        title={menu?.outfit.name}
        items={menu ? menuItems(menu.outfit) : []}
        onClose={() => setMenu(undefined)}
      />

      <InputDialog
        open={dialog?.kind === 'rename'}
        title={ui.outfits.rename}
        fields={renameFields}
        submitLabel={ui.outfits.rename}
        onCancel={() => setDialog(undefined)}
        onSubmit={async values => {
          if (dialog?.kind !== 'rename') return;
          const result = await post('appearance_rename_outfit', { id: dialog.outfit.id, name: (values.name ?? '').trim() });
          if (!result.success) {
            toast.show({ kind: 'error', message: result.error === 'exists' ? strings.errors.exists : strings.errors.invalid });
            return;
          }
          setDialog(undefined);
          toast.show({ kind: 'success', message: ui.outfits.renamed });
          await refresh();
        }}
      />

      <InputDialog
        open={dialog?.kind === 'import'}
        title={ui.outfits.importTitle}
        fields={importFields}
        submitLabel={ui.outfits.import}
        onCancel={() => setDialog(undefined)}
        onSubmit={async values => {
          const { success } = await post('appearance_import_outfit_code', { name: (values.name ?? '').trim(), code: (values.code ?? '').trim() });
          if (!success) {
            toast.show({ kind: 'error', message: ui.outfits.importFailed });
            return;
          }
          setDialog(undefined);
          toast.show({ kind: 'success', message: ui.outfits.imported });
          await refresh();
        }}
      />

      {dialog?.kind === 'code' && (
        <Dialog
          open
          onClose={() => setDialog(undefined)}
          title={`${ui.outfits.code} · ${dialog.outfit.name}`}
          description={ui.outfits.codeBody}
          size="sm"
          footer={
            <Button
              variant="primary"
              icon={<IconLink size={15} />}
              onClick={() => {
                if (copyText(dialog.code)) toast.show({ kind: 'success', message: ui.outfits.copied });
              }}
            >
              {ui.outfits.copy}
            </Button>
          }
        >
          <p className="ap-share-code il-plate il-num">{dialog.code}</p>
        </Dialog>
      )}

      {dialog?.kind === 'nearby' && <NearbyDialog outfit={dialog.outfit} onClose={() => setDialog(undefined)} />}
    </PaneFrame>
  );
}

interface OutfitRowProps {
  outfit: EditorOutfit;
  busy: boolean;
  wearLabel: string;
  onWear: () => void;
  badge?: ReactNode;
  note?: string;
  trailing?: ReactNode;
}

function OutfitRow({ outfit, busy, wearLabel, onWear, badge, note, trailing }: OutfitRowProps) {
  return (
    <li className="ap-outfit">
      <button type="button" className="ap-outfit__main" onClick={onWear} disabled={busy} aria-label={`${wearLabel}: ${outfit.name}`}>
        <IconHanger size={16} />
        <span className="ap-outfit__text">
          <span className="ap-outfit__name">{outfit.name}</span>
          {note && <span className="ap-outfit__note">{note}</span>}
        </span>
        {badge}
      </button>
      {trailing}
    </li>
  );
}

/** Players close enough to hand an outfit to; the server checks the distance again */
function NearbyDialog({ outfit, onClose }: { outfit: EditorOutfit; onClose: () => void }) {
  const { ui } = useLocales();
  const toast = useToast();
  const [players, setPlayers] = useState<NearbyPlayer[]>();

  const load = useCallback(async () => {
    try {
      setPlayers((await post('appearance_get_nearby_players')).players ?? []);
    } catch (error) {
      console.error(error);
      setPlayers([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const offer = async (player: NearbyPlayer) => {
    const { success } = await post('appearance_share_outfit', { id: outfit.id, target: player.id });
    toast.show(success ? { kind: 'success', message: fmt(ui.outfits.offered, player.name) } : { kind: 'error', message: ui.outfits.offerFailed });
    if (success) onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={fmt(ui.outfits.nearbyTitle, outfit.name)}
      size="sm"
      footer={
        <Button
          icon={<IconRefresh size={15} />}
          onClick={() => {
            setPlayers(undefined);
            void load();
          }}
        >
          {ui.outfits.refresh}
        </Button>
      }
    >
      {!players ? (
        <LoadingState rows={2} />
      ) : players.length === 0 ? (
        <EmptyState icon={<IconHandOff size={24} />} title={ui.outfits.nearbyEmpty} description={ui.outfits.nearbyHint} />
      ) : (
        <ul className="ap-outfit-list il-plate">
          {players.map(player => (
            <li key={player.id} className="ap-outfit">
              <button type="button" className="ap-outfit__main" onClick={() => void offer(player)}>
                <IconHandOff size={16} />
                <span className="ap-outfit__text">
                  <span className="ap-outfit__name">{player.name}</span>
                </span>
                <span className="ap-outfit__distance il-num">{fmt(ui.outfits.distance, player.distance.toFixed(1))}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
