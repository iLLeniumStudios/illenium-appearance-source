// Mock answers of NUI API 2 (illenium-appearance docs/nui-api.md): the server's quote, the thumbnail API, drafts and
// outfit management. The mock plays the server here: it prices pieces, so the UI never has to.
import type { AppearanceSettings, PedAppearance } from "../appearance";
import type { CartLine, CartLineStatus, EditorMenu, Quote } from "../api2";
import type { StaffArms, StaffWriting } from "../staff";
import type { ClothingItemsSettings } from "../clothingItems";
import { clothingPieceStatus } from "../clothingItems";
import type { MockHandlers } from "./index";
import { mockStage } from "./stage";

export interface MockPed {
  /** The look on the mock ped now */
  current: PedAppearance;
  /** The look the visit opened with */
  initial: PedAppearance;
}

const SLOT_NAMES: Record<string, string> = {
  "component:1": "Mask", "component:3": "Arms", "component:4": "Pants", "component:5": "Bag", "component:6": "Shoes",
  "component:7": "Chain", "component:8": "Undershirt", "component:9": "Vest", "component:10": "Decal", "component:11": "Top",
  "prop:0": "Hat", "prop:1": "Glasses", "prop:2": "Earrings", "prop:6": "Watch", "prop:7": "Bracelet",
};
const SLOT_PRICES: Record<string, number> = {
  "component:1": 40, "component:4": 90, "component:5": 60, "component:6": 120, "component:7": 45, "component:8": 50,
  "component:9": 150, "component:10": 30, "component:11": 160, "prop:0": 60, "prop:1": 80, "prop:2": 70, "prop:6": 220, "prop:7": 55,
};
/** What the character has: a few pieces are too much for the cash */
const BALANCES: Record<string, number> = { cash: 500, bank: 48250 };
const STORE_COST: Record<string, number> = { clothing: 0, barber: 40, tattoo: 0, surgeon: 250, wardrobe: 0 };

const pieceLabel = (kind: string, id: number, drawable: number, texture: number) =>
  `${SLOT_NAMES[`${kind}:${id}`] ?? kind} #${drawable}${texture > 0 ? ` (${texture})` : ""}`;

/** Price of one piece: the slot's price varied per drawable, like item rules and store multipliers do */
const piecePrice = (kind: string, id: number, drawable: number) => (SLOT_PRICES[`${kind}:${id}`] ?? 25) + (drawable % 7) * 20;

function changedLines(ped: MockPed, menu: EditorMenu, items: ClothingItemsSettings | undefined): CartLine[] {
  const lines: CartLine[] = [];
  const compare = (kind: "component" | "prop", before: { id: number; drawable: number; texture: number }[], after: typeof before) => {
    for (const piece of after) {
      // Freemode head and hair are not clothing
      if (kind === "component" && (piece.id === 0 || piece.id === 2)) continue;
      const old = before.find((entry) => entry.id === piece.id);
      if (old && old.drawable === piece.drawable && (piece.drawable < 0 || old.texture === piece.texture)) continue;
      if (kind === "prop" && piece.drawable < 0) continue;
      let status: CartLineStatus = menu === "wardrobe" ? "missing" : "buy";
      if (items) {
        const owned = clothingPieceStatus(items, { kind, ...piece });
        if (owned === "free" || owned === "worn") status = "free";
        else if (owned === "owned") status = "owned";
      }
      // A few pieces the store refuses to sell (the server's blacklist for this player)
      if (status === "buy" && piece.drawable % 13 === 5) status = "blocked";
      lines.push({
        kind,
        id: piece.id,
        drawable: piece.drawable,
        texture: piece.texture,
        label: pieceLabel(kind, piece.id, piece.drawable, piece.texture),
        price: status === "buy" ? piecePrice(kind, piece.id, piece.drawable) : 0,
        status,
      });
    }
  };
  const components = (look: PedAppearance) => look.components.map((c) => ({ id: c.component_id, drawable: c.drawable, texture: c.texture }));
  const props = (look: PedAppearance) => look.props.map((p) => ({ id: p.prop_id, drawable: p.drawable, texture: p.texture }));
  compare("component", components(ped.initial), components(ped.current));
  compare("prop", props(ped.initial), props(ped.current));
  return lines;
}

