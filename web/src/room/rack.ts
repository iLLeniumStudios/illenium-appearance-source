import {
  clothingSlotRule,
  isFreeClothingPiece,
  ownedClothingDrawables,
  ownedClothingTextures,
  type ClothingItemsSettings,
  type PedHeadOverlayValue,
  type Tattoo,
} from '@illenium-appearance/contract';
import { allowedValues, isFreemode, slotSettings, slotValue, type SlotRef, type SlotValue } from '../editor/appearance';
import type { ImageRef } from '../editor/thumbnails';
import { FADE_ZONE } from '../editor/tattooList';
import type { RangeSettings } from '../ui/Range';
import type { AppLocales } from '../locales/en';
import { OVERLAYS, type Section } from '../sections';
import type { RoomContextValue } from './context';
import { eyeColorName } from './eyes';

/** "Nothing": no prop, no beard; the metal end of the tape */
export const NOTHING = -1;

/** Colours of the chosen style (hair dye, makeup), as the game's palette */
export interface Dye {
  label: string;
  colours: readonly number[][];
  value: number;
  pick(value: number): void;
}

/** A list of numbered things to choose one of: a clothing slot, hair, a beard, eye colours. The tape and the wall draw it. */
export interface Rack {
  label: string;
  /** Every number the player may pick, without NOTHING */
  values: readonly number[];
  /** The part can be left bare */
  nothing: boolean;
  value: number;
  /** What the visit started with */
  initial: number;
  pick(value: number): void;
  /** Where its pictures and prices come from; undefined: it has none */
  image: ImageRef | undefined;
  /** Colours (textures) of the chosen piece */
  shades: { values: readonly number[]; value: number; pick(value: number): void };
  dyes: readonly Dye[];
  strength?: { settings: RangeSettings; value: number; change(value: number): void };
  /** The barber's fade under the hair */
  fades?: { list: readonly Tattoo[]; value: number; pick(index: number): void };
  /** Fixed names (eye colours); clothes take theirs from the game */
  name?(value: number): string;
  /** Favourites are kept under this key */
  scope: string;
  /** Pieces that cost nothing here because the character owns them; undefined: the server has no clothing items */
  owned?: ReadonlySet<number>;
  /** Groups of the slot (Config.ClothingGroups) */
  groups: readonly { id: number; label: string; drawables: readonly number[] }[];
  /** Back to what the visit started with */
  putBack(): void;
  /** Takes the piece off; undefined: the part always wears something */
  takeOff?(): void;
}

const NO_SHADES = { values: [], value: 0, pick: () => undefined };
const NO_EXTRAS = { dyes: [], groups: [] };

/** Drawables the character owns or gets for free, plus the one the visit started with; undefined: nothing to tell apart */
export function ownedDrawables(
  items: ClothingItemsSettings | undefined,
  slot: SlotRef,
  initial: SlotValue,
): Set<number> | undefined {
  if (!items || items.mode === 'free' || clothingSlotRule(items, slot.kind, slot.id)?.all) return undefined;
  const owned = new Set(ownedClothingDrawables(items, slot.kind, slot.id));
  owned.add(initial.drawable);
  return owned;
}

/** What taking a slot's piece off puts on; undefined: it cannot be taken off here */
export const takeOffDrawable = (items: ClothingItemsSettings | undefined, slot: SlotRef): number | undefined =>
  slot.kind === 'prop' ? NOTHING : items ? clothingSlotRule(items, slot.kind, slot.id)?.takeOff : undefined;

type Source = Pick<RoomContextValue, 'editor' | 'actions' | 'has'>;

function slotRack(section: Section & { kind: 'slot' }, { editor, actions, has }: Source): Rack | undefined {
  const { slot } = section;
  const settings = slotSettings(editor.settings, slot);
  if (!settings) return undefined;
  const now = slotValue(editor.data, slot);
  const before = slotValue(editor.initial, slot);
  const items = has('clothingItems') ? editor.settings.clothingItems : undefined;
  const takeOff = takeOffDrawable(items, slot);
  const wear = (value: SlotValue) => void actions.changeSlot(slot, value);
  // Owned only in this colour: start with one the character has
  const textureOf = (drawable: number) => {
    if (drawable === before.drawable) return before.texture;
    const free = !items || isFreeClothingPiece(items, { ...slot, drawable, texture: 0 });
    return free ? 0 : (ownedClothingTextures(items, slot.kind, slot.id, drawable)[0] ?? 0);
  };
  let textures =
    now.drawable < 0
      ? []
      : allowedValues(Math.max(0, settings.texture.min), settings.texture.max, settings.blacklist.textures);
  // The wardrobe offers a piece in the colours the character has of it
  if (
    items?.mode === 'wardrobe' &&
    now.drawable >= 0 &&
    !isFreeClothingPiece(items, { ...slot, drawable: now.drawable, texture: 0 })
  ) {
    const own = new Set(ownedClothingTextures(items, slot.kind, slot.id, now.drawable));
    if (before.drawable === now.drawable) own.add(before.texture);
    textures = textures.filter(texture => own.has(texture));
  }
  return {
    label: section.label,
    values: allowedValues(Math.max(0, settings.drawable.min), settings.drawable.max, settings.blacklist.drawables),
    nothing: settings.drawable.min < 0,
    value: now.drawable,
    initial: before.drawable,
    pick: drawable => wear({ drawable, texture: drawable < 0 ? 0 : textureOf(drawable) }),
    image: slot,
    shades: {
      values: textures,
      value: now.texture,
      pick: texture => wear({ drawable: now.drawable, texture }),
    },
    dyes: [],
    scope: `${editor.data.model}:${slot.kind}:${slot.id}`,
    owned: ownedDrawables(items, slot, before),
    groups: has('clothingGroups')
      ? (editor.settings.clothingGroups ?? []).filter(
          group => (slot.kind === 'component' ? group.component_id : group.prop_id) === slot.id,
        )
      : [],
    putBack: () => wear(before),
    takeOff:
      takeOff !== undefined && now.drawable !== takeOff ? () => wear({ drawable: takeOff, texture: 0 }) : undefined,
  };
}

