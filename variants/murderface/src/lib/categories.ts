// Clothing categories of the grid: murderface's tab order, gated by the menu config like the default variant's sections
import type { AppearanceSettings, CameraKey, ComponentConfig, CustomizationConfig, Locales, PropConfig } from '@illenium-appearance/contract';
import { allowedValues } from './blacklist';

export type SlotKind = 'component' | 'prop';

export interface Category {
  id: string;
  label: string;
  kind: SlotKind;
  /** component_id or prop_id */
  slot: number;
  camera: CameraKey;
  /** Clothing group (feature clothingGroups): only these drawables */
  drawables?: number[];
}

interface SlotDefinition {
  kind: SlotKind;
  slot: number;
  camera: CameraKey;
  config?: keyof ComponentConfig | keyof PropConfig;
  label: (t: Locales) => string;
}

const SLOTS: SlotDefinition[] = [
  { kind: 'component', slot: 0, camera: 'head', label: t => t.components.head },
  { kind: 'prop', slot: 0, camera: 'head', config: 'hats', label: t => t.props.hats },
  { kind: 'component', slot: 1, camera: 'head', config: 'masks', label: t => t.components.mask },
  { kind: 'component', slot: 11, camera: 'body', config: 'jackets', label: t => t.components.jackets },
  { kind: 'component', slot: 8, camera: 'body', config: 'shirts', label: t => t.components.shirt },
  { kind: 'component', slot: 3, camera: 'body', config: 'upperBody', label: t => t.components.upperBody },
  { kind: 'component', slot: 4, camera: 'bottom', config: 'lowerBody', label: t => t.components.lowerBody },
  { kind: 'component', slot: 5, camera: 'body', config: 'bags', label: t => t.components.bags },
  { kind: 'component', slot: 6, camera: 'bottom', config: 'shoes', label: t => t.components.shoes },
  { kind: 'component', slot: 7, camera: 'body', config: 'scarfAndChains', label: t => t.components.scarfAndChains },
  { kind: 'component', slot: 9, camera: 'body', config: 'bodyArmor', label: t => t.components.bodyArmor },
  { kind: 'component', slot: 10, camera: 'body', config: 'decals', label: t => t.components.decals },
  { kind: 'prop', slot: 1, camera: 'head', config: 'glasses', label: t => t.props.glasses },
  { kind: 'prop', slot: 2, camera: 'head', config: 'ear', label: t => t.props.ear },
  { kind: 'prop', slot: 6, camera: 'body', config: 'watches', label: t => t.props.watches },
  { kind: 'prop', slot: 7, camera: 'body', config: 'bracelets', label: t => t.props.bracelets },
];

const SCARF_AND_CHAINS = 7;

/** A slot the menu edits: section open, its toggle on, the tracker slot locked, the head only for non-freemode peds */
function slotOpen(definition: SlotDefinition, config: CustomizationConfig, isFreemode: boolean): boolean {
  if (definition.kind === 'component') {
    if (!config.components) return false;
    if (definition.slot === 0) return !isFreemode;
    if (definition.slot === SCARF_AND_CHAINS && config.hasTracker) return false;
    return config.componentConfig[definition.config as keyof ComponentConfig];
  }
  return config.props && config.propConfig[definition.config as keyof PropConfig];
}

export function buildCategories(
  config: CustomizationConfig,
  settings: AppearanceSettings,
  locales: Locales,
  isFreemode: boolean,
  withGroups: boolean,
): Category[] {
  const categories: Category[] = SLOTS.filter(definition => slotOpen(definition, config, isFreemode)).map(definition => ({
    id: `${definition.kind}-${definition.slot}`,
    label: definition.label(locales),
    kind: definition.kind,
    slot: definition.slot,
    camera: definition.camera,
  }));

  if (!withGroups) return categories;

  // Clothing groups follow their slot's section toggle (default variant: Components.tsx / Props.tsx)
  for (const group of settings.clothingGroups ?? []) {
    const kind: SlotKind = group.component_id !== undefined ? 'component' : 'prop';
    const slot = group.component_id ?? group.prop_id;
    const definition = SLOTS.find(item => item.kind === kind && item.slot === slot);
    if (slot === undefined || !definition || (kind === 'component' && slot === 0) || !slotOpen(definition, config, isFreemode)) continue;
    categories.push({ id: `group-${group.id}`, label: group.label, kind, slot, camera: definition.camera, drawables: group.drawables });
  }
  return categories;
}

/** Drawables a category offers, blacklist applied; props start with -1 (no prop) */
export function categoryDrawables(category: Category, settings: AppearanceSettings): number[] {
  const slotSettings =
    category.kind === 'component'
      ? settings.components.find(c => c.component_id === category.slot)
      : settings.props.find(p => p.prop_id === category.slot);
  if (!slotSettings) return [];

  const blacklisted = slotSettings.blacklist.drawables;
  if (category.drawables) return category.drawables.filter(drawable => !blacklisted.includes(drawable));
  return allowedValues(slotSettings.drawable, blacklisted);
}
