import type {
  AppearanceSettings,
  ChangeComponentResult,
  CustomizationConfig,
  HairSettings,
  PedAppearance,
  PedComponent,
  PedFaceFeatures,
  PedHair,
  PedHeadBlend,
  PedHeadOverlays,
  PedProp,
  PropSettings,
  Tattoo,
  TattooList,
} from "./appearance";
import type { DraftNotice, EditorMenu, NuiCallbacksV2 } from "./api2";
import type { InterfaceMessages, NuiCallbacksInterface } from "./interface";
import type { NuiCallbacksStaff } from "./staff";
import type { NuiCallbacksStudio, StudioMessages } from "./studio";
import type { Locales } from "./locales";
import type {
  EditorOutfitList,
  SaveOutfitRequest,
  SaveOutfitResponse,
  StarterOutfitList,
} from "./outfits";
import type { ThemeConfiguration } from "./theme";

// The NUI contract every UI variant implements; docs/nui-contract.md describes each entry in prose.

/**
 * Optional capabilities. The server enables a feature through its config; a variant reports the ones it implements
 * through `appearance_ui_ready`. Lua only relies on a feature that is both enabled and reported.
 */
export type UIFeature =
  | "orbitCamera"
  | "randomize"
  | "clothingGroups"
  | "autoArms"
  | "pedsInClothingShops"
  | "clothingItems"
  | "outfitsInEditor"
  | "starterOutfits"
  | "randomOutfit"
  | "faceImportExport"
  | "cameraLight"
  | "cameraPoses"
  | "cameraTurnPed"
  | "thumbnails"
  // NUI API 2 (illenium-appearance docs/nui-api.md)
  | "cart"
  | "paymentAccounts"
  | "thumbnailApi"
  | "clothingNames"
  | "drafts"
  | "outfitManagement"
  | "outfitSharing"
  | "issuedOutfits"
  // Fitting room: the view moves aside for the page's own panels; outfits on live figures next to the ped
  | "viewShift"
  | "outfitFigures"
  // Editor menus "outfits" and "locker": outfit and locker rooms open in the editor instead of a menu
  | "outfitRooms"
  // Staff in a clothing store: its stock and the arms of the tops (staff.ts)
  | "staffMode"
  // Menus, dialogs, notices, key hints and progress bars (interface.ts)
  | "interface"
  // Capture studio panel (studio.ts)
  | "studio";

export const UI_FEATURES: readonly UIFeature[] = [
  "orbitCamera",
  "randomize",
  "clothingGroups",
  "autoArms",
  "pedsInClothingShops",
  "clothingItems",
  "outfitsInEditor",
  "cameraLight",
  "cameraPoses",
  "cameraTurnPed",
  "thumbnails",
  "starterOutfits",
  "randomOutfit",
  "faceImportExport",
  "cart",
  "paymentAccounts",
  "thumbnailApi",
  "clothingNames",
  "drafts",
  "outfitManagement",
  "outfitSharing",
  "issuedOutfits",
  "viewShift",
  "outfitFigures",
  "outfitRooms",
  "staffMode",
  "interface",
  "studio",
];

/** `true`: enabled by the server and reported by the running variant. Missing keys mean disabled. */
export type UIFeatureFlags = Partial<Record<UIFeature, boolean>>;

export type CameraKey = "default" | "current" | "head" | "body" | "bottom";

export type ClothesKey = "head" | "body" | "bottom";

export interface GetUIResponse {
  variant: string;
}

export interface UIReadyRequest {
  variant: string;
  version: string;
  features: UIFeature[];
}

/** `none` stands still; `idle` is the character creator's idle loop (male / female) */
export type CameraPose = "none" | "idle" | "armsOut" | "handsUp";

export const CAMERA_POSES: readonly CameraPose[] = [
  "none",
  "idle",
  "armsOut",
  "handsUp",
];

/** Editor camera extras as Lua starts them for this visit */
export interface CameraDisplayState {
  /** Key light on the ped is on (feature `cameraLight`) */
  light: boolean;
  /** Active pose (feature `cameraPoses`) */
  pose: CameraPose;
}

export interface OrbitCameraDelta {
  /** degrees around the ped */
  yaw: number;
  /** degrees of tilt, positive = view from higher up; optional (older UIs move the look-at height only) */
  pitch?: number;
  /** degrees to turn the ped itself, positive = counter-clockwise; ignored unless feature `cameraTurnPed` is active */
  pedYaw?: number;
  /** metres to raise the view */
  height: number;
  /** wheel steps, positive = further away */
  zoom: number;
}

/** Tattoo shop purchase (charged per tattoo) or a hair fade change (plain list, free) */
export type ApplyTattooRequest =
  { tattoo: Tattoo; updatedTattoos: TattooList } | TattooList;

export interface AppearanceUpdate {
  appearanceSettings: AppearanceSettings;
  appearanceData: PedAppearance;
}

type Empty = Record<string, never>;

