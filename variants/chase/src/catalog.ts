import type {
  ComponentConfig,
  Locales,
  PedFaceFeatures,
  PedHeadBlend,
  PedHeadOverlays,
  PropConfig,
} from "@illenium-appearance/contract";

// Menu layout of the chase variant: tabs, the rail sections inside each tab and their Phosphor icons (src/icons)

export type TabId =
  | "ped"
  | "headBlend"
  | "faceFeatures"
  | "hair"
  | "headOverlays"
  | "components"
  | "props"
  | "tattoos";

export const TABS: TabId[] = [
  "ped",
  "headBlend",
  "faceFeatures",
  "hair",
  "headOverlays",
  "components",
  "props",
  "tattoos",
];

export function tabLabel(l: Locales, tab: TabId): string {
  return {
    ped: l.ped.title,
    headBlend: l.headBlend.title,
    faceFeatures: l.faceFeatures.title,
    hair: l.headOverlays.hair.title,
    headOverlays: l.headOverlays.title,
    components: l.components.title,
    props: l.props.title,
    tattoos: l.tattoos.title,
  }[tab];
}

interface Slot<Config> {
  id: number;
  config: Config;
  icon: string;
}

/** Clothing components in rail order; `config` is the CustomizationConfig.componentConfig switch and locale key */
export const COMPONENTS: (Slot<keyof ComponentConfig> & {
  label: keyof Locales["components"];
})[] = [
  { id: 11, config: "jackets", label: "jackets", icon: "t-shirt" },
  { id: 8, config: "shirts", label: "shirt", icon: "t-shirt" },
  { id: 3, config: "upperBody", label: "upperBody", icon: "hand" },
  { id: 4, config: "lowerBody", label: "lowerBody", icon: "pants" },
  { id: 6, config: "shoes", label: "shoes", icon: "sneaker" },
  { id: 1, config: "masks", label: "mask", icon: "mask-happy" },
  { id: 5, config: "bags", label: "bags", icon: "backpack" },
  { id: 7, config: "scarfAndChains", label: "scarfAndChains", icon: "diamond" },
  { id: 9, config: "bodyArmor", label: "bodyArmor", icon: "shield" },
  { id: 10, config: "decals", label: "decals", icon: "sticker" },
];

/** Component 7 (scarf and chains) holds the ankle tracker: locked while config.hasTracker */
export const TRACKER_COMPONENT = 7;

export const PROPS: (Slot<keyof PropConfig> & { label: keyof PropConfig })[] = [
  { id: 0, config: "hats", label: "hats", icon: "baseball-cap" },
  { id: 1, config: "glasses", label: "glasses", icon: "sunglasses" },
  { id: 2, config: "ear", label: "ear", icon: "diamond" },
  { id: 6, config: "watches", label: "watches", icon: "watch" },
  { id: 7, config: "bracelets", label: "bracelets", icon: "circle" },
];

export type BlendSection = "shape" | "skin" | "race";

/** Head blend sections: [first parent, second parent, mix] */
export const BLEND_KEYS: Record<BlendSection, [keyof PedHeadBlend, keyof PedHeadBlend, keyof PedHeadBlend]> = {
  shape: ["shapeFirst", "shapeSecond", "shapeMix"],
  skin: ["skinFirst", "skinSecond", "skinMix"],
  race: ["shapeThird", "skinThird", "thirdMix"],
};

export function blendLabels(l: Locales, section: BlendSection): [string, string, string, string] {
  if (section === "race") return [l.headBlend.race.title, l.headBlend.race.shape, l.headBlend.race.skin, l.headBlend.race.mix];
  const group = l.headBlend[section];
  return [group.title, group.firstOption, group.secondOption, group.mix];
}

export const BLEND_ICONS: Record<BlendSection, string> = { shape: "scan", skin: "dna", race: "users" };

type FeatureGroup = Exclude<keyof Locales["faceFeatures"], "title">;

