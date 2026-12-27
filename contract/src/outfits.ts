// Outfits inside the editor (features `outfitsInEditor`, `starterOutfits`); docs/nui-contract.md "Outfits in the editor"

/** Where an outfit offered in the editor comes from */
export type EditorOutfitSource =
  | "player"
  | "job"
  | "gang"
  | "starter"
  /** A clothing store sells it (staff mode); trying it on puts its pieces into the cart */
  | "store"
  /** Menu `locker`: the character's own saved clothes; `name` is empty, the UI names it */
  | "own";

export interface EditorOutfit {
  /** Opaque id; post it back unchanged */
  id: string;
  name: string;
  source: EditorOutfitSource;
  /** Work outfits: label of the job or gang */
  group?: string;
  /** Work outfits: the lowest grade that may wear it */
  grade?: number;
  /** Work outfits: name of that grade */
  gradeLabel?: string;
  /** Work outfits above the player's grade: shown, never worn (`appearance_apply_outfit` answers false) */
  locked?: boolean;
}

/** `appearance_get_outfits`: the outfits for the current ped model */
export interface EditorOutfitList {
  /** Outfits of the store, then player outfits (`source` "player"; these can be updated), then the job / gang outfits the player may wear */
  outfits: EditorOutfit[];
  /** Player outfits the character has saved, every model included */
  saved: number;
  /** Most player outfits a character may save (Config.MaxOutfits) */
  max: number;
}

/** `appearance_save_outfit`: `name` saves the current look as a new outfit, `id` overwrites that player outfit */
export type SaveOutfitRequest = { name: string } | { id: string };

/**
 * limit: Config.MaxOutfits reached; exists: another outfit has that name; invalid: bad name or not a player outfit;
 * failed: the server refused or could not store it
 */
export type SaveOutfitError = "limit" | "exists" | "invalid" | "failed";

export interface SaveOutfitResponse extends EditorOutfitList {
  success: boolean;
  error?: SaveOutfitError;
}

/** `appearance_get_starter_outfits`: outfits admins picked for new characters of the current ped model */
export interface StarterOutfitList {
  outfits: EditorOutfit[];
}