/**
 * Every NUI callback: posted as JSON to https://<resource>/<name>; `response` is the JSON body Lua answers with.
 * NUI API 2 callbacks (api2.ts) are included; a 6.x resource answers them with `1` or not at all.
 */
export interface NuiCallbacks extends NuiCallbacksV2, NuiCallbacksStaff, NuiCallbacksInterface, NuiCallbacksStudio {
  appearance_get_ui: { request: Empty; response: GetUIResponse };
  appearance_ui_ready: { request: UIReadyRequest; response: 1 };
  appearance_get_locales: { request: Empty; response: Locales };
  appearance_get_settings: {
    request: Empty;
    response: { appearanceSettings: AppearanceSettings };
  };
  appearance_get_data: {
    request: Empty;
    response: { config: CustomizationConfig; appearanceData: PedAppearance };
  };
  get_theme_configuration: { request: Empty; response: ThemeConfiguration };
  appearance_set_camera: { request: CameraKey; response: 1 };
  appearance_turn_around: { request: Empty; response: 1 };
  appearance_rotate_camera: { request: "left" | "right"; response: 1 };
  appearance_orbit_camera: { request: OrbitCameraDelta; response: 1 };
  appearance_set_light: { request: { enabled: boolean }; response: 1 };
  appearance_set_pose: { request: { pose: CameraPose }; response: 1 };
  rotate_left: { request: Empty; response: 1 };
  rotate_right: { request: Empty; response: 1 };
  appearance_change_model: { request: string; response: AppearanceUpdate };
  appearance_change_component: {
    request: PedComponent;
    response: ChangeComponentResult;
  };
  appearance_change_prop: { request: PedProp; response: PropSettings };
  appearance_change_head_blend: { request: PedHeadBlend; response: 1 };
  appearance_change_face_feature: { request: PedFaceFeatures; response: 1 };
  appearance_change_head_overlay: { request: PedHeadOverlays; response: 1 };
  appearance_change_hair: { request: PedHair; response: HairSettings };
  appearance_change_eye_color: { request: number; response: 1 };
  appearance_apply_tattoo: { request: ApplyTattooRequest; response: boolean };
  appearance_preview_tattoo: {
    request: { data: TattooList; tattoo: Tattoo };
    response: 1;
  };
  appearance_delete_tattoo: { request: TattooList; response: 1 };
  appearance_wear_clothes: {
    request: { data: PedAppearance; key: ClothesKey };
    response: 1;
  };
  appearance_remove_clothes: { request: ClothesKey; response: 1 };
  appearance_get_outfits: { request: Empty; response: EditorOutfitList };
  /** `false`: unknown outfit or not allowed in this menu */
  appearance_apply_outfit: {
    request: { id: string };
    response: AppearanceUpdate | false;
  };
  appearance_save_outfit: {
    request: SaveOutfitRequest;
    response: SaveOutfitResponse;
  };
  appearance_get_starter_outfits: {
    request: Empty;
    response: StarterOutfitList;
  };
  appearance_random_outfit: { request: Empty; response: AppearanceUpdate };
  appearance_save: { request: PedAppearance; response: 1 };
  appearance_exit: { request: Empty; response: 1 };
}

export type NuiCallbackName = keyof NuiCallbacks;
export type NuiRequest<K extends NuiCallbackName> = NuiCallbacks[K]["request"];
export type NuiResponse<K extends NuiCallbackName> =
  NuiCallbacks[K]["response"];

export interface DisplayPayload {
  /** Load settings before data instead of in parallel (Config.AsynchronousLoading) */
  asynchronous: boolean;
  /** Camera extras state at open; absent from resources without them */
  camera?: CameraDisplayState;
  /** Absent when the resource predates feature negotiation */
  features?: UIFeatureFlags;
  /** NUI API 2: `2`; absent from 6.x resources (use only the 6.x contract then) */
  api?: 2;
  /** NUI API 2: which editor this is; absent for editors other resources open with their own config */
  menu?: EditorMenu;
  /** NUI API 2 (feature `staffMode`): opens in staff mode */
  staff?: boolean;
  /** NUI API 2 (feature `drafts`): a crash-safe draft of this editor was put back on the ped */
  draft?: DraftNotice;
  /** NUI API 2: day or night by the game clock at open (07:00-19:59 is day); an Illume theme with light "auto" uses it */
  light?: "day" | "night";
}

/** Every Lua -> NUI message: `window` receives a MessageEvent whose data is `{ type, payload }`. */
export interface NuiMessages extends StudioMessages, InterfaceMessages {
  appearance_display: DisplayPayload;
  appearance_hide: Empty;
  /** The size of the interface changed (`ThemeConfiguration.scale`), also while an editor is open */
  appearance_scale: { scale: number };
  /** A controller button, as the key that does the same (Config.EditorController) */
  appearance_key: { key: string };
}

export type NuiMessageType = keyof NuiMessages;

export type NuiMessage = {
  [K in NuiMessageType]: { type: K; payload: NuiMessages[K] };
}[NuiMessageType];
