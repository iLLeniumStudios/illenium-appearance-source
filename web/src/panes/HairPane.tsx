import { useSyncExternalStore } from 'react';
import { Plate } from '@illume';
import { fmt, useLocales } from '../locales/i18n';
import { allowedValues, isFreemode } from '../editor/appearance';
import { useFavourites } from '../editor/favourites';
import { FADE_ZONE } from '../editor/tattooList';
import { useShell, usePaneKeys } from '../shell/context';
import { ItemGrid } from '../ui/ItemGrid';
import { Stepper } from '../ui/Stepper';
import { PieceStepper } from '../ui/PieceStepper';
import { GridModeToggle, NumberChip, NUMBER_COLUMNS, NUMBER_ROW_HEIGHT } from '../ui/NumberChip';
import { useGridMode } from '../editor/gridMode';
import { Swatches } from '../ui/Swatches';
import { IconStar } from '../icons';
import type { Section } from '../sections';
import { PaneFrame } from './Pane';

const HAIR = { kind: 'component', id: 2 } as const;

/** Hair style grid, colour and highlight palettes, style texture and the barber's fade */
export function HairPane({ section }: { section: Section }) {
  const locales = useLocales();
  const { ui, headOverlays } = locales;
  const { editor, actions, thumbnails } = useShell();
  useSyncExternalStore(thumbnails.subscribe, thumbnails.getVersion);
  const settings = editor.settings.hair;
  const hair = editor.data.hair;
  const { favourites, toggle } = useFavourites(`${editor.data.model}:hair`);
  const styles = allowedValues(settings.style.min, settings.style.max, settings.blacklist.drawables);
  const textures = allowedValues(Math.max(0, settings.texture.min), settings.texture.max, settings.blacklist.textures);
  const fades = isFreemode(editor.data.model) && !editor.config.automaticFade ? (editor.settings.tattoos.items[FADE_ZONE] ?? []) : [];
  const fade = editor.data.tattoos?.[FADE_ZONE]?.[0];
  // -1: "No fade"
  const fadeIndex = fades.findIndex(entry => entry.name === fade?.name);
  const initialStyle = editor.initial.hair.style;
  const { mode, setMode } = useGridMode(thumbnails.enabled);
  const numbers = mode === 'numbers';

  usePaneKeys(event => {
    if (event.key.toLowerCase() !== 'f') return false;
    toggle(hair.style);
    return true;
  });

  return (
    <PaneFrame section={section} meta={fmt(ui.grid.count, styles.length)} actions={<GridModeToggle mode={mode} onChange={setMode} />}>
      {numbers && (
        <div className="ap-numbers il-plate">
          <PieceStepper label={headOverlays.hair.style} values={styles} value={hair.style} onChange={style => void actions.changeHair({ style, texture: 0 })} />
          {textures.length > 1 && (
            <Stepper
              className="ap-numbers__colour"
              label={headOverlays.hair.texture}
              values={textures}
              value={hair.texture}
              format={texture => String(texture + 1)}
              onChange={texture => void actions.changeHair({ texture })}
            />
          )}
        </div>
      )}
      <ItemGrid
        className={numbers ? 'ap-grid--short ap-grid--numbers' : 'ap-grid--short'}
        columns={numbers ? NUMBER_COLUMNS : undefined}
        rowHeight={numbers ? NUMBER_ROW_HEIGHT : undefined}
        items={styles}
        value={hair.style}
        onSelect={style => void actions.changeHair({ style, texture: 0 })}
        label={headOverlays.hair.style}
        describe={style => fmt(ui.grid.item, style)}
        onVisible={values => thumbnails.ensureRange(HAIR, Math.min(...values), Math.max(...values))}
        renderTile={style => {
          if (numbers) return <NumberChip label={String(style)} wearing={style === initialStyle} favourite={favourites.includes(style)} />;
          const url = thumbnails.url(HAIR, style);
          return (
            <>
              <span className="ap-tile__art">
                {url ? <img src={url} alt="" loading="lazy" onError={() => thumbnails.markFailed(url)} /> : <span className="ap-tile__num">{style}</span>}
              </span>
              {favourites.includes(style) && <IconStar size={13} filled className="ap-tile__fav" />}
              <span className="ap-tile__meta">
                <span className="ap-tile__id il-num">#{style}</span>
              </span>
            </>
          );
        }}
      />
      <Plate className="ap-group">
        <h3 className="il-label">{headOverlays.hair.color}</h3>
        <Swatches
          label={headOverlays.hair.color}
          columns={16}
          items={settings.color.items.map(rgb => ({ rgb }))}
          value={hair.color}
          onChange={color => void actions.changeHair({ color })}
          describe={index => fmt(ui.grid.item, index)}
        />
        <h3 className="il-label">{headOverlays.hair.highlight}</h3>
        <Swatches
          label={headOverlays.hair.highlight}
          columns={16}
          items={settings.highlight.items.map(rgb => ({ rgb }))}
          value={hair.highlight}
          onChange={highlight => void actions.changeHair({ highlight })}
          describe={index => fmt(ui.grid.item, index)}
        />
      </Plate>
      {((!numbers && textures.length > 1) || fades.length > 0) && (
      <Plate className="ap-group">
        {!numbers && textures.length > 1 && (
          <Stepper label={headOverlays.hair.texture} values={textures} value={hair.texture} onChange={texture => void actions.changeHair({ texture })} />
        )}
        {fades.length > 0 && (
          <Stepper
            label={headOverlays.hair.fade}
            values={[-1, ...fades.map((_, index) => index)]}
            value={fadeIndex}
            format={index => fades[index]?.label ?? ui.appearance.fadeNone}
            onChange={index => void actions.changeFade(index < 0 ? undefined : { ...fades[index] })}
          />
        )}
      </Plate>
      )}
    </PaneFrame>
  );
}
