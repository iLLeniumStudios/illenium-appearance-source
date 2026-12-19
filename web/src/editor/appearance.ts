import type {
  AppearanceSettings,
  ComponentSettings,
  PedAppearance,
  PedComponent,
  PedProp,
  PropSettings,
} from '@illenium-appearance/contract';

/** A clothing slot: a component (0-11) or a prop (0-7) */
export type SlotKind = 'component' | 'prop';

export interface SlotRef {
  kind: SlotKind;
  id: number;
}

export interface SlotValue {
  drawable: number;
  texture: number;
}

/** Shared by component and prop settings */
export interface SlotSettings {
  drawable: { min: number; max: number };
  texture: { min: number; max: number };
  blacklist: { drawables: number[]; textures: number[] };
}

export const FREEMODE_MALE = 'mp_m_freemode_01';
export const FREEMODE_FEMALE = 'mp_f_freemode_01';

export const isFreemode = (model: string | undefined): boolean => model === FREEMODE_MALE || model === FREEMODE_FEMALE;

export const slotKey = ({ kind, id }: SlotRef): string => `${kind}:${id}`;

/** Drawable and texture the look wears in a slot; props without one are drawable -1 */
export function slotValue(appearance: PedAppearance, { kind, id }: SlotRef): SlotValue {
  const found =
    kind === 'component'
      ? appearance.components.find(c => c.component_id === id)
      : appearance.props.find(p => p.prop_id === id);
  return found ? { drawable: found.drawable, texture: found.texture } : { drawable: kind === 'prop' ? -1 : 0, texture: 0 };
}

export function slotSettings(settings: AppearanceSettings, { kind, id }: SlotRef): SlotSettings | undefined {
  return kind === 'component'
    ? settings.components.find(c => c.component_id === id)
    : settings.props.find(p => p.prop_id === id);
}

/** The look with one slot replaced (a slot the look lacks is added); the input is not changed */
export function withSlot(appearance: PedAppearance, { kind, id }: SlotRef, value: SlotValue): PedAppearance {
  if (kind === 'component') {
    const component: PedComponent = { component_id: id, ...value };
    const others = appearance.components.filter(c => c.component_id !== id);
    return { ...appearance, components: [...others, component] };
  }
  const prop: PedProp = { prop_id: id, ...value };
  const others = appearance.props.filter(p => p.prop_id !== id);
  return { ...appearance, props: [...others, prop] };
}

/** Settings with the given component / prop settings replaced */
export function withSlotSettings(
  settings: AppearanceSettings,
  components: ComponentSettings[],
  props: PropSettings[] = [],
): AppearanceSettings {
  const componentIds = new Set(components.map(c => c.component_id));
  const propIds = new Set(props.map(p => p.prop_id));
  return {
    ...settings,
    components: [...settings.components.filter(c => !componentIds.has(c.component_id)), ...components],
    props: [...settings.props.filter(p => !propIds.has(p.prop_id)), ...props],
  };
}

/** Every drawable from min to max the blacklist allows, in order */
export function allowedValues(min: number, max: number, blacklisted: readonly number[] = []): number[] {
  const blocked = new Set(blacklisted);
  const values: number[] = [];
  for (let value = min; value <= max; value++) {
    if (!blocked.has(value)) values.push(value);
  }
  return values;
}

/**
 * Texture blacklists depend on the drawable, so the texture kept or forced on a drawable change can be blacklisted:
 * the first allowed texture instead (never -1, the "no prop" texture props report as their minimum)
 */
export function allowedTexture(texture: number, settings: Pick<SlotSettings, 'texture' | 'blacklist'>): number {
  const { textures } = settings.blacklist;
  if (!textures.includes(texture) && texture <= settings.texture.max) return texture;
  for (let candidate = Math.max(settings.texture.min, 0); candidate <= settings.texture.max; candidate++) {
    if (!textures.includes(candidate)) return candidate;
  }
  return texture;
}

/** Changed slots between two looks of the same model: what "revert all" puts back */
export function changedSlots(initial: PedAppearance, current: PedAppearance, slots: readonly SlotRef[]): SlotRef[] {
  return slots.filter(slot => {
    const before = slotValue(initial, slot);
    const now = slotValue(current, slot);
    return before.drawable !== now.drawable || (now.drawable >= 0 && before.texture !== now.texture);
  });
}
