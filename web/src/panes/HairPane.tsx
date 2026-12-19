import { useSyncExternalStore } from 'react';
import { Plate } from '@illume';
import { fmt, useLocales } from '../locales/i18n';
import { allowedValues, isFreemode } from '../editor/appearance';
import { useFavourites } from '../editor/favourites';
import { FADE_ZONE } from '../editor/tattooList';
import { useShell, usePaneKeys } from '../shell/context';
import { ItemGrid } from '../ui/ItemGrid';
import { Stepper } from '../ui/Stepper';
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
  const fadeIndex = fades.findIndex(entry => entry.name === fade?.name);

  usePaneKeys(event => {
    if (event.key.toLowerCase() !== 'f') return false;
    toggle(hair.style);
    return true;
  });

  return (
    <PaneFrame section={section} meta={fmt(ui.grid.count, styles.length)}>
      <ItemGrid
        className="ap-grid--short"
        items={styles}
        value={hair.style}
        onSelect={style => void actions.changeHair({ style, texture: 0 })}
        label={headOverlays.hair.style}
        describe={style => fmt(ui.grid.item, style)}
        onVisible={values => thumbnails.ensureRange(HAIR, Math.min(...values), Math.max(...values))}
        renderTile={style => {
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
      <Plate className="ap-group">
        {textures.length > 1 && (
          <Stepper label={headOverlays.hair.texture} values={textures} value={hair.texture} onChange={texture => void actions.changeHair({ texture })} />
        )}
        {fades.length > 0 && (
          <Stepper
            label={headOverlays.hair.fade}
            values={fades.map((_, index) => index)}
            value={Math.max(0, fadeIndex)}
            format={index => fades[index]?.label ?? ui.appearance.fadeNone}
            onChange={index => void actions.changeFade({ ...fades[index] })}
          />
        )}
      </Plate>
    </PaneFrame>
  );
}
