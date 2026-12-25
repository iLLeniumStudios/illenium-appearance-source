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

/** Since Chromium 128 zoom works as the standard says; the game's Chromium 103 differs. */
const zoomIsStandard = (): boolean => "currentCSSZoom" in Element.prototype;

let boxesFixed = false;

/**
 * The game's browser divides `getBoundingClientRect` by the zoom, while pointer positions, `innerWidth` and
 * `elementFromPoint` stay in screen pixels. Boxes are screen pixels for us everywhere, as in today's browsers.
 */
function fixBoxes(): void {
  if (boxesFixed || zoomIsStandard()) return;
  boxesFixed = true;
  const measure = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () {
    const box = measure.call(this);
    const zoom = documentZoom();
    return zoom === 1 ? box : new DOMRect(box.x * zoom, box.y * zoom, box.width * zoom, box.height * zoom);
  };
}

let scale = 1;
let applied: (() => void) | undefined;

/** The size of the whole interface (`theme.scale`), on top of the screen's own; an open page follows at once. */
export function setInterfaceScale(next: number): void {
  if (next === scale) return;
  scale = next;
  if (!applied) return;
  applied();
  // Whatever placed itself by the size of the screen does it again
  window.dispatchEvent(new Event("resize"));
}

/**
 * Zooms the document to {@link screenScale} of the window height times {@link setInterfaceScale} and publishes it as
 * `--il-zoom`, now and on every resize; returns the undo. FiveM's NUI viewport is the game resolution (3840x1600 is
 * 3840x1600 CSS px), so pages sized for 1080p would otherwise shrink on taller screens. Zoom also multiplies viewport
 * units: styles write viewport sizes as `calc(N * var(--il-vh))` / `var(--il-vw)` (1vh / 1vw divided by the zoom), and the
 * size of a window as `calc(N * var(--il-win-vh))` / `var(--il-win-vw)`, which follows the interface size too.
 */
export function applyScreenScale(): () => void {
  const { style } = document.documentElement;
  const apply = (): void => {
    const zoom = String(Math.round(screenScale(window.innerHeight) * scale * 1000) / 1000);
    style.zoom = zoom;
    style.setProperty("--il-zoom", zoom);
    style.setProperty("--il-scale", String(scale));
  };
  fixBoxes();
  apply();
  applied = apply;
  window.addEventListener("resize", apply);
  return () => {
    window.removeEventListener("resize", apply);
    applied = undefined;
    style.zoom = "";
    style.removeProperty("--il-zoom");
    style.removeProperty("--il-scale");
  };
}