/** Face feature sliders per group: [feature, locale key inside the group] */
export const FACE_FEATURES: { group: FeatureGroup; icon: string; items: [keyof PedFaceFeatures, string][] }[] = [
  {
    group: "nose",
    icon: "triangle",
    items: [
      ["noseWidth", "width"],
      ["nosePeakHigh", "height"],
      ["nosePeakSize", "size"],
      ["noseBoneHigh", "boneHeight"],
      ["nosePeakLowering", "peakHeight"],
      ["noseBoneTwist", "boneTwist"],
    ],
  },
  {
    group: "eyebrows",
    icon: "eye",
    items: [
      ["eyeBrownHigh", "height"],
      ["eyeBrownForward", "depth"],
    ],
  },
  {
    group: "cheeks",
    icon: "smiley",
    items: [
      ["cheeksBoneHigh", "boneHeight"],
      ["cheeksBoneWidth", "boneWidth"],
      ["cheeksWidth", "width"],
    ],
  },
  {
    group: "eyesAndMouth",
    icon: "lips",
    items: [
      ["eyesOpening", "eyesOpening"],
      ["lipsThickness", "lipsThickness"],
    ],
  },
  {
    group: "jaw",
    icon: "head-circuit",
    items: [
      ["jawBoneWidth", "width"],
      ["jawBoneBackSize", "size"],
    ],
  },
  {
    group: "chin",
    icon: "scan",
    items: [
      ["chinBoneLowering", "lowering"],
      ["chinBoneLenght", "length"],
      ["chinBoneSize", "size"],
      ["chinHole", "hole"],
    ],
  },
  { group: "neck", icon: "arrows-horizontal", items: [["neckThickness", "thickness"]] },
];

export function featureLabel(l: Locales, group: FeatureGroup, key: string): string {
  return (l.faceFeatures[group] as Record<string, string>)[key] ?? key;
}

/** Overlays of the hair tab (freemode peds); "hair" itself is the hair style */
export const HAIR_OVERLAYS: (keyof PedHeadOverlays)[] = ["eyebrows", "beard", "chestHair"];

/** Sections of the appearance tab: eye colour, then the overlays */
export const FACE_OVERLAYS: ("eyeColor" | keyof PedHeadOverlays)[] = [
  "eyeColor",
  "makeUp",
  "blush",
  "lipstick",
  "blemishes",
  "ageing",
  "complexion",
  "sunDamage",
  "moleAndFreckles",
  "bodyBlemishes",
];

export const OVERLAY_ICONS: Record<string, string> = {
  hair: "hair-dryer",
  eyebrows: "eye",
  beard: "user-focus",
  chestHair: "person",
  eyeColor: "eye",
  makeUp: "paint-brush",
  blush: "flower",
  lipstick: "lips",
  blemishes: "dots-nine",
  ageing: "clock",
  complexion: "user",
  sunDamage: "sun",
  moleAndFreckles: "dots-six",
  bodyBlemishes: "person",
};

/** Overlays with a second colour in the default variant */
export const SECOND_COLOR_OVERLAYS: (keyof PedHeadOverlays)[] = ["makeUp"];

/** Integers min..max without the blacklisted ones */
export function values(range: { min: number; max: number }, blacklist: number[] = []): number[] {
  const result: number[] = [];
  for (let value = range.min; value <= range.max; value++) {
    if (!blacklist.includes(value)) result.push(value);
  }
  return result;
}

/**
 * Texture blacklists depend on the drawable, so a texture forced by a drawable change can be blacklisted: the first
 * allowed texture instead (props report texture.min = -1, never a replacement)
 */
export function allowedTexture(
  texture: number,
  settings: { texture: { min: number; max: number }; blacklist: { textures: number[] } },
): number {
  const { textures } = settings.blacklist;
  if (!textures.includes(texture)) return texture;
  for (let allowed = Math.max(settings.texture.min, 0); allowed <= settings.texture.max; allowed++) {
    if (!textures.includes(allowed)) return allowed;
  }
  return texture;
}
