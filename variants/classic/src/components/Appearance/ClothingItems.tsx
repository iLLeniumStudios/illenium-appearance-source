import { createContext, useContext } from 'react';
import styled, { css } from 'styled-components';
import { FiArrowDown, FiFilter } from 'react-icons/fi';
import {
  clothingCart,
  clothingPieceStatus,
  clothingSlotPrice,
  clothingSlotRule,
  findOwnedClothingPiece,
  isFreeClothingPiece,
  ownedClothingDrawables,
  ownedClothingTextures,
  type BlacklistSettings,
  type ClothingItemsSettings,
  type ClothingPiece,
  type ClothingPieceKind,
  type ClothingPieceStatus,
  type Locales,
  type PedAppearance,
} from '@illenium-appearance/contract';

import { useNuiState } from '../../hooks/nuiState';

// Clothing as inventory items (feature `clothingItems`): ownership badges, take-off buttons, the wardrobe's "owned only"
// filter and the shop cart. The server applies the same rules on save (docs/nui-contract.md "Clothing items").

export interface ClothingItemsState {
  settings: ClothingItemsSettings;
  /** Steppers and thumbnails only offer owned and free pieces */
  ownedOnly: boolean;
  /** The look the visit started with: its pieces stay selectable and cost nothing */
  initial: PedAppearance;
}

/** undefined hides every clothing item control */
export const ClothingItemsContext = createContext<ClothingItemsState | undefined>(undefined);

interface SlotSettings {
  drawable: { min: number; max: number };
  texture: { min: number; max: number };
  blacklist: BlacklistSettings;
}

const initialSlot = (initial: PedAppearance, kind: ClothingPieceKind, id: number) =>
  kind === 'component'
    ? initial.components.find(c => c.component_id === id)
    : initial.props.find(p => p.prop_id === id);

const complement = (min: number, max: number, allowed: Set<number>, blacklisted: number[]) => {
  const values = [...blacklisted];
  for (let value = min; value <= max; value++) {
    if (!allowed.has(value)) values.push(value);
  }
  return values;
};

/**
 * Slot settings for the "owned only" filter: drawables and textures the character neither owns nor wears nor gets for free
 * join the blacklist, so the steppers and the thumbnail grid skip them (config blacklists / whitelists still apply).
 */
export function ownedOnlySettings<T extends SlotSettings>(
  state: ClothingItemsState | undefined,
  kind: ClothingPieceKind,
  id: number,
  slotSettings: T,
  drawable: number,
): T {
  if (!state?.ownedOnly || state.settings.mode === 'free' || clothingSlotRule(state.settings, kind, id)?.all) return slotSettings;

  const start = initialSlot(state.initial, kind, id);
  const drawables = new Set(ownedClothingDrawables(state.settings, kind, id));
  if (start) drawables.add(start.drawable);

  let textures: number[] = slotSettings.blacklist.textures;
  if (!isFreeClothingPiece(state.settings, { kind, id, drawable, texture: 0 })) {
    const allowed = new Set(ownedClothingTextures(state.settings, kind, id, drawable));
    if (start && start.drawable === drawable) allowed.add(start.texture);
    textures = complement(slotSettings.texture.min, slotSettings.texture.max, allowed, textures);
  }

  return {
    ...slotSettings,
    blacklist: {
      drawables: complement(slotSettings.drawable.min, slotSettings.drawable.max, drawables, slotSettings.blacklist.drawables),
      textures,
    },
  };
}

const COMPONENT_LOCALE_KEYS: Record<number, keyof Locales['components']> = {
  1: 'mask',
  3: 'upperBody',
  4: 'lowerBody',
  5: 'bags',
  6: 'shoes',
  7: 'scarfAndChains',
  8: 'shirt',
  9: 'bodyArmor',
  10: 'decals',
  11: 'jackets',
};

const PROP_LOCALE_KEYS: Record<number, keyof Locales['props']> = {
  0: 'hats',
  1: 'glasses',
  2: 'ear',
  6: 'watches',
  7: 'bracelets',
};

