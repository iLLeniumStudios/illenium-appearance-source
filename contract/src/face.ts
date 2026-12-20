import type {
  AppearanceSettings,
  PedAppearance,
  PedFaceFeatures,
  PedHeadBlend,
  PedHeadOverlays,
  PedHeadOverlayValue,
} from "./appearance";

// Face codes (feature `faceImportExport`): the head of a freemode ped as a JSON string players copy and paste. Every
// variant reads and writes this format, so a code exported in one UI imports in another. docs/nui-contract.md "Face codes".

export const FACE_CODE_VERSION = 1;

/** Longest text parseFaceCode accepts (a complete code is about 1.5 KB) */
export const FACE_CODE_MAX_LENGTH = 8000;

export interface FaceCodeHair {
  style: number;
  color: number;
  highlight: number;
  texture: number;
}

export interface FaceCode {
  version: typeof FACE_CODE_VERSION;
  /** Ped the code was exported from; informational, a code may be imported on the other freemode ped */
  model: string;
  headBlend: PedHeadBlend;
  faceFeatures: PedFaceFeatures;
  headOverlays: PedHeadOverlays;
  hair: FaceCodeHair;
  eyeColor: number;
}

/**
 * json: not JSON (or too long); version: another format version; shape: a value is missing or not a number;
 * range: a value is outside the current settings' range or blacklisted
 */
export type FaceCodeError = "json" | "version" | "shape" | "range";

export type FaceCodeResult =
  | { ok: true; face: FaceCode }
  | { ok: false; error: FaceCodeError; /** dotted path of the offending value */ field?: string };

/** The head of an appearance as a face code */
export function createFaceCode(appearance: PedAppearance): string {
  const { style, color, highlight, texture } = appearance.hair;
  const face: FaceCode = {
    version: FACE_CODE_VERSION,
    model: appearance.model,
    headBlend: appearance.headBlend,
    faceFeatures: appearance.faceFeatures,
    headOverlays: appearance.headOverlays,
    hair: { style, color, highlight, texture },
    eyeColor: appearance.eyeColor,
  };
  return JSON.stringify(face);
}

class FaceCodeFailure {
  constructor(
    readonly error: FaceCodeError,
    readonly field: string,
  ) {}
}

// Settings ranges are inclusive; mixes and opacities are decimals rounded by the game
const EPSILON = 1e-6;

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const objectAt = (parent: Json, key: string, path: string): Json => {
  const value = parent[key];
  if (!isObject(value)) throw new FaceCodeFailure("shape", path);
  return value;
};

const numberAt = (
  parent: Json,
  key: string,
  path: string,
  range: { min: number; max: number },
  integer: boolean,
): number => {
  const value = parent[key];
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new FaceCodeFailure("shape", path);
  if (
    (integer && !Number.isInteger(value)) ||
    value < range.min - EPSILON ||
    value > range.max + EPSILON
  )
    throw new FaceCodeFailure("range", path);
  return value;
};

// Colour palettes are index lists; an empty palette only allows 0
const paletteRange = (items: unknown[] | undefined) => ({
  min: 0,
  max: Math.max((items?.length ?? 0) - 1, 0),
});

const parseHeadOverlay = (
  overlays: Json,
  key: keyof PedHeadOverlays,
  settings: AppearanceSettings["headOverlays"][keyof PedHeadOverlays],
): PedHeadOverlayValue => {
  const path = `headOverlays.${key}`;
  const overlay = objectAt(overlays, key, path);
  const value: PedHeadOverlayValue = {
    style: numberAt(overlay, "style", `${path}.style`, settings.style, true),
    opacity: numberAt(
      overlay,
      "opacity",
      `${path}.opacity`,
      settings.opacity,
      false,
    ),
  };
  // Colours only exist on the overlays whose settings carry a palette
  if (settings.color) {
    const palette = paletteRange(settings.color.items);
    for (const colorKey of ["color", "secondColor"] as const) {
      if (overlay[colorKey] !== undefined)
        value[colorKey] = numberAt(
          overlay,
          colorKey,
          `${path}.${colorKey}`,
          palette,
          true,
        );
    }
  }
  return value;
};

