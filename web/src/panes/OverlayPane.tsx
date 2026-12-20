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
import { eyeColorName } from './eyes';

const OVERLAYS: Record<'facialHair' | 'skin' | 'makeup', (keyof PedHeadOverlays)[]> = {
  facialHair: ['beard', 'eyebrows', 'chestHair'],
  skin: ['complexion', 'blemishes', 'ageing', 'sunDamage', 'moleAndFreckles', 'bodyBlemishes', 'addBodyBlemishes'],
  makeup: ['makeUp', 'blush', 'lipstick'],
};

/** Head overlays of one kind (facial hair, skin, makeup): style, opacity and colour each; the eyes go with the skin */
export function OverlayPane({ section, kind }: { section: Section; kind: keyof typeof OVERLAYS }) {
  const { ui, headOverlays: strings } = useLocales();
  const { editor, actions } = useShell();
  const eyeColours = allowedValues(editor.settings.eyeColor.min, editor.settings.eyeColor.max);
  return (
    <PaneFrame section={section}>
      {OVERLAYS[kind].map(key => {
        const settings = editor.settings.headOverlays[key];
        // Overlay 12 comes with Lua 7.0; looks saved before it have no value yet
        if (!settings) return null;
        const value = editor.data.headOverlays[key] ?? { style: 0, opacity: 0 };
        const colours = settings.color?.items ?? [];
        return (
          <Plate key={key} className="ap-group">
            <h3 className="il-label">{strings[key] ?? key}</h3>
            <Stepper
              label={strings.style}
              values={allowedValues(settings.style.min, settings.style.max)}
              value={value.style}
              onChange={style => actions.changeHeadOverlay(key, { style })}
            />
            <Range label={strings.opacity} settings={settings.opacity} value={value.opacity} onChange={opacity => actions.changeHeadOverlay(key, { opacity })} />
            {colours.length > 0 && (
              <Swatches
                label={`${strings[key] ?? key} · ${strings.color}`}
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
          <Swatches
            className="ap-swatches--names"
            label={strings.eyeColor}
            columns={2}
            items={eyeColours.map(index => ({ content: <span className="ap-swatch__name">{eyeColorName(index)}</span> }))}
            value={eyeColours.indexOf(editor.data.eyeColor)}
            onChange={index => actions.changeEyeColor(eyeColours[index])}
            describe={index => eyeColorName(eyeColours[index])}
          />
        </Plate>
      )}
    </PaneFrame>
  );
}
