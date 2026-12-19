import { useState } from 'react';
import { Button, EmptyState, IconSearch, TextField, VirtualList, cx } from '@illume';
import { fmt, useLocales } from '../locales/i18n';
import { FREEMODE_FEMALE, FREEMODE_MALE } from '../editor/appearance';
import { useShell } from '../shell/context';
import type { Section } from '../sections';
import { PaneFrame } from './Pane';

const ROW_HEIGHT = 36;

/** The ped model: the two freemode characters up front, every other ped by search */
export function ModelPane({ section }: { section: Section }) {
  const { ui } = useLocales();
  const { editor, actions } = useShell();
  const [search, setSearch] = useState('');
  const models = editor.settings.ped.model.items;
  const query = search.trim().toLowerCase();
  const shown = query === '' ? models : models.filter(model => model.toLowerCase().includes(query));
  const current = editor.data.model;

  return (
    <PaneFrame section={section} meta={fmt(ui.grid.count, models.length)} fixed>
      <div className="ap-model-quick">
        {[
          [FREEMODE_MALE, ui.model.male],
          [FREEMODE_FEMALE, ui.model.female],
        ]
          .filter(([model]) => models.includes(model))
          .map(([model, label]) => (
            <Button
              key={model}
              className={cx('ap-chip', current === model && 'il-cut is-active')}
              aria-pressed={current === model}
              onClick={() => current !== model && void actions.changeModel(model)}
            >
              {label}
            </Button>
          ))}
      </div>
      <TextField
        label={ui.model.search}
        hideLabel
        placeholder={ui.model.search}
        value={search}
        leading={<IconSearch size={16} />}
        onChange={event => setSearch(event.target.value)}
      />
      <VirtualList
        className="ap-model-list"
        items={shown}
        rowHeight={ROW_HEIGHT}
        height={520}
        label={section.label}
        getKey={model => model}
        selectedKey={current}
        onSelect={model => model !== current && void actions.changeModel(model)}
        renderItem={(model, state) => (
          <span className={cx('ap-model-row', state.selected && 'is-selected')}>
            <span className="il-num">{model}</span>
          </span>
        )}
        empty={<EmptyState icon={<IconSearch size={24} />} title={fmt(ui.model.noResults, `"${search.trim()}"`)} />}
      />
    </PaneFrame>
  );
}