/**
 * Parses and validates a face code against the current appearance settings (ranges, hair blacklist). Only the keys the
 * settings know are kept. The hair texture is only checked for being an index: its range depends on the style, so apply
 * the hair first and correct the texture from the returned hair settings like any style change.
 */
export function parseFaceCode(
  text: string,
  settings: AppearanceSettings,
): FaceCodeResult {
  let parsed: unknown;
  try {
    if (text.length > FACE_CODE_MAX_LENGTH) throw new Error("too long");
    parsed = JSON.parse(text.trim());
  } catch {
    return { ok: false, error: "json" };
  }

  try {
    if (!isObject(parsed)) throw new FaceCodeFailure("json", "");
    if (parsed.version !== FACE_CODE_VERSION)
      throw new FaceCodeFailure("version", "version");

    const headBlendJson = objectAt(parsed, "headBlend", "headBlend");
    const headBlend = {} as Record<string, number>;
    for (const [key, range] of Object.entries(settings.headBlend)) {
      // Parents and skins are indices; the mixes carry a factor
      headBlend[key] = numberAt(
        headBlendJson,
        key,
        `headBlend.${key}`,
        range,
        !("factor" in range),
      );
    }

    const faceFeaturesJson = objectAt(parsed, "faceFeatures", "faceFeatures");
    const faceFeatures = {} as Record<string, number>;
    for (const [key, range] of Object.entries(settings.faceFeatures)) {
      faceFeatures[key] = numberAt(
        faceFeaturesJson,
        key,
        `faceFeatures.${key}`,
        range,
        false,
      );
    }

    const overlaysJson = objectAt(parsed, "headOverlays", "headOverlays");
    const headOverlays = {} as Record<string, PedHeadOverlayValue>;
    for (const key of Object.keys(
      settings.headOverlays,
    ) as (keyof PedHeadOverlays)[]) {
      // Codes made before 7.0 have no overlay 12
      if (key === "addBodyBlemishes" && overlaysJson[key] === undefined) continue;
      headOverlays[key] = parseHeadOverlay(
        overlaysJson,
        key,
        settings.headOverlays[key],
      );
    }

    const hairJson = objectAt(parsed, "hair", "hair");
    const hair: FaceCodeHair = {
      style: numberAt(hairJson, "style", "hair.style", settings.hair.style, true),
      color: numberAt(
        hairJson,
        "color",
        "hair.color",
        paletteRange(settings.hair.color.items),
        true,
      ),
      highlight: numberAt(
        hairJson,
        "highlight",
        "hair.highlight",
        paletteRange(settings.hair.highlight.items),
        true,
      ),
      texture: numberAt(
        hairJson,
        "texture",
        "hair.texture",
        { min: 0, max: Number.MAX_SAFE_INTEGER },
        true,
      ),
    };
    if (settings.hair.blacklist.drawables.includes(hair.style))
      throw new FaceCodeFailure("range", "hair.style");

    const eyeColor = numberAt(
      parsed,
      "eyeColor",
      "eyeColor",
      settings.eyeColor,
      true,
    );

    return {
      ok: true,
      face: {
        version: FACE_CODE_VERSION,
        model: typeof parsed.model === "string" ? parsed.model : "",
        headBlend: headBlend as unknown as PedHeadBlend,
        faceFeatures: faceFeatures as unknown as PedFaceFeatures,
        headOverlays: headOverlays as unknown as PedHeadOverlays,
        hair,
        eyeColor,
      },
    };
  } catch (failure) {
    if (failure instanceof FaceCodeFailure)
      return {
        ok: false,
        error: failure.error,
        field: failure.field || undefined,
      };
    throw failure;
  }
}
