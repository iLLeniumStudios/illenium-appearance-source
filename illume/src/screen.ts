/** Screen height the kit's pixel sizes are designed for. */
export const REFERENCE_HEIGHT = 1080;

/** Zoom for a viewport height: 1 at 1080p, 1.33 at 1440p, 2 at 4K, clamped to 0.6..2.5. */
export function screenScale(height: number): number {
  if (!Number.isFinite(height) || height <= 0) return 1;
  return Math.round(Math.min(2.5, Math.max(0.6, height / REFERENCE_HEIGHT)) * 1000) / 1000;
}

/** The zoom {@link applyScreenScale} put on the document (1 without it). */
export function documentZoom(): number {
  const zoom = Number.parseFloat(document.documentElement.style.zoom);
  return Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
}

/**
 * Zooms the document to {@link screenScale} of the window height and publishes it as `--il-zoom`, now and on every
 * resize; returns the undo. FiveM's NUI viewport is the game resolution (3840x1600 is 3840x1600 CSS px), so pages
 * sized for 1080p would otherwise shrink on taller screens. Zoom also multiplies viewport units: styles write viewport
 * sizes as `calc(N * var(--il-vh))` / `var(--il-vw)` (1vh / 1vw divided by the zoom, defined in the kit stylesheet).
 * UiProvider calls it; pages without the provider (the banking fork) call it from their entry.
 */
export function applyScreenScale(): () => void {
  const root = document.documentElement;
  const apply = () => {
    const zoom = screenScale(window.innerHeight);
    root.style.zoom = String(zoom);
    root.style.setProperty("--il-zoom", String(zoom));
  };
  apply();
  window.addEventListener("resize", apply);
  return () => {
    window.removeEventListener("resize", apply);
    root.style.zoom = "";
    root.style.removeProperty("--il-zoom");
  };
}
