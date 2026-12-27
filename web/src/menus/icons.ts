import type { ComponentType } from 'react';
import { IconCheck, IconPlus, IconUser } from '@illume';
import {
  IconBag,
  IconBriefcase,
  IconCode,
  IconHand,
  IconHandOff,
  IconHanger,
  IconImport,
  IconPencil,
  IconPiece,
  IconRefresh,
  IconSave,
  IconShirt,
  IconSuitcase,
  IconTakeOff,
  IconTrash,
  IconTurn,
  type IconProps,
} from '../icons';

/** The Font Awesome names this resource and the boss menus use, drawn in the page's own line set */
export const ICONS: Record<string, ComponentType<IconProps>> = {
  'angle-left': IconTurn,
  'arrow-down': IconTakeOff,
  'bag-shopping': IconBag,
  box: IconSuitcase,
  briefcase: IconBriefcase,
  check: IconCheck,
  'file-import': IconImport,
  'floppy-disk': IconSave,
  hand: IconHand,
  'i-cursor': IconPencil,
  'pen-to-square': IconRefresh,
  plus: IconPlus,
  qrcode: IconCode,
  'share-nodes': IconHandOff,
  shirt: IconHanger,
  sliders: IconPencil,
  suitcase: IconSuitcase,
  tshirt: IconShirt,
  'trash-can': IconTrash,
  trash: IconTrash,
  user: IconUser,
};

/** Key in ICONS for "fa-solid fa-shirt", "fas fa-shirt" or "shirt" */
export const iconName = (icon: string): string => icon.slice(icon.lastIndexOf(' ') + 1).replace(/^fa-/, '');

/** For a name without an icon of its own */
export const OTHER_ICON = IconPiece;