const pieceLabel = (locales: Locales, settings: ClothingItemsSettings, piece: ClothingPiece) => {
  const owned = findOwnedClothingPiece(settings, piece);
  if (owned) return owned.label;
  const slot =
    piece.kind === 'component'
      ? (locales.components[COMPONENT_LOCALE_KEYS[piece.id]] as string | undefined)
      : (locales.props[PROP_LOCALE_KEYS[piece.id]] as string | undefined);
  return `${slot ?? piece.kind} #${piece.drawable}${piece.texture > 0 ? ` (${piece.texture})` : ''}`;
};

const formatCount = (template: string, value: number) => template.replace('%d', String(value));

const STATUS_COLORS: Record<ClothingPieceStatus, string> = {
  worn: '105, 219, 124',
  owned: '77, 171, 247',
  free: '173, 181, 189',
  buy: '255, 212, 59',
  missing: '255, 107, 107',
};

const Bar = styled.div`
  width: 100%;

  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;

  margin-top: 8px;
`;

const Badge = styled.span<{ $color: string }>`
  padding: 2px 8px;
  border-radius: 10px;

  font-size: 12px !important;
  font-weight: 400;
  color: rgba(${({ $color }) => $color}, 1) !important;
  background: rgba(${({ $color }) => $color}, 0.15);
  border: 1px solid rgba(${({ $color }) => $color}, 0.45);
`;

const SmallButton = styled.button<{ $active?: boolean }>`
  display: flex;
  align-items: center;
  gap: 4px;

  padding: 3px 8px;

  font-size: 12px;
  color: rgba(${props => props.theme.fontColor || '255, 255, 255'}, 0.9);

  border: 1px solid transparent;
  border-radius: ${props => props.theme.borderRadius || '4px'};
  outline: 0;

  background: rgba(${props => props.theme.secondaryBackground || '0, 0, 0'}, 0.7);
  cursor: pointer;

  &:hover {
    background: rgba(${props => props.theme.primaryBackground || '0, 0, 0'}, 0.9);
  }

  ${({ $active }) =>
    $active &&
    css`
      border-color: rgba(${props => props.theme.primaryBackgroundSelected || '255, 255, 255'}, 0.8);
    `}
`;

interface ClothingItemBarProps {
  kind: ClothingPieceKind;
  id: number;
  drawable: number;
  texture: number;
  /** Puts on the slot's take-off drawable */
  onTakeOff: (drawable: number) => void;
}

/** Ownership of the selected piece and a take-off button, under a slot's steppers */
export const ClothingItemBar = ({ kind, id, drawable, texture, onTakeOff }: ClothingItemBarProps) => {
  const state = useContext(ClothingItemsContext);
  const { locales } = useNuiState();
  if (!state || !locales) return null;

  const { settings } = state;
  if (clothingSlotRule(settings, kind, id)?.all) return null;

  const start = initialSlot(state.initial, kind, id);
  const unchanged = start && start.drawable === drawable && (drawable < 0 || start.texture === texture);
  const piece = { kind, id, drawable, texture };
  const status: ClothingPieceStatus = unchanged && !isFreeClothingPiece(settings, piece) ? 'worn' : clothingPieceStatus(settings, piece);
  const owned = findOwnedClothingPiece(settings, piece);
  const text = {
    worn: locales.clothingItems.worn,
    owned: owned && owned.count > 1 ? `${locales.clothingItems.owned} ×${owned.count}` : locales.clothingItems.owned,
    free: locales.clothingItems.free,
    buy: formatCount(locales.clothingItems.buy, clothingSlotPrice(settings, kind, id)),
    missing: locales.clothingItems.missing,
  }[status];

  const takeOff = kind === 'prop' ? -1 : clothingSlotRule(settings, kind, id)?.takeOff;

  return (
    <Bar>
      <Badge $color={STATUS_COLORS[status]}>{text}</Badge>
      {takeOff !== undefined && takeOff !== drawable && (
        <SmallButton onClick={() => onTakeOff(takeOff)}>
          <FiArrowDown size={12} />
          {locales.clothingItems.takeOff}
        </SmallButton>
      )}
    </Bar>
  );
};

