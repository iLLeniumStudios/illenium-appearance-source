import { useState } from 'react';
import type { PedHeadBlend } from '@illenium-appearance/contract';
import { IconButton, Toggle } from '@illume';
import { useLocales } from '../locales/i18n';
import { allowedValues, isFreemode } from '../editor/appearance';
import { useFavourites } from '../editor/favourites';
import { IconDice, IconImport, IconLink, IconStar } from '../icons';
import type { FaceRegion } from '../sections';
import { Range } from '../ui/Range';
import { Stepper } from '../ui/Stepper';
import { useRoom } from './context';
import { FaceCodeDialog } from './FaceCodeDialog';
import { Panel } from './Panel';
import { Quiet } from './parts';
import { parentName } from './parents';

/** Randomize and face codes: offered where the whole head is editable (new characters, the ped menu) */
function HeadTools() {
  const locales = useLocales();
  const { editor, actions, has } = useRoom();
  const [dialog, setDialog] = useState<'export' | 'import'>();
  const { config, data } = editor;
  const freemode = isFreemode(data.model);
  const randomize = has('randomize') && freemode && config.headBlend && config.faceFeatures && config.headOverlays;
  const codes = has('faceImportExport') && freemode && config.headBlend && config.faceFeatures;
  return (
    <div className="rm-panel__tools">
      {randomize && (
        <Quiet label={locales.randomize} onClick={() => void actions.randomize()}>
          <IconDice size={20} />
        </Quiet>
      )}
      {codes && (
        <>
          <Quiet label={locales.faceCode.export} onClick={() => setDialog('export')}>
            <IconLink size={18} />
          </Quiet>
          <Quiet label={locales.faceCode.import} onClick={() => setDialog('import')}>
            <IconImport size={18} />
          </Quiet>
        </>
      )}
      {dialog && <FaceCodeDialog mode={dialog} onClose={() => setDialog(undefined)} />}
    </div>
  );
}

/** One region of the face: its sliders */
export function RegionPanel({ title, region }: { title: string; region: FaceRegion }) {
  const { faceFeatures } = useLocales();
  const { editor, actions } = useRoom();
  return (
    <Panel title={title} tools={<HeadTools />}>
      {region.features.map(([key, label]) => (
        <Range
          key={key}
          label={label(faceFeatures)}
          settings={editor.settings.faceFeatures[key]}
          value={editor.data.faceFeatures[key]}
          onChange={value => actions.changeFaceFeature(key, value)}
        />
      ))}
    </Panel>
  );
}

type ParentSlot = 'First' | 'Second' | 'Third';

/**
 * Face changes that keep skin linked: while `linked`, the skin parent follows the face parent (the 6.x creator's
 * separate inputs, made quick for the usual case). Picking a skin parent of its own unlinks.
 */
export function parentChange(slot: ParentSlot, face: number, linked: boolean): Partial<PedHeadBlend> {
  return linked ? { [`shape${slot}`]: face, [`skin${slot}`]: face } : { [`shape${slot}`]: face };
}

/** Parents (face and skin parent each, skin linked to the face until picked apart), resemblance, skin tone, third parent */
export function ParentsPanel({ title }: { title: string }) {
  const { ui, headBlend: strings } = useLocales();
  const { editor, actions } = useRoom();
  const settings = editor.settings.headBlend;
  const blend = editor.data.headBlend;
  const { favourites, toggle } = useFavourites(`${editor.data.model}:parents`);
  const [linked, setLinked] = useState(
    () =>
      blend.shapeFirst === blend.skinFirst &&
      blend.shapeSecond === blend.skinSecond &&
      blend.shapeThird === blend.skinThird,
  );
  const relink = (next: boolean) => {
    setLinked(next);
    // Linking again puts each skin back on its face
    if (next)
      actions.changeHeadBlend({
        skinFirst: blend.shapeFirst,
        skinSecond: blend.shapeSecond,
        skinThird: blend.shapeThird,
      });
  };

  const face = (slot: ParentSlot, label: string) => {
    const { min, max } = settings[`shape${slot}`];
    const values = allowedValues(min, max);
    const value = blend[`shape${slot}`];
    const starred = favourites.includes(value);
    return (
      <Stepper
        label={label}
        values={[
          ...favourites.filter(entry => values.includes(entry)),
          ...values.filter(entry => !favourites.includes(entry)),
        ]}
        value={value}
        format={parentName}
        onChange={next => actions.changeHeadBlend(parentChange(slot, next, linked))}
        trailing={
          <IconButton
            size="sm"
            label={starred ? ui.grid.unfavourite : ui.grid.favourite}
            aria-pressed={starred}
            icon={<IconStar size={16} filled={starred} />}
            onClick={() => toggle(value)}
          />
        }
      />
    );
  };
  const skin = (slot: ParentSlot, label: string) =>
    !linked && (
      <Stepper
        label={label}
        values={allowedValues(settings[`skin${slot}`].min, settings[`skin${slot}`].max)}
        value={blend[`skin${slot}`]}
        format={parentName}
        onChange={next => actions.changeHeadBlend({ [`skin${slot}`]: next })}
      />
    );

  return (
    <Panel title={title} tools={<HeadTools />}>
      {face('First', strings.shape.firstOption)}
      {skin('First', ui.heritage.skin)}
      {face('Second', strings.shape.secondOption)}
      {skin('Second', ui.heritage.skin)}
      <Range
        label={ui.heritage.resemblance}
        settings={settings.shapeMix}
        value={blend.shapeMix}
        ends={[strings.shape.firstOption, strings.shape.secondOption]}
        onChange={shapeMix => actions.changeHeadBlend({ shapeMix })}
      />
      <Range
        label={ui.heritage.skinTone}
        settings={settings.skinMix}
        value={blend.skinMix}
        ends={[strings.skin.firstOption, strings.skin.secondOption]}
        onChange={skinMix => actions.changeHeadBlend({ skinMix })}
      />
      <Toggle label={ui.heritage.linked} checked={linked} onChange={relink} />
      <h3>{ui.heritage.third}</h3>
      {face('Third', strings.race.shape)}
      {skin('Third', strings.race.skin)}
      <Range
        label={strings.race.mix}
        settings={settings.thirdMix}
        value={blend.thirdMix}
        onChange={thirdMix => actions.changeHeadBlend({ thirdMix })}
      />
    </Panel>
  );
}
