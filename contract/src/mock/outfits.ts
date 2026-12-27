// Mock answers for the editor outfit features: outfitsInEditor, starterOutfits, randomOutfit (docs/nui-contract.md)
import type {
  AppearanceSettings,
  CustomizationConfig,
  PedAppearance,
} from "../appearance";
import type { AppearanceUpdate } from "../nui";
import type { EditorOutfit, EditorOutfitList } from "../outfits";
import type { EditorMenu } from "../api2";
import type { MockPed } from "./api2";
import type { MockHandlers } from "./index";

const MAX_OUTFITS = 30;
const MAX_NAME_LENGTH = 50;

// [component_id or prop_id, drawable, texture]
type Slot = [number, number, number];

interface MockOutfit extends EditorOutfit {
  components: Slot[];
  props: Slot[];
}

const OUTFITS: MockOutfit[] = [
  { id: "player:1", name: "Casual", source: "player", components: [[4, 1, 0], [6, 1, 0], [8, 15, 0], [11, 3, 0]], props: [[0, -1, 0]] },
  { id: "player:2", name: "Night out", source: "player", components: [[4, 10, 0], [6, 10, 0], [8, 15, 0], [11, 4, 0]], props: [[1, 5, 0]] },
  { id: "player:3", name: "Winter coat and boots", source: "player", components: [[4, 7, 0], [6, 24, 0], [11, 77, 2]], props: [[0, 5, 0]] },
  { id: "player:4", name: "Beach", source: "player", components: [[4, 15, 1], [6, 5, 0], [11, 5, 0]], props: [] },
  { id: "gang:ballas:1", name: "Colors", source: "gang", group: "Ballas", components: [[4, 5, 2], [6, 9, 0], [8, 15, 0], [11, 14, 7]], props: [] },
];

const STORE_OUTFITS: MockOutfit[] = [
  { id: "store:1", name: "Weekend", source: "store", components: [[4, 4, 0], [6, 7, 0], [8, 15, 0], [11, 16, 0]], props: [] },
  { id: "store:2", name: "First day at work", source: "store", components: [[4, 10, 0], [6, 10, 0], [8, 10, 0], [11, 23, 0]], props: [[1, 5, 0]] },
];

const JOB_OUTFITS: MockOutfit[] = [
  { id: "job:police:1", name: "Cadet", source: "job", group: "Police", grade: 0, gradeLabel: "Recruit", components: [[4, 35, 0], [6, 25, 0], [8, 58, 0], [11, 55, 0]], props: [] },
  { id: "job:police:2", name: "Patrol", source: "job", group: "Police", grade: 1, gradeLabel: "Officer", components: [[4, 35, 0], [6, 25, 0], [8, 58, 0], [11, 55, 0]], props: [[0, 46, 0]] },
  { id: "job:police:3", name: "Traffic", source: "job", group: "Police", grade: 1, gradeLabel: "Officer", components: [[4, 35, 1], [6, 25, 0], [11, 56, 0]], props: [[0, 17, 0]] },
  { id: "job:police:4", name: "Sergeant", source: "job", group: "Police", grade: 2, gradeLabel: "Sergeant", components: [[4, 36, 0], [6, 25, 0], [11, 57, 0]], props: [] },
  { id: "job:police:5", name: "Dress uniform", source: "job", group: "Police", grade: 3, gradeLabel: "Lieutenant", locked: true, components: [], props: [] },
];

/** Menu "locker": the character's saved clothes come first */
const OWN: MockOutfit = { id: "own", name: "", source: "own", components: [[4, 15, 0], [6, 35, 0], [11, 15, 0]], props: [[0, -1, 0]] };

const STARTER_OUTFITS: MockOutfit[] = [
  { id: "starter:1", name: "Street", source: "starter", components: [[4, 0, 0], [6, 1, 0], [8, 15, 0], [11, 0, 0]], props: [] },
  { id: "starter:2", name: "Business", source: "starter", components: [[4, 10, 0], [6, 10, 0], [8, 10, 0], [11, 4, 0]], props: [[1, 5, 0]] },
];

const RANDOM_COMPONENTS = [4, 6, 8, 11];
const RANDOM_PROPS = [0, 1];
const RANDOM_PROP_CHANCE = 0.35;

const randomInt = (min: number, max: number) =>
  min + Math.floor(Math.random() * (max - min + 1));

const summary = ({ components: _components, props: _props, ...outfit }: MockOutfit): EditorOutfit => outfit;