interface ClothingItemsToolbarProps {
  ownedOnly: boolean;
  onToggleOwnedOnly: () => void;
}

/** "Owned only" filter for shops and the wardrobe */
export const ClothingItemsToolbar = ({ ownedOnly, onToggleOwnedOnly }: ClothingItemsToolbarProps) => {
  const state = useContext(ClothingItemsContext);
  const { locales } = useNuiState();
  if (!state || !locales || state.settings.mode === 'free') return null;

  return (
    <Bar style={{ margin: '0 0 10px 0' }}>
      <SmallButton $active={ownedOnly} onClick={onToggleOwnedOnly} aria-pressed={ownedOnly}>
        <FiFilter size={12} />
        {locales.clothingItems.ownedOnly}
      </SmallButton>
    </Bar>
  );
};

const CartContainer = styled.div`
  width: 100%;

  display: flex;
  flex-direction: column;
  gap: 4px;

  margin-top: 10px;
  padding: 10px;
  border-radius: ${props => props.theme.borderRadius || '4px'};

  color: rgba(${props => props.theme.fontColor || '255, 255, 255'}, 1);
  background: rgba(${props => props.theme.secondaryBackground || '0, 0, 0'}, 0.7);

  > p {
    margin: 0 0 4px 0;
    font-weight: 500;
  }
`;

const CartLine = styled.div<{ $muted?: boolean; $total?: boolean; $warning?: boolean }>`
  display: flex;
  justify-content: space-between;
  gap: 8px;

  font-size: 13px;
  font-weight: ${({ $total }) => ($total ? 600 : 300)};
  opacity: ${({ $muted }) => ($muted ? 0.7 : 1)};
  color: ${({ $warning }) => ($warning ? 'rgb(255, 107, 107)' : 'inherit')};

  ${({ $total }) =>
    $total &&
    css`
      margin-top: 4px;
      padding-top: 4px;
      border-top: 1px solid rgba(255, 255, 255, 0.15);
    `}
`;

/** What saving takes, buys and charges (shop) or puts back (wardrobe) */
export const ClothingCartPanel = ({ current }: { current: PedAppearance }) => {
  const state = useContext(ClothingItemsContext);
  const { locales } = useNuiState();
  if (!state || !locales || state.settings.mode === 'free') return null;

  const { settings } = state;
  const cart = clothingCart(settings, state.initial, current);
  const shop = settings.mode === 'shop';

  return (
    <CartContainer>
      <p>{locales.clothingItems.cart}</p>
      {cart.lines.length === 0 && <CartLine $muted>{locales.clothingItems.cartEmpty}</CartLine>}
      {cart.lines.map(line => (
        <CartLine key={`${line.piece.kind}:${line.piece.id}`} $warning={line.status === 'missing'}>
          <span>{pieceLabel(locales, settings, line.piece)}</span>
          <span>
            {line.status === 'buy'
              ? `$${line.price}`
              : line.status === 'owned'
                ? locales.clothingItems.fromInventory
                : locales.clothingItems.missing}
          </span>
        </CartLine>
      ))}
      {shop && (
        <>
          <CartLine $muted>
            <span>{locales.clothingItems.storeFee}</span>
            <span>${settings.basePrice}</span>
          </CartLine>
          <CartLine $total>
            <span>{locales.clothingItems.total}</span>
            <span>${cart.total}</span>
          </CartLine>
        </>
      )}
      {cart.missing > 0 && <CartLine $warning>{formatCount(locales.clothingItems.missingWarning, cart.missing)}</CartLine>}
    </CartContainer>
  );
};

/** The save confirmation's text with the shop total or the wardrobe's missing pieces */
export const saveDescription = (
  locales: Locales,
  state: ClothingItemsState | undefined,
  current: PedAppearance,
): string => {
  const description = locales.modal.save.description;
  if (!state || state.settings.mode === 'free') return description;
  const cart = clothingCart(state.settings, state.initial, current);
  if (state.settings.mode === 'shop') return `${description} — ${locales.clothingItems.total}: $${cart.total}`;
  return cart.missing > 0 ? `${description} — ${formatCount(locales.clothingItems.missingWarning, cart.missing)}` : description;
};