// Placeholder garments: a silhouette per slot, coloured per drawable and texture (captures are transparent PNGs)
const GARMENTS: Record<string, string> = {
  "component:11": "M34 16l-16 10 7 14 7-4v40h32V36l7 4 7-14-16-10c-2 6-7 9-14 9s-12-3-14-9z",
  "component:8": "M36 18v8c0 6 5 10 12 10s12-4 12-10v-8l12 10v50H24V28z",
  "component:4": "M28 14h40l4 68H56l-8-44-8 44H24z",
  "component:6": "M12 58l4-20h20l6 10 30 6c8 2 12 6 12 12v6H12z",
  "component:1": "M18 22h60v22c0 20-14 34-30 34S18 64 18 44zm14 18h12m20 0h12",
  "component:5": "M24 34h48v46H24zm12 0v-8a12 12 0 0 1 24 0v8",
  "component:7": "M26 16c0 26 10 40 22 40s22-14 22-40m-26 40h8v14h-8z",
  "component:9": "M30 16h12l6 8 6-8h12v64H30zm0 24h36",
  "component:10": "M28 28h40v40H28zm12 20h16m-8-8v16",
  "component:3": "M30 20h12v56H30zm24 0h12v56H54z",
  "prop:0": "M14 64h68M24 64c0-24 10-38 24-38s24 14 24 38",
  "prop:1": "M10 46h8m60 0h8M18 38h24v18H18zm36 0h24v18H54zm-12 6h12",
  "prop:2": "M36 30a6 6 0 1 0 0.1 0m24 0a6 6 0 1 0 0.1 0M36 42v14m24-14v14",
  "prop:6": "M34 34h28v28H34zm6 0V18h16v16m-16 28v16h16V62",
  // Hair and head overlays share one head each
  "component:2": "M20 62c-6-30 6-48 28-48s34 18 28 48l-8 6c2-18-4-28-20-28s-22 10-20 28z",
  overlay: "M24 44c0 24 8 40 24 40s24-16 24-40c-4 10-10 14-24 14s-20-4-24-14z",
  "prop:7": "M18 48c0-8 13-14 30-14s30 6 30 14-13 14-30 14-30-6-30-14z",
};

const garmentKey = (kind: string, id: number) => (kind === "overlay" ? kind : `${kind}:${id}`);
const hueOf = (drawable: number, texture: number) => (drawable * 47 + texture * 83) % 360;

