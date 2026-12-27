// Staff mode in the clothing stores (feature `staffMode`; illenium-appearance docs/nui-api.md "Staff mode"): staff choose
// in the open store which pieces it sells and which arms belong to a top. The server checks the permission on every change.
import type { AppearanceUpdate } from "./nui";
import type { ThumbnailKind } from "./thumbnails";

/** Where a top's arms come from: the game's data, staff, the config, the capture studio (still to review), or nowhere */
export type ArmsSource = "forced" | "staff" | "config" | "auto" | "review" | "none";

export interface StaffArms {
  source: ArmsSource;
  /** What the worn top gets by itself; absent when nothing is known */
  drawable?: number;
}

export interface StaffModeResponse extends Partial<AppearanceUpdate> {
  success: boolean;
  /** The editor belongs to a store, whose stock can be chosen */
  stock: boolean;
}

export interface StaffSlot {
  /** Drawables this store does not sell */
  hidden: number[];
  /** Drawables staff kept for some jobs or gangs */
  limited: number[];
  /** For the tops (component 11) */
  arms?: StaffArms;
}

export interface StaffArmsResponse extends Partial<AppearanceUpdate> {
  success: boolean;
  arms?: StaffArms;
}

export interface StaffGroup {
  type: "job" | "gang";
  name: string;
  label: string;
}

/** What staff wrote on a piece; it counts in every store. What is missing is as usual */
export interface StaffWriting {
  name?: string;
  price?: number;
  /** "#rrggbb" for the colour filter; absent: the colour of its picture, if it has one */
  colour?: string;
  /** Only these jobs and gangs are offered the piece; both empty: everybody */
  jobs: string[];
  gangs: string[];
}

export interface StaffPiece extends StaffWriting {
  success: boolean;
  /** What the piece costs here without a price of staff; absent where stores do not charge per piece */
  usualPrice?: number;
  /** Every job and gang of the server */
  groups: StaffGroup[];
}

/** notSold: it has a piece this store does not sell */
export type StaffOutfitError = "invalid" | "exists" | "limit" | "notSold" | "failed";

export interface NuiCallbacksStaff {
  /** While it is on, the settings also hold the pieces the store does not sell */
  appearance_staff_mode: { request: { enabled: boolean }; response: StaffModeResponse };
  appearance_staff_slot: { request: { kind: ThumbnailKind; id: number }; response: StaffSlot };
  appearance_staff_stock: {
    request: { kind: ThumbnailKind; id: number; drawables: number[]; sold: boolean };
    response: { success: boolean; hidden: number[] };
  };
  appearance_staff_piece: { request: { kind: ThumbnailKind; id: number; drawable: number }; response: StaffPiece };
  appearance_staff_save_piece: {
    request: { kind: ThumbnailKind; id: number; drawable: number } & StaffWriting;
    response: { success: boolean; limited?: number[] };
  };
  /** The worn clothes become an outfit the store sells: listed by `appearance_get_outfits` with source "store" */
  appearance_staff_save_outfit: { request: { name: string }; response: { success: boolean; id?: string; error?: StaffOutfitError } };
  appearance_staff_delete_outfit: { request: { id: string }; response: { success: boolean } };
  /** The worn arms become the arms of the worn top; `reset` forgets what staff chose for it */
  appearance_staff_arms: { request: { reset?: boolean }; response: StaffArmsResponse };
}
