// Mock answer for feature clothingItems (docs/nui-contract.md "Clothing items"): a female freemode character in a clothing
// shop. The captured look wears drawable 15 everywhere; the non-free ones are owned and worn.
import type {
  ClothingItemsMode,
  ClothingItemsSettings,
  ClothingPieceKind,
  OwnedClothingPiece,
} from "../clothingItems";

const SLOT_NAMES: Record<string, string> = {
  "component:1": "Mask",
  "component:4": "Pants",
  "component:5": "Bag",
  "component:6": "Shoes",
  "component:7": "Chain",
  "component:8": "Shirt",
  "component:9": "Vest",
  "component:10": "Decal",
  "component:11": "Jacket",
  "prop:0": "Hat",
  "prop:1": "Glasses",
};

const piece = (
  kind: ClothingPieceKind,
  id: number,
  drawable: number,
  texture: number,
  count: number,
  worn: boolean,
  condition?: number,
): OwnedClothingPiece => ({
  kind,
  id,
  drawable,
  texture,
  count,
  worn,
  ...(condition !== undefined && { condition }),
  label: `${SLOT_NAMES[`${kind}:${id}`] ?? kind} #${drawable}${texture > 0 ? ` (${texture})` : ""}`,
});

export function mockClothingItems(
  mode: ClothingItemsMode = "shop",
  amount: "none" | "some" | "many" = "some",
): ClothingItemsSettings {
  const few = amount === "some";
  const settings: ClothingItemsSettings = {
    mode,
    basePrice: mode === "shop" ? 100 : 0,
    prices: [
      ...[
        [1, 20],
        [4, 40],
        [5, 30],
        [6, 40],
        [7, 25],
        [8, 25],
        [9, 50],
        [10, 15],
        [11, 60],
      ].map(([id, price]) => ({ kind: "component" as const, id, price })),
      ...[
        [0, 30],
        [1, 30],
        [2, 20],
        [6, 45],
        [7, 35],
      ].map(([id, price]) => ({ kind: "prop" as const, id, price })),
    ],
    owned: [
      ...[1, 5, 6, 7, 8, 9, 10].map((id) => piece("component", id, 15, 0, 0, true)),
      piece("component", 4, 10, 0, 2, false),
      piece("component", 6, 1, 0, 1, false),
      piece("component", 11, 3, 0, 1, false, 82),
      piece("component", 11, 4, 1, 1, false, 18),
      ...(few ? [] : Array.from({ length: 18 }, (_, index) => piece("component", 11, 21 + index * 11, index % 4, 1, false, 30 + index * 4))),
      ...(few ? [] : Array.from({ length: 6 }, (_, index) => piece("component", 4, 12 + index * 9, index % 3, 1, false, 95 - index * 9))),
      ...(few ? [] : Array.from({ length: 4 }, (_, index) => piece("component", 6, 7 + index * 8, 0, 1, false, 60 + index * 9))),
      piece("prop", 0, 5, 0, 1, false),
      piece("prop", 1, 2, 0, 1, false),
    ],
    free: [
      { kind: "component", id: 1, all: false, drawables: [0], takeOff: 0 },
      { kind: "component", id: 3, all: true, drawables: [] },
      { kind: "component", id: 4, all: false, drawables: [0, 15], takeOff: 15 },
      { kind: "component", id: 5, all: false, drawables: [0], takeOff: 0 },
      { kind: "component", id: 6, all: false, drawables: [0, 35], takeOff: 35 },
      { kind: "component", id: 7, all: false, drawables: [0], takeOff: 0 },
      { kind: "component", id: 8, all: false, drawables: [0, 14], takeOff: 14 },
      { kind: "component", id: 9, all: false, drawables: [0], takeOff: 0 },
      { kind: "component", id: 10, all: false, drawables: [0], takeOff: 0 },
      { kind: "component", id: 11, all: false, drawables: [0, 15], takeOff: 15 },
    ],
  };
  // A character without a single item: only what counts as nothing worn is free
  if (amount === "none") {
    settings.owned = [];
    settings.free = settings.free.map((rule) => ({ ...rule, drawables: rule.takeOff === undefined ? [] : [rule.takeOff] }));
  }
  return settings;
}
