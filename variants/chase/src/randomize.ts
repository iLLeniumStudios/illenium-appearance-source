// Copied from the default variant (web/src/components/Appearance/randomize.ts): same random head within the settings.
import type {
  AppearanceSettings,
  PedAppearance,
  PedFaceFeatures,
  PedHair,
  PedHeadBlend,
  PedHeadOverlays,
  PedHeadOverlayValue,
} from '@illenium-appearance/contract';

type RandomizedAppearance = Pick<PedAppearance, 'headBlend' | 'faceFeatures' | 'headOverlays' | 'hair' | 'eyeColor'>;

interface OverlayProfile {
  // Probability that the overlay is visible at all
  chance: number;
  opacity: [number, number];
  gender?: 'male' | 'female';
  color?: 'hair' | 'random';
}

// Keeps random characters believable: facial hair only on male peds, make-up only on female peds, subtle skin details
const OVERLAY_PROFILES: Record<keyof PedHeadOverlays, OverlayProfile> = {
  blemishes: { chance: 0.3, opacity: [0.1, 0.5] },
  beard: { chance: 0.6, opacity: [0.6, 1], gender: 'male', color: 'hair' },
  eyebrows: { chance: 1, opacity: [0.6, 1], color: 'hair' },
  ageing: { chance: 0.3, opacity: [0.1, 0.4] },
  makeUp: { chance: 0.4, opacity: [0.3, 0.8], gender: 'female', color: 'random' },
  blush: { chance: 0.4, opacity: [0.1, 0.5], gender: 'female', color: 'random' },
  complexion: { chance: 0.3, opacity: [0.1, 0.5] },
  sunDamage: { chance: 0.2, opacity: [0.1, 0.4] },
  lipstick: { chance: 0.5, opacity: [0.3, 0.8], gender: 'female', color: 'random' },
  moleAndFreckles: { chance: 0.3, opacity: [0.1, 0.6] },
  chestHair: { chance: 0.4, opacity: [0.4, 1], gender: 'male', color: 'hair' },
  bodyBlemishes: { chance: 0.2, opacity: [0.1, 0.4] },
};

// Base game palette: hair colours 0-28 are natural shades, eye colours 0-8 natural irises
const NATURAL_HAIR_COLORS = 29;
const NATURAL_EYE_COLORS = 9;

const randomInt = (min: number, max: number): number => min + Math.floor(Math.random() * (max - min + 1));

// Random multiple of `factor` in [min, max], rounded to the factor's precision like the range inputs
const randomStep = (min: number, max: number, factor: number): number => {
  if (max <= min) return min;

  const decimals = (factor.toString().split('.')[1] ?? '').length;
  const steps = Math.floor((max - min) / factor + 1e-9);

  return Number((min + randomInt(0, steps) * factor).toFixed(decimals));
};

const randomAllowed = (min: number, max: number, blacklist: number[]): number | undefined => {
  const allowed: number[] = [];
  for (let value = min; value <= max; value++) {
    if (!blacklist.includes(value)) allowed.push(value);
  }

  return allowed.length > 0 ? allowed[randomInt(0, allowed.length - 1)] : undefined;
};

const randomHeadBlend = (current: PedHeadBlend, settings: AppearanceSettings['headBlend']): PedHeadBlend => ({
  ...current,
  shapeFirst: randomInt(settings.shapeFirst.min, settings.shapeFirst.max),
  shapeSecond: randomInt(settings.shapeSecond.min, settings.shapeSecond.max),
  skinFirst: randomInt(settings.skinFirst.min, settings.skinFirst.max),
  skinSecond: randomInt(settings.skinSecond.min, settings.skinSecond.max),
  shapeMix: randomStep(settings.shapeMix.min, settings.shapeMix.max, settings.shapeMix.factor),
  skinMix: randomStep(settings.skinMix.min, settings.skinMix.max, settings.skinMix.factor),
});

// Face features stay in the middle half of their range; the extremes look deformed
const randomFaceFeatures = (current: PedFaceFeatures, settings: AppearanceSettings['faceFeatures']): PedFaceFeatures => {
  const faceFeatures = { ...current };

  for (const key of Object.keys(current) as (keyof PedFaceFeatures)[]) {
    const setting = settings[key];
    if (!setting) continue;

    const center = (setting.min + setting.max) / 2;
    const spread = (setting.max - setting.min) / 4;
    faceFeatures[key] = randomStep(center - spread, center + spread, setting.factor);
  }

  return faceFeatures;
};

const randomHeadOverlays = (
  current: PedHeadOverlays,
  settings: AppearanceSettings['headOverlays'],
  isMale: boolean,
  hairColor: number,
): PedHeadOverlays => {
  const headOverlays = { ...current };

  for (const key of Object.keys(current) as (keyof PedHeadOverlays)[]) {
    const setting = settings[key];
    const profile = OVERLAY_PROFILES[key];
    if (!setting || !profile) continue;

    const overlay: PedHeadOverlayValue = { ...current[key] };
    const genderAllowed = !profile.gender || (profile.gender === 'male') === isMale;

    if (genderAllowed && Math.random() < profile.chance) {
      const minOpacity = Math.max(profile.opacity[0], setting.opacity.min);
      const maxOpacity = Math.min(profile.opacity[1], setting.opacity.max);

      overlay.style = randomInt(setting.style.min, setting.style.max);
      overlay.opacity = randomStep(minOpacity, maxOpacity, setting.opacity.factor);
    } else {
      overlay.opacity = setting.opacity.min;
    }

    const colors = setting.color?.items.length ?? 0;
    if (overlay.color !== undefined && colors > 0) {
      const color = profile.color === 'hair' ? Math.min(hairColor, colors - 1) : randomInt(0, colors - 1);
      overlay.color = color;
      overlay.secondColor = color;
    }

    headOverlays[key] = overlay;
  }

  return headOverlays;
};

const randomHair = (current: PedHair, settings: AppearanceSettings['hair']): PedHair => {
  const style = randomAllowed(settings.style.min, settings.style.max, settings.blacklist.drawables) ?? current.style;
  const colors = Math.min(settings.color.items.length, NATURAL_HAIR_COLORS);
  const highlights = Math.min(settings.highlight.items.length, NATURAL_HAIR_COLORS);
  const color = colors > 0 ? randomInt(0, colors - 1) : current.color;
  const highlight = highlights > 0 && Math.random() < 0.3 ? randomInt(0, highlights - 1) : color;

  // The texture blacklist belongs to the new style; the caller corrects it from the returned hair settings
  return { ...current, style, color, highlight, texture: 0 };
};

// Random head (inheritance, face, overlays, hair, eyes) within the current settings ranges and blacklists
export const randomizeAppearance = (
  data: PedAppearance,
  settings: AppearanceSettings,
  isMale: boolean,
): RandomizedAppearance => {
  const hair = randomHair(data.hair, settings.hair);
  const maxEyeColor = Math.max(settings.eyeColor.min, Math.min(settings.eyeColor.max, NATURAL_EYE_COLORS - 1));

  return {
    headBlend: randomHeadBlend(data.headBlend, settings.headBlend),
    faceFeatures: randomFaceFeatures(data.faceFeatures, settings.faceFeatures),
    headOverlays: randomHeadOverlays(data.headOverlays, settings.headOverlays, isMale, hair.color),
    hair,
    eyeColor: randomInt(settings.eyeColor.min, maxEyeColor),
  };
};
