// Appearance data and settings exchanged over NUI (shapes produced by illenium-appearance/game/customization.lua)

import type { ClothingItemsSettings } from "./clothingItems";
import type { ThumbnailSettings } from "./thumbnails";

export interface PedHeadBlend {
  shapeFirst: number;
  shapeSecond: number;
  shapeThird: number;
  skinFirst: number;
  skinSecond: number;
  skinThird: number;
  shapeMix: number;
  skinMix: number;
  thirdMix: number;
}

export interface PedFaceFeatures {
  noseWidth: number;
  nosePeakHigh: number;
  nosePeakSize: number;
  noseBoneHigh: number;
  nosePeakLowering: number;
  noseBoneTwist: number;
  eyeBrownHigh: number;
  eyeBrownForward: number;
  cheeksBoneHigh: number;
  cheeksBoneWidth: number;
  cheeksWidth: number;
  eyesOpening: number;
  lipsThickness: number;
  jawBoneWidth: number;
  jawBoneBackSize: number;
  chinBoneLowering: number;
  chinBoneLenght: number;
  chinBoneSize: number;
  chinHole: number;
  neckThickness: number;
}

export interface PedHeadOverlayValue {
  style: number;
  opacity: number;
  color?: number;
  secondColor?: number;
}

export interface PedHeadOverlays {
  blemishes: PedHeadOverlayValue;
  beard: PedHeadOverlayValue;
  eyebrows: PedHeadOverlayValue;
  ageing: PedHeadOverlayValue;
  makeUp: PedHeadOverlayValue;
  blush: PedHeadOverlayValue;
  complexion: PedHeadOverlayValue;
  sunDamage: PedHeadOverlayValue;
  lipstick: PedHeadOverlayValue;
  moleAndFreckles: PedHeadOverlayValue;
  chestHair: PedHeadOverlayValue;
  bodyBlemishes: PedHeadOverlayValue;
  /** Overlay 12 ("add body blemishes"); absent from looks saved before 7.0 */
  addBodyBlemishes?: PedHeadOverlayValue;
}

export interface PedHair {
  collection?: string;
  localIndex?: number;
  collectionDrawable?: number;
  style: number;
  color: number;
  highlight: number;
  texture: number;
}

export interface PedComponent {
  component_id: number;
  drawable: number;
  texture: number;
  collection?: string;
  localIndex?: number;
  collectionDrawable?: number;
}

export interface PedProp {
  prop_id: number;
  drawable: number;
  texture: number;
  collection?: string;
  localIndex?: number;
  collectionDrawable?: number;
}

export interface PedAppearance {
  model: string;
  components: PedComponent[];
  props: PedProp[];
  headBlend: PedHeadBlend;
  faceFeatures: PedFaceFeatures;
  headOverlays: PedHeadOverlays;
  hair: PedHair;
  eyeColor: number;
  tattoos: TattooList;
}

export interface PedSettings {
  model: {
    items: string[];
  };
}

export interface ComponentSettings {
  component_id: number;
  drawable: {
    min: number;
    max: number;
  };
  texture: {
    min: number;
    max: number;
  };
  blacklist: BlacklistSettings;
}

// Other components the game changed along with this one (e.g. arms matching a new jacket)
export interface LinkedComponent {
  component: PedComponent;
  settings: ComponentSettings;
}

export interface ChangeComponentResult extends ComponentSettings {
  linkedComponents?: LinkedComponent[];
}

export interface ClothingGroupSettings {
  id: number;
  label: string;
  component_id?: number;
  prop_id?: number;
  drawables: number[];
}

export interface BlacklistSettings {
  drawables: number[];
  textures: number[];
}

export interface PropSettings {
  prop_id: number;
  drawable: {
    min: number;
    max: number;
  };
  texture: {
    min: number;
    max: number;
  };
  blacklist: BlacklistSettings;
}

export interface HeadBlendSettings {
  shapeFirst: {
    min: number;
    max: number;
  };
  shapeSecond: {
    min: number;
    max: number;
  };
  shapeThird: {
    min: number;
    max: number;
  };
  skinFirst: {
    min: number;
    max: number;
  };
  skinSecond: {
    min: number;
    max: number;
  };
  skinThird: {
    min: number;
    max: number;
  };
  shapeMix: {
    min: number;
    max: number;
    factor: number;
  };
  skinMix: {
    min: number;
    max: number;
    factor: number;
  };
  thirdMix: {
    min: number;
    max: number;
    factor: number;
  };
}

type FaceFeaturesSettingsKey = keyof PedFaceFeatures;

type FaceFeaturesSettingsValue = { min: number; max: number; factor: number };

export type FaceFeaturesSettings = Record<
  FaceFeaturesSettingsKey,
  FaceFeaturesSettingsValue
>;

type HeadOverlaysSettingsKey = keyof PedHeadOverlays;

type HeadOverlaysSettingsValue = {
  style: {
    min: number;
    max: number;
  };
  opacity: {
    min: number;
    max: number;
    factor: number;
  };
  color?: {
    items: number[][];
  };
};

export type HeadOverlaysSettings = Record<
  HeadOverlaysSettingsKey,
  HeadOverlaysSettingsValue
>;

export interface HairSettings {
  style: {
    min: number;
    max: number;
  };
  color: {
    items: number[][];
  };
  highlight: {
    items: number[][];
  };
  texture: {
    min: number;
    max: number;
  };
  blacklist: BlacklistSettings;
}

export interface EyeColorSettings {
  min: number;
  max: number;
}

export interface AppearanceSettings {
  ped: PedSettings;
  components: ComponentSettings[];
  props: PropSettings[];
  headBlend: HeadBlendSettings;
  faceFeatures: FaceFeaturesSettings;
  headOverlays: HeadOverlaysSettings;
  hair: HairSettings;
  eyeColor: EyeColorSettings;
  tattoos: TattoosSettings;
  clothingGroups?: ClothingGroupSettings[];
  /** Clothing image URL templates for this ped (feature `thumbnails`); absent when there are none */
  thumbnails?: ThumbnailSettings;
  /** Owned pieces and prices (feature `clothingItems`); absent when off or the model has no clothing items */
  clothingItems?: ClothingItemsSettings;
}

export interface CustomizationConfig {
  ped: boolean;
  headBlend: boolean;
  faceFeatures: boolean;
  headOverlays: boolean;
  components: boolean;
  componentConfig: ComponentConfig;
  props: boolean;
  propConfig: PropConfig;
  tattoos: boolean;
  enableExit: boolean;
  hasTracker: boolean;
  automaticFade: boolean;
  /** Character creation: offer the starter outfits (feature `starterOutfits`) */
  starterOutfits?: boolean;
}

export interface ComponentConfig {
  masks: boolean;
  upperBody: boolean;
  lowerBody: boolean;
  bags: boolean;
  shoes: boolean;
  scarfAndChains: boolean;
  shirts: boolean;
  bodyArmor: boolean;
  decals: boolean;
  jackets: boolean;
}

export interface PropConfig {
  hats: boolean;
  glasses: boolean;
  ear: boolean;
  watches: boolean;
  bracelets: boolean;
}

export interface Tattoo {
  name: string;
  label: string;
  hashMale: string;
  hashFemale: string;
  zone: string;
  collection: string;
  opacity: number;
}

export interface TattooList {
  [key: string]: Tattoo[];
}

export interface TattoosSettings {
  items: TattooList;
  opacity: {
    min: number;
    max: number;
    factor: number;
  };
}
