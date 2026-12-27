// NUI API 2 (illenium-appearance docs/nui-api.md): cart and payment, the thumbnail API, drafts and outfit management.
// It extends the 6.x contract (nui.ts), which stays valid. Prices, ownership, permissions and distances come from the
// server: the UI shows them and sends intents, it never computes them.
import type { PedAppearance } from "./appearance";
import type { AppearanceUpdate } from "./nui";
import type { ThumbnailKind, ThumbnailSlotKind } from "./thumbnails";

/** `appearance_display.api` of a resource that speaks this API; absent on 6.x resources */
export const NUI_API_VERSION = 2;

/** Which editor `appearance_display` opens; absent for editors other resources open with their own config */
export type EditorMenu =
  | "creation"
  | "clothing"
  | "barber"
  | "tattoo"
  | "surgeon"
  | "pedMenu"
  | "wardrobe"
  /** The player's outfits, opened from a clothing room or outfit menu: `appearance_wear_outfit` ends it */
  | "outfits"
  /** The work outfits of a job or gang (a locker room) */
  | "locker"
  | (string & {});

/** A draft of this editor was put back on the ped (feature `drafts`) */
export interface DraftNotice {
  /** Unix seconds */
  savedAt: number;
}

// Cart and payment (features `cart`, `paymentAccounts`)

/**
 * free: costs nothing; owned: already in the inventory (free); buy: bought on save for `price`; missing: wardrobe piece
 * not owned (reverts on save); blocked: the player may not buy it (reverts on save)
 */
export type CartLineStatus = "free" | "owned" | "buy" | "missing" | "blocked";

export interface CartLine {
  kind: ThumbnailKind;
  /** Component or prop id */
  id: number;
  drawable: number;
  texture: number;
  /** Localised piece name ("Top #20 (1)") */
  label: string;
  price: number;
  status: CartLineStatus;
}

/** `appearance_get_cart`: what saving the look on the ped charges now, priced by the server exactly as the save */
export interface Quote {
  /** Store price (Config.<Type>Cost or the store's cost) */
  base: number;
  /** base + every line's price */
  total: number;
  /** Account the save charges ("cash", "bank", ...) */
  account: string;
  /** Accounts the server offers (Config.ShopPayment.accounts) */
  accounts: string[];
  /** The account cannot pay the total; absent from resources that do not say */
  short?: boolean;
  /** Clothing shops: one per changed slot ("tried on"); other shops: [] */
  lines: CartLine[];
}

/** `{}` outside a shop or when the server refuses the look */
export type QuoteResponse = Quote | Record<string, never>;

export const isQuote = (value: QuoteResponse | null | undefined): value is Quote =>
  typeof value === "object" && value !== null && typeof (value as Partial<Quote>).total === "number";

// Thumbnail API (feature `thumbnailApi`): images taken in game by the capture studio

/** At most this many drawables per `appearance_get_thumbnails` call */
export const THUMBNAIL_PAGE_SIZE = 200;
/** Largest `appearance_get_thumbnail_preload` radius Lua honours */
export const THUMBNAIL_PRELOAD_MAX_RADIUS = 12;

export interface ThumbnailRangeRequest {
  kind: ThumbnailSlotKind;
  id: number;
  /** First drawable (default 0) */
  from?: number;
  /** Last drawable, inclusive (default from + 199) */
  to?: number;
}

export interface ThumbnailEntry {
  drawable: number;
  url: string;
  /** Textures with their own image; the others show texture 0's */
  textures: number[];
  /** Main colour ("#rrggbb") per texture, where the capture measured one */
  colours?: Record<string, string>;
}

/** Price of a new piece (texture 0), by the server's rules: the same the quote and the purchase use */
export interface ThumbnailPrice {
  drawable: number;
  price: number;
}

export interface ThumbnailPage {
  /** Drawables of the range that have an image (feature `thumbnailApi`; empty without it); the others are left out */
  entries: ThumbnailEntry[];
  /** Drawables of the slot on this ped */
  count: number;
  /** Every drawable of the range, in clothing stores that price per piece (feature `cart`); free pieces cost 0 */
  prices?: ThumbnailPrice[];
  /** Colours ("#rrggbb") staff gave pieces, for the whole slot; they count over the measured `colours` */
  marked?: { drawable: number; colour: string }[];
}

