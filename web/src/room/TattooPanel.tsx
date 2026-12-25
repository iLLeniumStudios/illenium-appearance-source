import { useMemo, useRef, useState } from 'react';
import type { Tattoo } from '@illenium-appearance/contract';
import { cx, useConfirm, useToast } from '@illume';
import { FADE_ZONE } from '../editor/tattooList';
import { fmt, useLocales } from '../locales/i18n';
import { tattooHashKey } from '../sections';
import { Range } from '../ui/Range';
import { useRoom, useRoomKeys } from './context';
import { useAction, useStageHeight } from './hooks';
import { panelHeight } from './layout';
import { useStandBesidePanel } from './Panel';
import { Act, IconCross, Note, Quiet } from './parts';
import { Lookup } from './RackView';
import { Wall } from './Wall';

const WIDTH = 440;
const ROW = 58;

/** One zone of the body: every design shows on the ped as the player moves through them; Space puts it on for good */
export function TattooPanel({ title, zone }: { title: string; zone: string }) {
  const locales = useLocales();
  const { ui } = locales;
  const { editor, actions } = useRoom();
  const toast = useToast();
  const confirm = useConfirm();
  const { busy, run } = useAction();
  const field = useRef<HTMLInputElement>(null);
  useStandBesidePanel();
  const height = panelHeight(useStageHeight()) - 320;
  const hash = tattooHashKey(editor.data.model);
  const items = editor.settings.tattoos.items[zone];
  const designs = useMemo(() => (items ?? []).filter(tattoo => tattoo[hash] !== ''), [items, hash]);
  const applied = editor.data.tattoos?.[zone] ?? [];
  const settings = editor.settings.tattoos.opacity;
  const [search, setSearch] = useState('');
  const [name, setName] = useState<string>();
  const [opacity, setOpacity] = useState(settings.max);
  const list = useMemo(() => {
    const words = search.trim().toLowerCase();
    return [...designs.keys()].filter(index =>
      `${designs[index].label} ${designs[index].collection}`.toLowerCase().includes(words),
    );
  }, [designs, search]);
  const chosen = designs.find(tattoo => tattoo.name === name);
  const position = chosen ? list.indexOf(designs.indexOf(chosen)) : -1;
  const on = applied.find(entry => entry.name === name);
  const everywhere = Object.entries(editor.data.tattoos ?? {}).reduce(
    (sum, [key, entries]) => sum + (key === FADE_ZONE ? 0 : (entries?.length ?? 0)),
    0,
  );

  const choose = (tattoo: Tattoo | undefined) => {
    if (!tattoo) return;
    const strength = applied.find(entry => entry.name === tattoo.name)?.opacity ?? opacity;
    setName(tattoo.name);
    setOpacity(strength);
    actions.previewTattoo(tattoo, strength);
  };
  const apply = () =>
    chosen &&
    run('apply', async () => {
      if (!(await actions.applyTattoo(chosen, opacity)))
        toast.show({ kind: 'error', message: locales.editor.tattooDeclined });
    });
  const remove = (tattoo: Tattoo) => run('remove', async () => actions.removeTattoo(tattoo));
  const removeAll = async () => {
    const ok = await confirm({
      title: ui.tattoos.removeAllTitle,
      message: ui.tattoos.removeAllBody,
      confirmLabel: locales.tattoos.deleteAll,
      danger: true,
    });
    if (ok) await actions.removeAllTattoos();
  };
  // The one on the skin already: only another strength needs applying again
  const same = on !== undefined && (on.opacity ?? 1) === opacity;

  useRoomKeys(event => {
    const step = event.shiftKey ? 10 : 1;
    if (event.key === 'ArrowDown') choose(designs[list[Math.min(list.length - 1, position + step)]]);
    else if (event.key === 'ArrowUp') choose(designs[list[Math.max(0, position - step)]]);
    else if (event.key === ' ') void (same ? remove(on) : apply());
    else if (event.key === 'Backspace' && !event.shiftKey) void (on && remove(on));
    else if (event.key === '/') field.current?.focus();
    else return false;
    return true;
  });

  return (
    <section className="rm-panel" style={{ width: WIDTH }} aria-label={title}>
      <Lookup
        field={field}
        query={search}
        typed=""
        wrong={false}
        label={ui.tattoos.search}
        onQuery={setSearch}
        onEnter={() => choose(designs[list[0]])}
      />
      <div style={{ height }}>
        {list.length === 0 ? (
          <Note action={search.trim() !== '' && <Quiet onClick={() => setSearch('')}>{ui.room.showAll}</Quiet>}>
            {search.trim() !== '' ? fmt(ui.grid.noResults, `"${search.trim()}"`) : ui.tattoos.empty}
          </Note>
        ) : (
          <Wall
            list={list}
            width={WIDTH - 40}
            height={height}
            columns={1}
            ratio={ROW / (WIDTH - 40)}
            focus={position}
            label={title}
            onRange={() => undefined}
            tile={(index, _, style) => {
              const tattoo = designs[index];
              const worn = applied.find(entry => entry.name === tattoo.name);
              return (
                <div
                  key={tattoo.name}
                  className={cx('rm-line', tattoo.name === name && 'is-on', worn && 'is-worn')}
                  style={style}
                >
                  <button
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={tattoo.name === name}
                    onClick={() => choose(tattoo)}
                  >
                    <span className="rm-oneline">{tattoo.label}</span>
                    {worn && <b className="il-num">{Math.round((worn.opacity ?? 1) * 100)}%</b>}
                  </button>
                  {worn && (
                    <button
                      type="button"
                      className="rm-line__off"
                      aria-label={`${locales.tattoos.delete} ${tattoo.label}`}
                      onClick={() => void remove(tattoo)}
                    >
                      <IconCross />
                    </button>
                  )}
                </div>
              );
            }}
          />
        )}
      </div>
      <div className="rm-panel__foot">
        <Range
          label={locales.tattoos.opacity}
          settings={settings}
          value={opacity}
          onChange={value => {
            setOpacity(value);
            if (chosen) actions.previewTattoo(chosen, value);
          }}
        />
        <Act
          hotkey="Space"
          busy={busy === 'apply'}
          disabled={!chosen}
          onClick={() => void (same ? remove(on) : apply())}
        >
          {same ? locales.tattoos.delete : locales.tattoos.apply}
        </Act>
        {everywhere > 0 && (
          <Quiet danger onClick={() => void removeAll()}>
            {locales.tattoos.deleteAll}
          </Quiet>
        )}
      </div>
    </section>
  );
}
