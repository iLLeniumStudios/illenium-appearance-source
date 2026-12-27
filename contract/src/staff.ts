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
  /** For the tops (component 11) */
  arms?: StaffArms;
}

export interface StaffArmsResponse extends Partial<AppearanceUpdate> {
  success: boolean;
  arms?: StaffArms;
}

export interface NuiCallbacksStaff {
  /** While it is on, the settings also hold the pieces the store does not sell */
  appearance_staff_mode: { request: { enabled: boolean }; response: StaffModeResponse };
  appearance_staff_slot: { request: { kind: ThumbnailKind; id: number }; response: StaffSlot };
  appearance_staff_stock: {
    request: { kind: ThumbnailKind; id: number; drawables: number[]; sold: boolean };
    response: { success: boolean; hidden: number[] };
  };
  /** The worn arms become the arms of the worn top; `reset` forgets what staff chose for it */
  appearance_staff_arms: { request: { reset?: boolean }; response: StaffArmsResponse };
}
