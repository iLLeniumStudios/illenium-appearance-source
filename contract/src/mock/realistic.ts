// The captured settings carry placeholder ranges (every slot 0-255, three colours) and older slider bounds. These give
// the mock the shapes a freemode ped has in game (game/customization.lua): slot sizes, 64-colour palettes, game-value
// ranges for sliders, and sample tattoos, so screens look like a real visit.
import type { AppearanceSettings, CustomizationConfig, PedAppearance, Tattoo } from "../appearance";
import type { EditorMenu } from "../api2";

const COMPONENT_SIZES: Record<number, [number, number]> = {
  0: [45, 0], 1: [220, 24], 2: [80, 4], 3: [200, 4], 4: [150, 15], 5: [110, 9], 6: [110, 15],
  7: [160, 6], 8: [190, 12], 9: [60, 4], 10: [140, 8], 11: [410, 20],
};
const PROP_SIZES: Record<number, [number, number]> = { 0: [190, 9], 1: [50, 9], 2: [40, 3], 6: [45, 5], 7: [15, 3] };

/** A 64-colour palette like the game's: natural shades first, then dyes */
function palette(natural: [number, number, number][]): number[][] {
  const colours: number[][] = [];
  for (let i = 0; i < 64; i++) {
    if (i < natural.length * 4) {
      const [r, g, b] = natural[Math.floor(i / 4)];
      const shade = 1 - (i % 4) * 0.12;
      colours.push([Math.round(r * shade), Math.round(g * shade), Math.round(b * shade)]);
    } else {
      const hue = ((i - natural.length * 4) / (64 - natural.length * 4)) * 360;
      const c = 0.7, x = c * (1 - Math.abs(((hue / 60) % 2) - 1)), m = 0.15;
      const [r, g, b] = hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x] : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x];
      colours.push([r, g, b].map((v) => Math.round((v + m) * 255)));
    }
  }
  return colours;
}

const HAIR_PALETTE = palette([
  [28, 24, 22], [52, 38, 30], [78, 54, 38], [104, 72, 46], [132, 96, 62], [168, 126, 82], [206, 170, 116], [226, 200, 150], [146, 64, 38],
]);
const MAKEUP_PALETTE = palette([[150, 40, 60], [190, 70, 90], [120, 30, 40], [210, 120, 130], [90, 40, 60], [170, 90, 60]]);

const SAMPLE_TATTOOS: Record<string, string[]> = {
  ZONE_HEAD: ["Teardrop", "Star Cheek", "Neck Script", "Skull Temple"],
  ZONE_TORSO: ["Tribal Sun", "Koi Fish", "Ship Wheel", "Eagle Chest", "Roses", "Lion", "Compass", "Hourglass", "Angel Wings", "Dragon Back", "Old Script", "Sacred Heart"],
  ZONE_LEFT_ARM: ["Sleeve Waves", "Anchor", "Dagger", "Clock", "Snake"],
  ZONE_RIGHT_ARM: ["Mermaid", "Swallow", "Barbed Wire", "Lotus", "Wolf"],
  ZONE_LEFT_LEG: ["Pin-up", "Tiger", "Spiderweb"],
  ZONE_RIGHT_LEG: ["Lucky 7", "Panther", "Chain"],
  ZONE_HAIR: ["Fade 1", "Fade 2", "Fade 3", "Fade 4"],
};

function sampleTattoos(): Record<string, Tattoo[]> {
  const items: Record<string, Tattoo[]> = {};
  for (const [zone, names] of Object.entries(SAMPLE_TATTOOS)) {
    items[zone] = names.map((label, index) => ({
      name: `${zone.toLowerCase()}_${index}`,
      label,
      zone,
      collection: zone === "ZONE_HAIR" ? "mpbeach_overlays" : index % 2 ? "mpbiker_overlays" : "mpbeach_overlays",
      hashMale: `MP_${zone}_M_${index}`,
      // Some designs exist for one gender only: the UI must hide them for the other
      hashFemale: index % 5 === 4 ? "" : `MP_${zone}_F_${index}`,
      opacity: 1,
    }));
  }
  return items;
}

