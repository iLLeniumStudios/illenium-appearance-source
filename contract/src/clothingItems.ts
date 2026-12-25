// Clothing as inventory items (feature `clothingItems`): ownership and prices Lua sends in
// `appearanceSettings.clothingItems`. See docs/nui-contract.md "Clothing items".

import type { PedAppearance } from "./appearance";

export type ClothingPieceKind = "component" | "prop";

/** One piece of clothing: a drawable and texture of a component (`id` = component_id) or a prop (`id` = prop_id) */
export interface ClothingPiece {
  kind: ClothingPieceKind;
  id: number;
  /** Drawable index on this client (Lua already resolved addon collection references) */
  drawable: number;
  texture: number;
}

/** A piece the character owns for the current ped model */
export interface OwnedClothingPiece extends ClothingPiece {
  /** Item label */
  label: string;
  /** Copies in the inventory; 0 for a piece that is only worn */
  count: number;
  /** The character wears this piece now (worn pieces are on the ped, not in the inventory) */
  worn: boolean;
  /** Wear and tear, 0-100 (Config.ClothingItems.wear); absent: as new */
  condition?: number;
}

/** Pieces of one slot that never need an item */
export interface ClothingSlotRule {
  kind: ClothingPieceKind;
  id: number;
  /** Every drawable of the slot is free (e.g. the arms, which follow the top) */
  all: boolean;
  /** Free drawables, any texture (starter and "nothing worn" pieces). Props: -1 (no prop) is always free, not listed */
  drawables: number[];
  /** Drawable that taking the piece off puts on; absent when the slot cannot be taken off. Props always take off to -1 */
  takeOff?: number;
}

export interface ClothingSlotPrice {
  kind: ClothingPieceKind;
  id: number;
  /** Price of a new piece in this slot */
  price: number;
}

/**
 * shop: pieces the character does not own are bought on save (per-piece price), owned ones come out of the inventory;
 * wardrobe: only owned and free pieces are kept on save (others revert); free: character creation / ped menu, nothing
 * is required or charged.
 */
export type ClothingItemsMode = "shop" | "wardrobe" | "free";

/** `appearanceSettings.clothingItems`; absent when the feature is off or the ped model has no clothing items */
export interface ClothingItemsSettings {
  mode: ClothingItemsMode;
  /** shop: charged once on save on top of the pieces (the store price); 0 elsewhere */
  basePrice: number;
  /** Per slot; a slot missing here costs 0 */
  prices: ClothingSlotPrice[];
  /** Pieces the character owns for this model: worn and in the inventory */
  owned: OwnedClothingPiece[];
  /** Per slot; a slot missing here has no free pieces (props: only -1) */
  free: ClothingSlotRule[];
}

/**
 * free: never needs an item; worn: the owned piece the character wears; owned: in the inventory (taken out on save);
 * buy: charged on save (shop); missing: not owned, reverts on save (wardrobe)
 */
export type ClothingPieceStatus = "free" | "worn" | "owned" | "buy" | "missing";

const FREEMODE_MODELS = ["mp_m_freemode_01", "mp_f_freemode_01"];

const sameSlot = (
  a: { kind: ClothingPieceKind; id: number },
  kind: ClothingPieceKind,
  id: number,
) =>
  a.kind === kind && a.id === id;

export function clothingSlotRule(
  settings: ClothingItemsSettings,
  kind: ClothingPieceKind,
  id: number,
): ClothingSlotRule | undefined {
  return settings.free.find((rule) => sameSlot(rule, kind, id));
}

export function clothingSlotPrice(
  settings: ClothingItemsSettings,
  kind: ClothingPieceKind,
  id: number,
): number {
  return settings.prices.find((entry) => sameSlot(entry, kind, id))?.price ?? 0;
}

export function isFreeClothingPiece(
  settings: ClothingItemsSettings,
  piece: ClothingPiece,
): boolean {
  if (piece.kind === "prop" && piece.drawable < 0) return true;
  const rule = clothingSlotRule(settings, piece.kind, piece.id);
  return !!rule && (rule.all || rule.drawables.includes(piece.drawable));
}

/** The owned entry for exactly this drawable and texture, if any */
export function findOwnedClothingPiece(
  settings: ClothingItemsSettings,
  piece: ClothingPiece,
): OwnedClothingPiece | undefined {
  return settings.owned.find(
    (owned) =>
      sameSlot(owned, piece.kind, piece.id) &&
      owned.drawable === piece.drawable &&
      owned.texture === piece.texture,
  );
}

