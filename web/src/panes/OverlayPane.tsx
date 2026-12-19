import type { PedHeadOverlays } from '@illenium-appearance/contract';
import { Plate } from '@illume';
import { fmt, useLocales } from '../locales/i18n';
import { allowedValues } from '../editor/appearance';
import { useShell } from '../shell/context';
import { Stepper } from '../ui/Stepper';
import { Range } from '../ui/Range';
import { Swatches } from '../ui/Swatches';
import type { Section } from '../sections';
import { PaneFrame } from './Pane';

const OVERLAYS: Record<'facialHair' | 'skin' | 'makeup', (keyof PedHeadOverlays)[]> = {
  facialHair: ['beard', 'eyebrows', 'chestHair'],
  skin: ['complexion', 'blemishes', 'ageing', 'sunDamage', 'moleAndFreckles', 'bodyBlemishes'],
  makeup: ['makeUp', 'blush', 'lipstick'],
};

/** Head overlays of one kind (facial hair, skin, makeup): style, opacity and colour each; the eyes go with the skin */
export function OverlayPane({ section, kind }: { section: Section; kind: keyof typeof OVERLAYS }) {
  const { ui, headOverlays: strings } = useLocales();
  const { editor, actions } = useShell();
  return (
    <PaneFrame section={section}>
      {OVERLAYS[kind].map(key => {
        const settings = editor.settings.headOverlays[key];
        const value = editor.data.headOverlays[key];
        const colours = settings.color?.items ?? [];
        return (
          <Plate key={key} className="ap-group">
            <h3 className="il-label">{strings[key]}</h3>
            <Stepper
              label={strings.style}
              values={allowedValues(settings.style.min, settings.style.max)}
              value={value.style}
              onChange={style => actions.changeHeadOverlay(key, { style })}
            />
            <Range label={strings.opacity} settings={settings.opacity} value={value.opacity} onChange={opacity => actions.changeHeadOverlay(key, { opacity })} />
            {colours.length > 0 && (
              <Swatches
                label={`${strings[key]} · ${strings.color}`}
                columns={16}
                items={colours.map(rgb => ({ rgb }))}
                value={value.color ?? 0}
                onChange={color => actions.changeHeadOverlay(key, { color })}
                describe={index => fmt(ui.grid.item, index)}
              />
            )}
          </Plate>
        );
      })}
      {kind === 'skin' && (
        <Plate className="ap-group">
          <h3 className="il-label">{ui.appearance.eyes}</h3>
          <Stepper
            label={strings.eyeColor}
            values={allowedValues(editor.settings.eyeColor.min, editor.settings.eyeColor.max)}
            value={editor.data.eyeColor}
            onChange={eyeColor => actions.changeEyeColor(eyeColor)}
          />
        </Plate>
      )}
    </PaneFrame>
  );
}