export interface ThumbnailRequest {
  kind: ThumbnailSlotKind;
  id: number;
  drawable: number;
  texture: number;
}

// Game clothing names (feature `clothingNames`): base-game and DLC pieces named from the game's shop data

/** At most this many drawables per `appearance_get_clothing_names` call */
export const CLOTHING_NAMES_PAGE_SIZE = 1000;

export interface ClothingName {
  drawable: number;
  name: string;
}

// Outfit management (features `outfitManagement`, `outfitSharing`, `issuedOutfits`); ids from appearance_get_outfits

export interface RenameOutfitResponse {
  success: boolean;
  error?: "exists";
}

export interface NearbyPlayer {
  /** Server id */
  id: number;
  name: string;
  /** Metres, one decimal */
  distance: number;
}

export type IssueOutfitError =
  | "invalid"
  | "notMember"
  | "notAllowed"
  | "gone"
  | "wrongPed"
  | "limit"
  | "full"
  | "cooldown"
  | "disabled"
  | (string & {});

export interface IssueOutfitResponse {
  success: boolean;
  error?: IssueOutfitError;
}

/** Most stand-ins `appearance_show_figures` puts up */
export const MAX_OUTFIT_FIGURES = 6;

export interface OutfitFigure {
  /** An id from appearance_get_outfits or appearance_get_starter_outfits */
  id?: string;
  /** Or the clothes themselves (the look the player came to the outfits with) */
  look?: Pick<PedAppearance, "components" | "props">;
  /** Places from the ped: -1 is the next to its left on the screen, 2 the second to its right */
  place: number;
}

export interface OutfitFiguresRequest {
  figures: OutfitFigure[];
}

export interface OutfitFiguresResponse {
  /** Where they stand on the screen (shares of its width and height, at the feet); one that could not be put up is left out */
  figures: { place: number; x: number; y: number }[];
}

type Empty = Record<string, never>;

/** NUI API 2 callbacks; part of `NuiCallbacks` */
export interface NuiCallbacksV2 {
  appearance_get_cart: { request: Empty; response: QuoteResponse };
  /** `false`: not one of the quote's accounts */
  appearance_set_payment: { request: { account: string }; response: boolean };
  appearance_get_thumbnails: { request: ThumbnailRangeRequest; response: ThumbnailPage };
  appearance_get_thumbnail: { request: ThumbnailRequest; response: { url?: string } };
  /** Images around the worn drawable of every slot the editor shows; warm them with `new Image().src` */
  appearance_get_thumbnail_preload: { request: { radius?: number }; response: { urls: string[] } };
  /** Names of a range of drawables; pieces without a game name (add-ons) are left out */
  appearance_get_clothing_names: { request: ThumbnailRangeRequest; response: { names: ClothingName[] } };
  /** Feature `viewShift`: moves the ped sideways on the screen, as a share of its width (-0.15 = 15 % to the left) */
  appearance_set_view: { request: { shift: number }; response: 1 };
  /** Feature `outfitFigures`: stand-ins left and right of the ped wearing these outfits; an empty list sends them away */
  appearance_show_figures: { request: OutfitFiguresRequest; response: OutfitFiguresResponse };
  /** Menus `outfits` and `locker`: closes the editor and puts the outfit on, as the outfit menu does */
  appearance_wear_outfit: { request: { id: string }; response: boolean };
  /** Drops the restored draft; replace settings and data like appearance_change_model */
  appearance_discard_draft: { request: Empty; response: AppearanceUpdate };
  /** Share code of a player outfit (created on first ask); no code for other outfits */
  appearance_outfit_code: { request: { id: string }; response: { code?: string } };
  appearance_import_outfit_code: { request: { name: string; code: string }; response: { success: boolean } };
  appearance_rename_outfit: { request: { id: string; name: string }; response: RenameOutfitResponse };
  appearance_delete_outfit: { request: { id: string }; response: { success: boolean } };
  /** Nearest first */
  appearance_get_nearby_players: { request: Empty; response: { players: NearbyPlayer[] } };
  /** The target gets a dialog; the server checks the distance again */
  appearance_share_outfit: { request: { id: string; target: number }; response: { success: boolean } };
  /** A job / gang outfit handed out as an item */
  appearance_issue_outfit: { request: { id: string }; response: IssueOutfitResponse };
}
