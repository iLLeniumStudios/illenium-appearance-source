import { useState } from 'react';
import type { Tattoo } from '@illenium-appearance/contract';
import { Badge, Button, EmptyState, IconSearch, KeyCap, Plate, TextField, VirtualList, cx, useToast } from '@illume';
import { fmt, useLocales } from '../locales/i18n';
import { useShell } from '../shell/context';
import { tattooHashKey, type Section } from '../sections';
import { Range } from '../ui/Range';
import { IconNeedle } from '../icons';
import { PaneFrame } from './Pane';

const ROW_HEIGHT = 46;

/** One tattoo zone: designs for this character, a preview on the ped, the opacity and Apply */
export function ZonePane({ section, zone }: { section: Section; zone: string }) {
  const locales = useLocales();
  const { ui } = locales;
  const { editor, actions } = useShell();
  const toast = useToast();
  const hash = tattooHashKey(editor.data.model);
  const designs = (editor.settings.tattoos.items[zone] ?? []).filter(tattoo => tattoo[hash] !== '');
  const applied = editor.data.tattoos?.[zone] ?? [];
  const opacitySettings = editor.settings.tattoos.opacity;
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState<Tattoo>();
  const [opacity, setOpacity] = useState(opacitySettings.max);
  const [busy, setBusy] = useState(false);

  const query = search.trim().toLowerCase();
  const shown = query === '' ? designs : designs.filter(tattoo => `${tattoo.label} ${tattoo.collection}`.toLowerCase().includes(query));

  const choose = (tattoo: Tattoo) => {
    setChosen(tattoo);
    const existing = applied.find(entry => entry.name === tattoo.name);
    const nextOpacity = existing?.opacity ?? opacity;
    setOpacity(nextOpacity);
    actions.previewTattoo(tattoo, nextOpacity);
  };

  const apply = async (tattoo: Tattoo) => {
    setBusy(true);
    try {
      if (!(await actions.applyTattoo(tattoo, opacity))) toast.show({ kind: 'error', message: locales.editor.tattooDeclined });
    } finally {
      setBusy(false);
    }
  };

  return (
    <PaneFrame section={section} meta={fmt(ui.tattoos.appliedCount, applied.length)} fixed>
      <TextField
        label={ui.tattoos.search}
        hideLabel
        placeholder={ui.tattoos.search}
        value={search}
        leading={<IconSearch size={16} />}
        onChange={event => setSearch(event.target.value)}
      />
      <VirtualList
        className="ap-designs"
        items={shown}
        rowHeight={ROW_HEIGHT}
        height={430}
        label={section.label}
        getKey={tattoo => tattoo.name}
        selectedKey={chosen?.name ?? null}
        // Enter / click picks and previews a design; again on the picked one applies it
        onSelect={tattoo => (chosen?.name === tattoo.name ? void apply(tattoo) : choose(tattoo))}
        renderItem={(tattoo, state) => {
          const on = applied.find(entry => entry.name === tattoo.name);
          return (
            <span className={cx('ap-design', state.selected && 'is-selected')}>
              <IconNeedle size={16} />
              <span className="ap-design__text">
                <span className="ap-design__title">{tattoo.label}</span>
                <span className="ap-design__meta">{tattoo.collection}</span>
              </span>
              {on && <Badge tone="success">{`${ui.tattoos.applied} · ${Math.round((on.opacity ?? 1) * 100)}%`}</Badge>}
            </span>
          );
        }}
        empty={<EmptyState icon={<IconNeedle size={24} />} title={query ? fmt(ui.grid.noResults, `"${search.trim()}"`) : ui.tattoos.empty} />}
      />
      <Plate className="ap-group ap-apply">
        <Range
          label={locales.tattoos.opacity}
          settings={opacitySettings}
          value={opacity}
          onChange={value => {
            setOpacity(value);
            if (chosen) actions.previewTattoo(chosen, value);
          }}
        />
        <Button variant="primary" block disabled={!chosen} loading={busy} onClick={() => chosen && void apply(chosen)} iconEnd={<KeyCap>Enter</KeyCap>}>
          {chosen ? `${locales.tattoos.apply} · ${chosen.label}` : locales.tattoos.apply}
        </Button>
      </Plate>
    </PaneFrame>
  );
}
