/**
 * Escape handling for stacked layers: one window keydown listener calls only the topmost layer, so Escape closes
 * an open dialog before the window under it. Base layers (a NUI's own visibility) always sit below the others,
 * whatever order React mounts them in. Controls that use Escape themselves (an open select) call
 * `preventDefault()`, and the stack then ignores that key press.
 */

export interface EscapeLayerOptions {
  /** Sits below every non-base layer (the NUI window itself). */
  base?: boolean;
}

interface Layer {
  readonly handler: () => void;
  readonly base: boolean;
}

const layers: Layer[] = [];
let listening = false;

function onKeyDown(event: KeyboardEvent): void {
  if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
  const top = layers.findLast((layer) => !layer.base) ?? layers.at(-1);
  if (!top) return;
  event.preventDefault();
  event.stopPropagation();
  top.handler();
}

/** Registers `handler` as the newest layer; returns the function that removes it (in any order). */
export function pushEscapeLayer(handler: () => void, options: EscapeLayerOptions = {}): () => void {
  if (!listening) {
    window.addEventListener("keydown", onKeyDown);
    listening = true;
  }
  const layer: Layer = { handler, base: options.base ?? false };
  layers.push(layer);
  return () => {
    const index = layers.indexOf(layer);
    if (index !== -1) layers.splice(index, 1);
  };
}
