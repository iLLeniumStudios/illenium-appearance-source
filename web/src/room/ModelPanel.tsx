import { useMemo, useRef, useState } from 'react';
import { cx } from '@illume';
import { FREEMODE_FEMALE, FREEMODE_MALE } from '../editor/appearance';
import { fmt, useLocales } from '../locales/i18n';
import { useRoom, useRoomKeys } from './context';
import { useStageHeight } from './hooks';
import { panelHeight } from './layout';
import { Note } from './parts';
import { Lookup } from './RackView';
import { useStandBesidePanel } from './Panel';
import { Wall } from './Wall';

const WIDTH = 440;
const ROW = 48;

/** The ped model: the two freemode characters up front, every other ped by search */
export function ModelPanel({ title }: { title: string }) {
  const { ui } = useLocales();
  const { editor, actions } = useRoom();
  const [search, setSearch] = useState('');
  const field = useRef<HTMLInputElement>(null);
  useStandBesidePanel();
  const height = panelHeight(useStageHeight());
  const models = editor.settings.ped.model.items;
  const current = editor.data.model;
  const list = useMemo(() => {
    const words = search.trim().toLowerCase();
    return [...models.keys()].filter(index => models[index].toLowerCase().includes(words));
  }, [models, search]);
  const [cursor, setCursor] = useState(() => list.indexOf(models.indexOf(current)));
  const take = (model: string | undefined) => {
    if (model !== undefined && model !== current) void actions.changeModel(model);
  };

  useRoomKeys(event => {
    const step = event.shiftKey ? 10 : 1;
    if (event.key === 'ArrowDown') setCursor(Math.min(list.length - 1, cursor + step));
    else if (event.key === 'ArrowUp') setCursor(Math.max(0, cursor - step));
    else if (event.key === ' ') take(models[list[cursor]]);
    else if (event.key === '/') field.current?.focus();
    else return false;
    return true;
  });

  return (
    <section className="rm-panel" style={{ width: WIDTH }} aria-label={title}>
      <div className="rm-models">
        {[
          [FREEMODE_MALE, ui.model.male],
          [FREEMODE_FEMALE, ui.model.female],
        ]
          .filter(([model]) => models.includes(model))
          .map(([model, label]) => (
            <button
              key={model}
              type="button"
              className="rm-choice"
              aria-pressed={current === model}
              onClick={() => take(model)}
            >
              {label}
            </button>
          ))}
      </div>
      <Lookup
        field={field}
        query={search}
        typed=""
        wrong={false}
        label={ui.model.search}
        onQuery={query => {
          setSearch(query);
          setCursor(0);
        }}
        onEnter={() => take(models[list[0]])}
      />
      {list.length === 0 ? (
        <Note>{fmt(ui.model.noResults, `"${search.trim()}"`)}</Note>
      ) : (
        <Wall
          list={list}
          width={WIDTH - 40}
          height={height - 190}
          columns={1}
          ratio={ROW / (WIDTH - 40)}
          focus={cursor}
          label={title}
          onRange={() => undefined}
          tile={(index, position, style) => (
            <button
              key={models[index]}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={models[index] === current}
              className={cx('rm-line', models[index] === current && 'is-on', position === cursor && 'is-near')}
              style={style}
              onClick={() => {
                setCursor(position);
                take(models[index]);
              }}
            >
              <span className="rm-oneline">{models[index]}</span>
            </button>
          )}
        />
      )}
    </section>
  );
}