/** The captured settings with in-game shapes */
export function realisticSettings(settings: AppearanceSettings): AppearanceSettings {
  const range = (min: number, max: number) => ({ min, max, factor: 0.1 });
  // Face features and parent mixes move in steps of 0.01 (Lua 7.0)
  const fine = (min: number, max: number) => ({ min, max, factor: 0.01 });
  const faceFeatures = Object.fromEntries(Object.keys(settings.faceFeatures).map((key) => [key, fine(-1, 1)])) as AppearanceSettings["faceFeatures"];
  const headOverlays = Object.fromEntries(
    Object.entries(settings.headOverlays).map(([key, value]) => {
      const palette = ["makeUp", "blush", "lipstick"].includes(key) ? MAKEUP_PALETTE : HAIR_PALETTE;
      return [key, { ...value, opacity: range(0, 1), ...(value.color ? { color: { items: palette } } : {}) }];
    }),
  ) as AppearanceSettings["headOverlays"];
  return {
    ...settings,
    components: settings.components.map((component) => {
      const [drawables, textures] = COMPONENT_SIZES[component.component_id] ?? [50, 4];
      return { ...component, drawable: { min: 0, max: drawables }, texture: { min: 0, max: textures } };
    }),
    props: settings.props.map((prop) => {
      const [drawables, textures] = PROP_SIZES[prop.prop_id] ?? [20, 3];
      return { ...prop, drawable: { min: -1, max: drawables }, texture: { min: -1, max: textures } };
    }),
    headBlend: { ...settings.headBlend, shapeMix: fine(0, 1), skinMix: fine(0, 1), thirdMix: fine(0, 1) },
    faceFeatures,
    headOverlays: { ...headOverlays, addBodyBlemishes: { style: { min: 0, max: 1 }, opacity: range(0, 1) } },
    eyeColor: { min: 0, max: 31 },
    hair: {
      ...settings.hair,
      style: { min: 0, max: 78 },
      texture: { min: 0, max: 3 },
      color: { items: HAIR_PALETTE },
      highlight: { items: HAIR_PALETTE },
    },
    tattoos: { items: sampleTattoos(), opacity: { min: 0.1, max: 1, factor: 0.1 } },
  };
}

/** The captured look with a lived-in head blend (two different parents, mixed resemblance and skin) and a few tattoos */
export function realisticLook(look: PedAppearance): PedAppearance {
  return {
    ...look,
    headBlend: { ...look.headBlend, shapeFirst: 4, skinFirst: 4, shapeSecond: 25, skinSecond: 25, shapeThird: 43, skinThird: 43, shapeMix: 0.4, skinMix: 0.6, thirdMix: 0.1 },
    tattoos: {
      ...look.tattoos,
      ZONE_TORSO: sampleTattoos().ZONE_TORSO.filter((tattoo) => ["Koi Fish", "Compass"].includes(tattoo.label)),
      ZONE_RIGHT_ARM: sampleTattoos().ZONE_RIGHT_ARM.filter((tattoo) => tattoo.label === "Swallow"),
    },
  };
}

/** The sections each editor opens with (Config.<Type> menus in the resource) */
export function menuConfig(base: CustomizationConfig, menu: EditorMenu): CustomizationConfig {
  const none = { ped: false, headBlend: false, faceFeatures: false, headOverlays: false, components: false, props: false, tattoos: false };
  switch (menu) {
    case "clothing":
    case "wardrobe":
      return { ...base, ...none, components: true, props: true, enableExit: true };
    case "barber":
      return { ...base, ...none, headOverlays: true, enableExit: true };
    case "tattoo":
      return { ...base, ...none, tattoos: true, enableExit: true };
    case "surgeon":
      return { ...base, ...none, headBlend: true, faceFeatures: true, enableExit: true };
    case "creation":
      return { ...base, ped: true, headBlend: true, faceFeatures: true, headOverlays: true, components: true, props: true, tattoos: false, enableExit: false, starterOutfits: true };
    default:
      return { ...base, starterOutfits: false };
  }
}
