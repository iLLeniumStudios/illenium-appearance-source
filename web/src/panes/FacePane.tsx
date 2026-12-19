import type { PedFaceFeatures } from '@illenium-appearance/contract';
import { Plate } from '@illume';
import { useLocales } from '../locales/i18n';
import type { AppLocales } from '../locales/en';
import { useShell } from '../shell/context';
import { Range } from '../ui/Range';
import type { Section } from '../sections';
import { PaneFrame } from './Pane';
import { HeadTools } from './HeritagePane';

type Features = AppLocales['faceFeatures'];

/** Face features by region, top of the head down */
const REGIONS: { title: (f: Features) => string; features: [keyof PedFaceFeatures, (f: Features) => string][] }[] = [
  {
    title: f => f.eyebrows.title,
    features: [
      ['eyeBrownHigh', f => f.eyebrows.height],
      ['eyeBrownForward', f => f.eyebrows.depth],
    ],
  },
  {
    title: f => f.eyesAndMouth.title,
    features: [
      ['eyesOpening', f => f.eyesAndMouth.eyesOpening],
      ['lipsThickness', f => f.eyesAndMouth.lipsThickness],
    ],
  },
  {
    title: f => f.nose.title,
    features: [
      ['noseWidth', f => f.nose.width],
      ['nosePeakHigh', f => f.nose.peakHeight],
      ['nosePeakSize', f => f.nose.size],
      ['noseBoneHigh', f => f.nose.boneHeight],
      ['nosePeakLowering', f => f.nose.height],
      ['noseBoneTwist', f => f.nose.boneTwist],
    ],
  },
  {
    title: f => f.cheeks.title,
    features: [
      ['cheeksBoneHigh', f => f.cheeks.boneHeight],
      ['cheeksBoneWidth', f => f.cheeks.boneWidth],
      ['cheeksWidth', f => f.cheeks.width],
    ],
  },
  {
    title: f => f.jaw.title,
    features: [
      ['jawBoneWidth', f => f.jaw.width],
      ['jawBoneBackSize', f => f.jaw.size],
    ],
  },
  {
    title: f => f.chin.title,
    features: [
      ['chinBoneLowering', f => f.chin.lowering],
      ['chinBoneLenght', f => f.chin.length],
      ['chinBoneSize', f => f.chin.size],
      ['chinHole', f => f.chin.hole],
    ],
  },
  { title: f => f.neck.title, features: [['neckThickness', f => f.neck.thickness]] },
];

/** Every face feature as a centred slider, grouped by region */
export function FacePane({ section }: { section: Section }) {
  const { faceFeatures: strings } = useLocales();
  const { editor, actions } = useShell();
  return (
    <PaneFrame section={section} actions={<HeadTools />}>
      {REGIONS.map(region => (
        <Plate key={region.title(strings)} className="ap-group">
          <h3 className="il-label">{region.title(strings)}</h3>
          {region.features.map(([key, label]) => (
            <Range
              key={key}
              label={label(strings)}
              settings={editor.settings.faceFeatures[key]}
              value={editor.data.faceFeatures[key]}
              onChange={value => actions.changeFaceFeature(key, value)}
            />
          ))}
        </Plate>
      ))}
    </PaneFrame>
  );
}
