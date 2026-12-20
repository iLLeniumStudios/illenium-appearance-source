// Capture studio panel (illenium-appearance docs/capture-studio.md, client/studio.lua): staff-only, opened with
// /appearancestudio when the UI reports the "studio" feature. Lua -> NUI messages and NUI callbacks.

type Empty = Record<string, never>;

export type StudioGender = "male" | "female";
export type StudioStep = "thumbnails" | "arms" | "gloves" | "layering";

/** studio_open: the panel opens (and keeps its run state while a run goes on) */
export interface StudioOpenPayload {
  /** Resource name, for images: https://cfx-nui-<resource>/<path> */
  resource: string;
  /** Arm fits at or above this confidence were saved without review */
  armsAccept: number;
  /** screenshot-basic is started (runs need it) */
  screenshot: boolean;
  /** A run is going on (the panel was closed and opened again) */
  running: boolean;
  progress?: StudioProgress;
}

/** studio_progress: before every piece of a run */
export interface StudioProgress {
  step: StudioStep;
  gender: StudioGender;
  kind: "component" | "prop" | "overlay";
  id: number;
  drawable: number;
  /** Pieces of the slot (thumbnails) or items of the step */
  total: number;
  /** Position in the step (arms, gloves, layering) */
  done?: number;
  /** Images written, pieces without an image, failures of the run so far */
  shots: number;
  empty: number;
  failed: number;
}

/** studio_run_end */
export interface StudioRunSummary {
  shots: number;
  failed: number;
  /** "<gender> <kind> <id>/<drawable>_<texture> <reason>" */
  empty: string[];
  failedPieces: string[];
  cancelled: boolean;
  aborted?: string;
  error?: string;
  results: {
    arms?: Record<string, number>;
    gloves?: Partial<Record<StudioGender, Record<string, number>>>;
    layering?: Record<string, number>;
  };
}

export interface StudioRunRequest {
  /** "all" | "missing" | "male" | "female" | "component:<id>" | "prop:<id>" | "overlay:<id>" */
  scope: string;
  gender?: StudioGender;
  steps: Partial<Record<StudioStep, boolean>>;
  /** Capture these again (thumbnails step only) */
  pieces?: StudioPiece[];
}

export interface StudioPiece {
  gender: StudioGender;
  kind: "component" | "prop" | "overlay";
  id: number;
  drawable: number;
  texture: number;
}

export interface StudioSlotResult {
  gender: StudioGender;
  kind: "component" | "prop" | "overlay";
  id: number;
  images: number;
  empty: number;
  notLoaded: number;
  enlarged: number;
  reduced: number;
}

export interface StudioResults {
  slots?: StudioSlotResult[];
  arms?: Partial<Record<StudioGender, { auto: number; staff: number; review: number }>>;
  gloves?: Partial<Record<StudioGender, { shapes: number; styles: number; review: number }>>;
  layering?: Partial<Record<StudioGender, { closed: number; open: number; clipping: number; review: number }>>;
  updated?: number;
  /** Config.Thumbnails.publish: "http" uploads images to a media host; `published`: images with a URL there */
  publish?: { mode: "resource" | "http"; published?: number; running?: boolean };
}

interface ReviewBase {
  gender: StudioGender;
  /** Captured image inside the resource (thumbnails/...png), when there is one */
  image?: string;
  /** URL of that image on the media host (Config.Thumbnails.publish), when it is published */
  imageUrl?: string;
  confidence?: number;
}

export type StudioReviewItem =
  | (ReviewBase & {
      type: "arms";
      top: number;
      /** The suggested arms */
      drawable: number;
      texture: number;
      scores?: { drawable: number; texture?: number; score: number }[];
    })
  | (ReviewBase & {
      type: "glove";
      drawable: number;
      shape: number | null;
      /** 1-based suggested style; null: a new one */
      style: number | null;
      reason?: string;
      styles: string[];
    })
  | (ReviewBase & {
      type: "family";
      drawable: number;
      /** 1-based suggested family */
      family: number;
      families: string[];
    })
  | (ReviewBase & {
      type: "layering";
      top: number;
      mode: "closed" | "open";
      clipsWith?: number[];
    })
  | (ReviewBase & {
      type: "piece";
      kind: "component" | "prop" | "overlay";
      id: number;
      drawable: number;
      texture: number;
      reason: "empty" | "not_loaded";
    });

/** A staff decision (studio_review_resolve) */
export type StudioReviewDecision =
  | { type: "arms"; gender: StudioGender; top: number; drawable: number; texture: number }
  | { type: "glove"; gender: StudioGender; drawable: number; shape: number; choice: number | "new" | false }
  | { type: "family"; gender: StudioGender; drawable: number; choice: number | false }
  | { type: "layering"; gender: StudioGender; top: number; mode: "closed" | "open"; clipsWith?: number[] }
  | { type: "piece"; gender: StudioGender; kind: string; id: number; drawable: number; texture: number };

export interface StudioMessages {
  studio_open: StudioOpenPayload;
  studio_hide: Empty;
  studio_progress: StudioProgress;
  studio_run_end: StudioRunSummary;
}

export interface NuiCallbacksStudio {
  studio_close: { request: Empty; response: Empty };
  studio_run: { request: StudioRunRequest; response: { ok?: boolean; error?: string } };
  studio_pause: { request: { paused: boolean }; response: { paused: boolean } };
  studio_stop: { request: Empty; response: Empty };
  studio_results: { request: Empty; response: StudioResults };
  studio_review_list: { request: Empty; response: StudioReviewItem[] };
  studio_reprocess: { request: Empty; response: { changed: number } };
  /** Uploads the captured images to the media host (unchanged ones are skipped); the outcome comes as a notification */
  studio_publish: { request: Empty; response: { images?: number; error?: string } };
  studio_review_open: { request: Empty; response: { ok?: boolean; error?: string } };
  studio_review_close: { request: Empty; response: Empty };
  /** Puts the item on the live stand-in; `arms`: arms drawables of the gender */
  studio_review_show: { request: StudioReviewItem; response: { arms?: number; error?: string } };
  /** Arms of the shown top, live; `textures`: textures of that drawable */
  studio_review_arms: { request: { drawable: number; texture: number }; response: { textures?: number; error?: string } };
  studio_review_resolve: { request: StudioReviewDecision; response: { ok: boolean } };
}
