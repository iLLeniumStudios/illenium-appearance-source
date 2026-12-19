import { useState } from 'react';
import { Button, IconButton, Plate } from '@illume';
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

/** Parents (face and skin together), resemblance, skin tone and the optional third parent */
export function HeritagePane({ section }: { section: Section }) {
  const locales = useLocales();
  const { ui, headBlend: strings } = locales;
  const { editor, actions } = useShell();
  const settings = editor.settings.headBlend;
  const blend = editor.data.headBlend;
  const { favourites, toggle } = useFavourites(`${editor.data.model}:parents`);
  const faces = allowedValues(settings.shapeFirst.min, settings.shapeFirst.max);
  const favouriteFirst = [...favourites.filter(face => faces.includes(face)), ...faces.filter(face => !favourites.includes(face))];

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
        <Stepper
          label={strings.shape.firstOption}
          values={favouriteFirst}
          value={blend.shapeFirst}
          format={parentName}
          onChange={face => actions.changeHeadBlend({ shapeFirst: face, skinFirst: face })}
          trailing={star(blend.shapeFirst)}
        />
        <Stepper
          label={strings.shape.secondOption}
          values={favouriteFirst}
          value={blend.shapeSecond}
          format={parentName}
          onChange={face => actions.changeHeadBlend({ shapeSecond: face, skinSecond: face })}
          trailing={star(blend.shapeSecond)}
        />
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
          onChange={face => actions.changeHeadBlend({ shapeThird: face, skinThird: face })}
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
