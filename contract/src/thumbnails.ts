// Clothing thumbnails (feature `thumbnails`): images of each drawable, resolved from URL templates Lua sends in
// `appearanceSettings.thumbnails`. See docs/nui-contract.md "Thumbnails".

export type ThumbnailKind = "component" | "prop";

/** What the thumbnail API has images of: clothing, hair (component 2) and head overlays (`id` 0-12, `drawable` = style) */
export type ThumbnailSlotKind = ThumbnailKind | "overlay";

/**
 * URL templates for the current ped. Lua already substituted `{resource}`, `{gender}` and `{type}`; the UI substitutes
 * `{id}` (component / prop id), `{drawable}`, `{texture}` and `{textureSuffix}` (`""` for texture 0, else `_<texture>`).
 * Absent when thumbnails are off or the ped has no image set (non-freemode peds).
 */
export interface ThumbnailSettings {
  component: string;
  prop: string;
  /** Images exist for every texture; when false every texture of a drawable shows its texture 0 image */
  perTexture: boolean;
}

const TOKEN = /\{(id|drawable|texture|textureSuffix)\}/g;

/** Image URL of one drawable, or undefined when there is none (no prop: drawable -1) */
export function thumbnailUrl(
  settings: ThumbnailSettings,
  kind: ThumbnailKind,
  id: number,
  drawable: number,
  texture = 0,
): string | undefined {
  if (drawable < 0) return undefined;

  const shownTexture = settings.perTexture ? Math.max(texture, 0) : 0;
  const values: Record<string, string> = {
    id: String(id),
    drawable: String(drawable),
    texture: String(shownTexture),
    textureSuffix: shownTexture === 0 ? "" : `_${shownTexture}`,
  };

  return settings[kind].replace(TOKEN, (_, token: string) => values[token]);
}