/** Outfit lists kept per mock install, so saved outfits show up in the next appearance_get_outfits */
export function editorOutfitHandlers(
  // Like appearance_get_settings: with clothingItems while that feature is active
  currentSettings: () => AppearanceSettings,
  data: { config: CustomizationConfig; appearanceData: PedAppearance },
  // The mock "ped": what the outfit and random clothes callbacks change
  ped: MockPed,
  menu: EditorMenu,
  amount: "none" | "some" | "many",
): MockHandlers {
  const listed = () => {
    if (menu === "locker") return [OWN, ...(amount === "none" ? [] : JOB_OUTFITS)];
    if (amount === "none") return [];
    // An outfit room has no uniforms, the clothing editor does
    return menu === "outfits" ? OUTFITS.filter((outfit) => outfit.source === "player") : [...(menu === "clothing" ? STORE_OUTFITS : []), ...OUTFITS, ...JOB_OUTFITS.slice(0, 2)];
  };
  const outfits = structuredClone(listed());
  if (amount === "many" && menu !== "locker")
    outfits.unshift(...Array.from({ length: 24 }, (_, index): MockOutfit => ({ ...structuredClone(OUTFITS[index % 4]), id: `player:${100 + index}`, name: `Outfit ${index + 1}` })));
  let nextId = 200;

  const list = (): EditorOutfitList => ({
    outfits: outfits.map(summary),
    saved: outfits.filter((outfit) => outfit.source === "player").length,
    max: MAX_OUTFITS,
  });

  const update = (components: Slot[], props: Slot[]): AppearanceUpdate => {
    const appearance = ped.current;
    for (const [component_id, drawable, texture] of components) {
      appearance.components = [
        ...appearance.components.filter((c) => c.component_id !== component_id),
        { component_id, drawable, texture },
      ];
    }
    for (const [prop_id, drawable, texture] of props) {
      appearance.props = [
        ...appearance.props.filter((p) => p.prop_id !== prop_id),
        { prop_id, drawable, texture },
      ];
    }
    return {
      appearanceSettings: currentSettings(),
      appearanceData: structuredClone(appearance),
    };
  };

  const nameTaken = (name: string, except?: string) =>
    outfits.some((outfit) => outfit.id !== except && outfit.name.toLowerCase() === name.toLowerCase());

  return {
    appearance_get_data: () => ({
      config: { ...structuredClone(data.config), starterOutfits: true },
      appearanceData: structuredClone(data.appearanceData),
    }),
    appearance_get_outfits: list,
    appearance_staff_save_outfit: ({ name }) => {
      const sold = outfits.filter((outfit) => outfit.source === "store");
      if (name.trim() === "") return { success: false, error: "invalid" };
      if (sold.some((outfit) => outfit.name.toLowerCase() === name.trim().toLowerCase())) return { success: false, error: "exists" };
      const { components, props } = ped.current;
      const added: MockOutfit = {
        id: `store:${nextId++}`,
        name: name.trim(),
        source: "store",
        components: components.map((entry) => [entry.component_id, entry.drawable, entry.texture]),
        props: props.map((entry) => [entry.prop_id, entry.drawable, entry.texture]),
      };
      outfits.splice(sold.length, 0, added);
      return { success: true, id: added.id };
    },
    appearance_staff_delete_outfit: ({ id }) => {
      const index = outfits.findIndex((outfit) => outfit.id === id && outfit.source === "store");
      if (index !== -1) outfits.splice(index, 1);
      return { success: index !== -1 };
    },
    appearance_rename_outfit: ({ id, name }) => {
      const outfit = outfits.find((candidate) => candidate.id === id && candidate.source === "player");
      const trimmed = typeof name === "string" ? name.trim() : "";
      if (!outfit || trimmed === "" || trimmed.length > MAX_NAME_LENGTH) return { success: false };
      if (nameTaken(trimmed, id)) return { success: false, error: "exists" };
      outfit.name = trimmed;
      return { success: true };
    },
    appearance_delete_outfit: ({ id }) => {
      const index = outfits.findIndex((candidate) => candidate.id === id && candidate.source === "player");
      if (index === -1) return { success: false };
      outfits.splice(index, 1);
      return { success: true };
    },
    appearance_import_outfit_code: ({ name, code }) => {
      const trimmed = typeof name === "string" ? name.trim() : "";
      if (!/^IA-[A-Z0-9]{4,}$/.test(String(code).trim().toUpperCase()) || trimmed === "" || nameTaken(trimmed) || list().saved >= MAX_OUTFITS)
        return { success: false };
      outfits.splice(list().saved, 0, { id: `player:${nextId++}`, name: trimmed, source: "player", components: [], props: [] });
      return { success: true };
    },
    appearance_get_starter_outfits: () => ({
      outfits: STARTER_OUTFITS.map(summary),
    }),
    appearance_apply_outfit: ({ id }) => {
      const outfit = [...outfits, ...STARTER_OUTFITS].find(
        (candidate) => candidate.id === id,
      );
      return outfit && !outfit.locked ? update(outfit.components, outfit.props) : false;
    },
    appearance_save_outfit: (request) => {
      if ("id" in request) {
        const outfit = outfits.find(
          (candidate) => candidate.id === request.id && candidate.source === "player",
        );
        return outfit
          ? { success: true, ...list() }
          : { success: false, error: "invalid", ...list() };
      }
      const name = typeof request.name === "string" ? request.name.trim() : "";
      if (name === "" || name.length > MAX_NAME_LENGTH)
        return { success: false, error: "invalid", ...list() };
      if (outfits.some((outfit) => outfit.name.toLowerCase() === name.toLowerCase()))
        return { success: false, error: "exists", ...list() };
      if (list().saved >= MAX_OUTFITS)
        return { success: false, error: "limit", ...list() };
      outfits.splice(list().saved, 0, {
        id: `player:${nextId++}`,
        name,
        source: "player",
        components: [],
        props: [],
      });
      return { success: true, ...list() };
    },
    appearance_random_outfit: () =>
      update(
        RANDOM_COMPONENTS.map((id) => [id, randomInt(0, 40), 0]),
        RANDOM_PROPS.map((id) => [
          id,
          Math.random() < RANDOM_PROP_CHANCE ? randomInt(0, 20) : -1,
          0,
        ]),
      ),
  };
}