function hairRack(section: Section, { editor, actions }: Source, locales: AppLocales): Rack {
  const settings = editor.settings.hair;
  const { hair } = editor.data;
  const strings = locales.headOverlays.hair;
  const list =
    isFreemode(editor.data.model) && !editor.config.automaticFade
      ? (editor.settings.tattoos.items[FADE_ZONE] ?? [])
      : [];
  const fade = editor.data.tattoos?.[FADE_ZONE]?.[0];
  return {
    ...NO_EXTRAS,
    label: section.label,
    values: allowedValues(settings.style.min, settings.style.max, settings.blacklist.drawables),
    nothing: false,
    value: hair.style,
    initial: editor.initial.hair.style,
    pick: style => void actions.changeHair({ style, texture: 0 }),
    image: { kind: 'component', id: 2 },
    shades: {
      values: allowedValues(Math.max(0, settings.texture.min), settings.texture.max, settings.blacklist.textures),
      value: hair.texture,
      pick: texture => void actions.changeHair({ texture }),
    },
    dyes: [
      {
        label: strings.color,
        colours: settings.color.items,
        value: hair.color,
        pick: color => void actions.changeHair({ color }),
      },
      {
        label: strings.highlight,
        colours: settings.highlight.items,
        value: hair.highlight,
        pick: highlight => void actions.changeHair({ highlight }),
      },
    ],
    fades:
      list.length > 0
        ? {
            list,
            value: list.findIndex(entry => entry.name === fade?.name),
            pick: index => void actions.changeFade(index < 0 ? undefined : { ...list[index] }),
          }
        : undefined,
    scope: `${editor.data.model}:hair`,
    putBack: () => void actions.changeHair(editor.initial.hair),
  };
}

function overlayRack(
  section: Section & { kind: 'overlay' },
  { editor, actions }: Source,
  locales: AppLocales,
): Rack | undefined {
  const key = section.overlay;
  const settings = editor.settings.headOverlays[key];
  if (!settings) return undefined;
  const bare: PedHeadOverlayValue = { style: 0, opacity: 0 };
  const now = editor.data.headOverlays[key] ?? bare;
  const before = editor.initial.headOverlays[key] ?? bare;
  const colours = settings.color?.items ?? [];
  return {
    ...NO_EXTRAS,
    label: section.label,
    values: allowedValues(settings.style.min, settings.style.max),
    nothing: true,
    // The game has no "none" style: an invisible overlay is a bare face
    value: now.opacity > 0 ? now.style : NOTHING,
    initial: before.opacity > 0 ? before.style : NOTHING,
    pick: style =>
      actions.changeHeadOverlay(
        key,
        style === NOTHING
          ? { opacity: 0 }
          : { style, opacity: now.opacity > 0 ? now.opacity : before.opacity || settings.opacity.max },
      ),
    image: { kind: 'overlay', id: OVERLAYS.find(overlay => overlay.key === key)?.index ?? 0 },
    shades: NO_SHADES,
    dyes:
      colours.length > 0
        ? [
            {
              label: locales.headOverlays.color,
              colours,
              value: now.color ?? 0,
              pick: color => actions.changeHeadOverlay(key, { color }),
            },
          ]
        : [],
    strength: {
      settings: settings.opacity,
      value: now.opacity,
      change: opacity => actions.changeHeadOverlay(key, { opacity }),
    },
    scope: `${editor.data.model}:overlay:${key}`,
    putBack: () => actions.changeHeadOverlay(key, before),
    takeOff: now.opacity > 0 ? () => actions.changeHeadOverlay(key, { opacity: 0 }) : undefined,
  };
}

function eyesRack(section: Section, { editor, actions }: Source): Rack {
  return {
    ...NO_EXTRAS,
    label: section.label,
    values: allowedValues(editor.settings.eyeColor.min, editor.settings.eyeColor.max),
    nothing: false,
    value: editor.data.eyeColor,
    initial: editor.initial.eyeColor,
    pick: actions.changeEyeColor,
    image: undefined,
    shades: NO_SHADES,
    name: eyeColorName,
    scope: `${editor.data.model}:eyes`,
    putBack: () => actions.changeEyeColor(editor.initial.eyeColor),
  };
}

/** The rack of a row of the body list; undefined: the row opens something else (a panel, the outfits, the tattoos) */
export function buildRack(section: Section, source: Source, locales: AppLocales): Rack | undefined {
  if (section.kind === 'slot') return slotRack(section, source);
  if (section.kind === 'hair') return hairRack(section, source, locales);
  if (section.kind === 'overlay') return overlayRack(section, source, locales);
  if (section.kind === 'eyes') return eyesRack(section, source);
  return undefined;
}