/** The fill of garmentUrl as "#rrggbb": the main colour a capture measures */
function mainColour(drawable: number, texture: number): string {
  const channel = (n: number) => {
    const k = (n + hueOf(drawable, texture) / 30) % 12;
    return Math.round(255 * (0.46 - 0.42 * 0.46 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

function garmentUrl(kind: string, id: number, drawable: number, texture: number): string {
  const hue = hueOf(drawable, texture);
  const path = GARMENTS[garmentKey(kind, id)] ?? GARMENTS["component:11"];
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'>` +
    `<path d='${path}' fill='hsl(${hue} 42% 46%)' stroke='hsl(${hue} 40% 26%)' stroke-width='2' stroke-linejoin='round'/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** Drawables without a capture: every 9th, so walls show the number fallback next to images */
const hasImage = (kind: string, id: number, drawable: number) => garmentKey(kind, id) in GARMENTS && drawable % 9 !== 4;

export interface Api2Options {
  menu: EditorMenu;
  accounts: string[];
  ped: MockPed;
  settings: () => AppearanceSettings;
  onDiscard: () => void;
  onWear: () => void;
}

export function api2Handlers({ menu, accounts, ped, settings, onDiscard, onWear }: Api2Options): MockHandlers {
  const stage = mockStage();
  let account = accounts[0] ?? "cash";
  const shop = menu in STORE_COST;
  const codes = new Map<string, string>();

  const MOCK_COLOURS = ["Black", "White", "Gray", "Navy", "Red", "Olive", "Tan", "Sky"];
  const MOCK_GARMENTS = ["Fitted Tee", "Bomber", "Hoodie", "Parka", "Polo", "Leather Jacket", "Canvas Hat", "Biker"];

  // Staff mode: every seventh piece is not sold; the arms of a top are its number modulo 15
  const hidden = new Map<string, Set<number>>();
  const chosenArms = new Map<number, number>();
  const written = new Map<string, StaffWriting>([["component:11:18", { name: "Precinct Polo", price: 90, jobs: ["police"], gangs: [] }]]);
  const limitedOf = (kind: string, id: number) =>
    [...written].filter(([key, { jobs, gangs }]) => key.startsWith(`${kind}:${id}:`) && jobs.length + gangs.length > 0).map(([key]) => Number(key.split(":")[2]));
  const hiddenOf = (kind: string, id: number) => {
    const key = `${kind}:${id}`;
    if (!hidden.has(key)) hidden.set(key, new Set(Array.from({ length: 12 }, (_, index) => index * 7 + 3)));
    return hidden.get(key)!;
  };
  const wornDrawable = (id: number) => ped.current.components.find((component) => component.component_id === id)?.drawable ?? 0;
  const armsOf = (top: number): StaffArms =>
    chosenArms.has(top) ? { source: "staff", drawable: chosenArms.get(top) } : top % 5 === 0 ? { source: "none" } : { source: "forced", drawable: top % 15 };

  return {
    appearance_staff_mode: () => ({ success: true, stock: true, appearanceSettings: settings(), appearanceData: structuredClone(ped.current) }),
    appearance_staff_slot: ({ kind, id }) => ({
      hidden: [...hiddenOf(kind, id)],
      limited: limitedOf(kind, id),
      ...(kind === "component" && id === 11 && { arms: armsOf(wornDrawable(11)) }),
    }),
    appearance_staff_stock: ({ kind, id, drawables, sold }) => {
      const list = hiddenOf(kind, id);
      for (const drawable of drawables) {
        if (sold) list.delete(drawable);
        else list.add(drawable);
      }
      return { success: true, hidden: [...list] };
    },
    appearance_staff_piece: ({ kind, id, drawable }) => ({
      success: true,
      jobs: [],
      gangs: [],
      ...written.get(`${kind}:${id}:${drawable}`),
      ...(!!shop && { usualPrice: 160 + (drawable % 7) * 20 }),
      groups: [
        ...["Ambulance", "Bennys", "Burger Shot", "City Works", "Court", "Fire", "Luxury Autos", "Mechanic", "News", "Police", "Sheriff", "Taxi", "Vineyard"].map((label) => ({
          type: "job" as const,
          name: label.toLowerCase().replace(" ", ""),
          label,
        })),
        { type: "gang", name: "ballas", label: "Ballas" },
        { type: "gang", name: "families", label: "The Families" },
      ],
    }),
    appearance_staff_save_piece: ({ kind, id, drawable, ...writing }) => {
      written.set(`${kind}:${id}:${drawable}`, writing);
      return { success: true, limited: limitedOf(kind, id) };
    },
    appearance_staff_arms: ({ reset }) => {
      const top = wornDrawable(11);
      if (reset) chosenArms.delete(top);
      else chosenArms.set(top, wornDrawable(3));
      return { success: true, arms: armsOf(top), appearanceSettings: settings(), appearanceData: structuredClone(ped.current) };
    },
    appearance_get_cart: () => {
      if (!shop) return {};
      const lines = menu === "clothing" || menu === "wardrobe" ? changedLines(ped, menu, settings().clothingItems) : [];
      const base = STORE_COST[menu] ?? 0;
      const total = base + lines.reduce((sum, line) => sum + line.price, 0);
      const quote: Quote = { base, total, account, accounts, short: total > (BALANCES[account] ?? Infinity), lines };
      return quote;
    },
    appearance_set_payment: ({ account: next }) => {
      if (!accounts.includes(next)) return false;
      account = next;
      return true;
    },
    appearance_get_thumbnails: ({ kind, id, from = 0, to }) => {
      const slot = kind === "component" ? settings().components.find((c) => c.component_id === id) : settings().props.find((p) => p.prop_id === id);
      const count = kind === "overlay" ? 34 : slot ? slot.drawable.max + 1 : 0;
      const last = Math.min(count - 1, to ?? from + 199, from + 199);
      const entries = [];
      const prices = [];
      const items = settings().clothingItems;
      for (let drawable = Math.max(0, from); drawable <= last; drawable++) {
        // Like the server: clothing stores price every drawable as a new piece, free pieces cost 0
        if (menu === "clothing" && kind !== "overlay") {
          const free = !!items && clothingPieceStatus(items, { kind, id, drawable, texture: 0 }) === "free";
          prices.push({ drawable, price: free ? 0 : piecePrice(kind, id, drawable) });
        }
        if (!hasImage(kind, id, drawable)) continue;
        const textures = Array.from({ length: Math.min(4, (slot?.texture.max ?? 0) + 1) }, (_, texture) => texture);
        const colours = kind === "overlay" ? undefined : Object.fromEntries(textures.map((texture) => [texture, mainColour(drawable, texture)]));
        entries.push({ drawable, url: garmentUrl(kind, id, drawable, 0), textures, ...(colours && { colours }) });
      }
      const marked = [...written].flatMap(([key, { colour }]) => (colour && key.startsWith(`${kind}:${id}:`) ? [{ drawable: Number(key.split(":")[2]), colour }] : []));
      return menu === "clothing" ? { entries, count, marked, prices: prices.map((entry) => ({ ...entry, price: written.get(`${kind}:${id}:${entry.drawable}`)?.price ?? entry.price })) } : { entries, count };
    },
    appearance_get_thumbnail: ({ kind, id, drawable, texture }) => (hasImage(kind, id, drawable) ? { url: garmentUrl(kind, id, drawable, texture) } : {}),
    appearance_get_thumbnail_preload: ({ radius = 4 }) => {
      const urls: string[] = [];
      for (const component of ped.current.components) {
        for (let d = Math.max(0, component.drawable - radius); d <= component.drawable + radius; d++)
          urls.push(garmentUrl("component", component.component_id, d, 0));
      }
      return { urls };
    },
    appearance_get_clothing_names: ({ kind, id, from = 0, to }) => {
      const slot = kind === "component" ? settings().components.find((c) => c.component_id === id) : settings().props.find((p) => p.prop_id === id);
      const last = Math.min(slot ? slot.drawable.max : -1, to ?? from + 999, from + 999);
      const names = [];
      // Like the game: the first pieces have no shop item, add-ons (every 7th here) have no name
      for (let drawable = Math.max(16, from); drawable <= last; drawable++) {
        const own = written.get(`${kind}:${id}:${drawable}`)?.name;
        if (own) names.push({ drawable, name: own });
        if (own || drawable % 7 === 0) continue;
        names.push({ drawable, name: `${MOCK_COLOURS[drawable % MOCK_COLOURS.length]} ${MOCK_GARMENTS[(drawable >> 2) % MOCK_GARMENTS.length]}` });
      }
      return { names };
    },
    appearance_discard_draft: () => {
      onDiscard();
      ped.current = structuredClone(ped.initial);
      return { appearanceSettings: settings(), appearanceData: structuredClone(ped.initial) };
    },
    appearance_outfit_code: ({ id }) => {
      if (!id.startsWith("player:")) return {};
      if (!codes.has(id)) codes.set(id, `IA-${Math.random().toString(36).slice(2, 8).toUpperCase()}`);
      return { code: codes.get(id) };
    },
    appearance_get_nearby_players: () => ({
      players: [
        { id: 12, name: "Maya Ortiz", distance: 1.8 },
        { id: 31, name: "Dex Holloway", distance: 3.4 },
      ],
    }),
    appearance_share_outfit: () => ({ success: true }),
    appearance_set_view: ({ shift }) => {
      stage.setView(shift);
      return 1;
    },
    appearance_show_figures: (request) => stage.showFigures(request),
    appearance_wear_outfit: () => {
      onWear();
      return true;
    },
    appearance_issue_outfit: ({ id }) => (id.startsWith("job:") ? { success: true } : { success: false, error: "notAllowed" }),
  };
}