export function clothingPieceStatus(
  settings: ClothingItemsSettings,
  piece: ClothingPiece,
): ClothingPieceStatus {
  if (isFreeClothingPiece(settings, piece)) return "free";
  const owned = findOwnedClothingPiece(settings, piece);
  if (owned?.worn) return "worn";
  if (owned && owned.count > 0) return "owned";
  if (settings.mode === "shop") return "buy";
  return settings.mode === "wardrobe" ? "missing" : "free";
}

/**
 * Drawables of a slot the character can wear without buying: free ones (not for `all` slots) and owned ones, sorted.
 * Use it for the wardrobe's "owned only" filter (step through these like a clothing group).
 */
export function ownedClothingDrawables(
  settings: ClothingItemsSettings,
  kind: ClothingPieceKind,
  id: number,
): number[] {
  const drawables = new Set<number>();
  if (kind === "prop") drawables.add(-1);
  const rule = clothingSlotRule(settings, kind, id);
  if (rule && !rule.all) rule.drawables.forEach((d) => drawables.add(d));
  for (const owned of settings.owned) {
    if (sameSlot(owned, kind, id)) drawables.add(owned.drawable);
  }
  return [...drawables].sort((a, b) => a - b);
}

/** Owned textures of one drawable (the wardrobe filter's texture choices); empty when only free textures apply */
export function ownedClothingTextures(
  settings: ClothingItemsSettings,
  kind: ClothingPieceKind,
  id: number,
  drawable: number,
): number[] {
  return settings.owned
    .filter((owned) => sameSlot(owned, kind, id) && owned.drawable === drawable)
    .map((owned) => owned.texture)
    .sort((a, b) => a - b);
}

export interface ClothingCartLine {
  piece: ClothingPiece;
  status: Exclude<ClothingPieceStatus, "free" | "worn">;
  /** Charged for this piece (buy only) */
  price: number;
}

export interface ClothingCart {
  /** Changed slots that need an item: bought, taken from the inventory or missing */
  lines: ClothingCartLine[];
  /** What saving charges: basePrice (shop) plus every bought piece */
  total: number;
  /** Lines with status "missing" (wardrobe): these revert on save */
  missing: number;
}

function slotPieces(appearance: PedAppearance): ClothingPiece[] {
  const freemode = FREEMODE_MODELS.includes(appearance.model);
  const pieces: ClothingPiece[] = [];
  for (const component of appearance.components ?? []) {
    // The freemode head and hair are not clothing
    if (freemode && (component.component_id === 0 || component.component_id === 2)) continue;
    pieces.push({
      kind: "component",
      id: component.component_id,
      drawable: component.drawable,
      texture: component.texture,
    });
  }
  for (const prop of appearance.props ?? []) {
    pieces.push({ kind: "prop", id: prop.prop_id, drawable: prop.drawable, texture: prop.texture });
  }
  return pieces;
}

/**
 * What saving `current` costs and needs compared with the look the visit started with (`initial`). Mirrors the server:
 * only changed slots count, the same model is assumed (a model change prices every piece of the new model).
 */
export function clothingCart(
  settings: ClothingItemsSettings,
  initial: PedAppearance | undefined,
  current: PedAppearance,
): ClothingCart {
  const before = new Map<string, ClothingPiece>();
  if (initial && initial.model === current.model) {
    for (const piece of slotPieces(initial)) before.set(`${piece.kind}:${piece.id}`, piece);
  }

  const lines: ClothingCartLine[] = [];
  let total = settings.mode === "shop" ? settings.basePrice : 0;
  let missing = 0;
  for (const piece of slotPieces(current)) {
    const previous = before.get(`${piece.kind}:${piece.id}`);
    // Props without a drawable ignore their texture
    const unchanged =
      previous &&
      previous.drawable === piece.drawable &&
      (piece.drawable < 0 || previous.texture === piece.texture);
    if (unchanged) continue;

    const status = clothingPieceStatus(settings, piece);
    if (status === "free" || status === "worn") continue;
    const price = status === "buy" ? clothingSlotPrice(settings, piece.kind, piece.id) : 0;
    total += price;
    if (status === "missing") missing += 1;
    lines.push({ piece, status, price });
  }
  return { lines, total, missing };
}
