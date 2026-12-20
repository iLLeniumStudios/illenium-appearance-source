import { useState } from 'react';
import type { PedHeadBlend } from '@illenium-appearance/contract';
import { Button, IconButton, Plate, Toggle } from '@illume';
import { useLocales } from '../locales/i18n';
import { allowedValues, isFreemode } from '../editor/appearance';
import { useFavourites } from '../editor/favourites';
import { useShell } from '../shell/context';
import { Stepper } from '../ui/Stepper';
import { Range } from '../ui/Range';
import { IconDice, IconImport, IconLink, IconStar } from '../icons';
import type { Section } from '../sections';
import { PaneFrame } from './Pane';
import { parentName } from './parents';
import { FaceCodeDialog } from './FaceCodeDialog';

/** Randomize and face codes: offered where the whole head is editable (new characters, the ped menu) */
export function HeadTools() {
  const locales = useLocales();
  const { editor, actions, has } = useShell();
  const [dialog, setDialog] = useState<'export' | 'import'>();
  const { config, data } = editor;
  const freemode = isFreemode(data.model);
  const randomize = has('randomize') && freemode && config.headBlend && config.faceFeatures && config.headOverlays;
  const codes = has('faceImportExport') && freemode && config.headBlend && config.faceFeatures;
  return (
    <>
      {randomize && (
        <Button size="sm" icon={<IconDice size={15} />} onClick={() => void actions.randomize()}>
          {locales.randomize}
        </Button>
      )}
      {codes && (
        <>
          <IconButton size="sm" variant="secondary" label={locales.faceCode.export} icon={<IconLink size={15} />} onClick={() => setDialog('export')} />
          <IconButton size="sm" variant="secondary" label={locales.faceCode.import} icon={<IconImport size={15} />} onClick={() => setDialog('import')} />
        </>
      )}
      {dialog && <FaceCodeDialog mode={dialog} onClose={() => setDialog(undefined)} />}
    </>
  );
}

/**
 * Face changes that keep skin linked: while `linked`, the skin parent follows the face parent (the 6.x creator's
 * separate inputs, made quick for the usual case). Picking a skin parent of its own unlinks.
 */
export function parentChange(slot: 'First' | 'Second' | 'Third', face: number, linked: boolean): Partial<PedHeadBlend> {
  return linked ? { [`shape${slot}`]: face, [`skin${slot}`]: face } : { [`shape${slot}`]: face };
}

/** Parents (face and skin parent each, skin linked to the face until picked apart), resemblance, skin tone, third parent */
export function HeritagePane({ section }: { section: Section }) {
  const locales = useLocales();
  const { ui, headBlend: strings } = locales;
  const { editor, actions } = useShell();
  const settings = editor.settings.headBlend;
  const blend = editor.data.headBlend;
  const { favourites, toggle } = useFavourites(`${editor.data.model}:parents`);
  const faces = allowedValues(settings.shapeFirst.min, settings.shapeFirst.max);
  const favouriteFirst = [...favourites.filter(face => faces.includes(face)), ...faces.filter(face => !favourites.includes(face))];
  const skins = allowedValues(settings.skinFirst.min, settings.skinFirst.max);
  const [linked, setLinked] = useState(
    () => blend.shapeFirst === blend.skinFirst && blend.shapeSecond === blend.skinSecond && blend.shapeThird === blend.skinThird,
  );
  const changeFace = (slot: 'First' | 'Second' | 'Third', face: number) => actions.changeHeadBlend(parentChange(slot, face, linked));
  const changeSkin = (slot: 'First' | 'Second' | 'Third', skin: number) => {
    setLinked(false);
    actions.changeHeadBlend({ [`skin${slot}`]: skin });
  };
  const relink = (next: boolean) => {
    setLinked(next);
    // Linking again puts each skin back on its face
    if (next) actions.changeHeadBlend({ skinFirst: blend.shapeFirst, skinSecond: blend.shapeSecond, skinThird: blend.shapeThird });
  };

  const star = (face: number) => (
    <IconButton
      size="sm"
      label={favourites.includes(face) ? ui.grid.unfavourite : ui.grid.favourite}
      aria-pressed={favourites.includes(face)}
      icon={<IconStar size={14} filled={favourites.includes(face)} />}
      onClick={() => toggle(face)}
    />
  );

  return (
    <PaneFrame section={section} actions={<HeadTools />}>
      <Plate className="ap-group">
        <h3 className="il-label">{ui.heritage.parents}</h3>
        <Toggle label={ui.heritage.linked} checked={linked} onChange={relink} />
        <h4 className="ap-subhead">{strings.shape.firstOption}</h4>
        <Stepper
          label={ui.heritage.face}
          values={favouriteFirst}
          value={blend.shapeFirst}
          format={parentName}
          onChange={face => changeFace('First', face)}
          trailing={star(blend.shapeFirst)}
        />
        <Stepper label={ui.heritage.skin} values={skins} value={blend.skinFirst} format={parentName} onChange={skin => changeSkin('First', skin)} />
        <h4 className="ap-subhead">{strings.shape.secondOption}</h4>
        <Stepper
          label={ui.heritage.face}
          values={favouriteFirst}
          value={blend.shapeSecond}
          format={parentName}
          onChange={face => changeFace('Second', face)}
          trailing={star(blend.shapeSecond)}
        />
        <Stepper label={ui.heritage.skin} values={skins} value={blend.skinSecond} format={parentName} onChange={skin => changeSkin('Second', skin)} />
      </Plate>
      <Plate className="ap-group">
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
      </Plate>
      <Plate className="ap-group">
        <h3 className="il-label">{ui.heritage.third}</h3>
        <p className="ap-hint">{ui.heritage.thirdHint}</p>
        <Stepper
          label={strings.race.shape}
          values={allowedValues(settings.shapeThird.min, settings.shapeThird.max)}
          value={blend.shapeThird}
          format={parentName}
          onChange={face => changeFace('Third', face)}
        />
        <Stepper
          label={strings.race.skin}
          values={allowedValues(settings.skinThird.min, settings.skinThird.max)}
          value={blend.skinThird}
          format={parentName}
          onChange={skin => changeSkin('Third', skin)}
        />
        <Range
          label={strings.race.mix}
          settings={settings.thirdMix}
          value={blend.thirdMix}
          onChange={thirdMix => actions.changeHeadBlend({ thirdMix })}
        />
      </Plate>
    </PaneFrame>
  );
}
