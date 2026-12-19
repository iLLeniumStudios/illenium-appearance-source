/**
 * Focus management: tabbable elements, Tab cycling inside a container, and focus restore. Game overlays have no
 * browser chrome to tab out to, so focus must never leave an open window or dialog.
 */

const TABBABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]",
  "[contenteditable='true']",
].join(",");

/** Elements of `container` reachable with Tab, in DOM order (positive tabindex is not used by the kit). */
export function tabbables(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(TABBABLE)].filter(
    (element) => element.tabIndex >= 0 && !element.closest("[hidden],[inert],[aria-hidden='true']"),
  );
}

/**
 * Handles a Tab key press inside `container`: moves focus to the next/previous tabbable element, wrapping at the
 * ends. Returns whether it handled the event (and prevented the default).
 */
export function cycleTab(container: HTMLElement, event: KeyboardEvent): boolean {
  if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) return false;
  const items = tabbables(container);
  event.preventDefault();
  if (items.length === 0) {
    container.focus();
    return true;
  }
  const active = document.activeElement;
  const index = items.findIndex((item) => item === active);
  const next = event.shiftKey ? (index <= 0 ? items.length - 1 : index - 1) : index === -1 || index === items.length - 1 ? 0 : index + 1;
  items[next]?.focus();
  return true;
}

export interface FocusTrapOptions {
  /**
   * Element focused when the trap starts. Default: the first `[data-autofocus]`, else the first tabbable without
   * `data-skip-initial-focus` (header close buttons), else the first tabbable, else the container.
   */
  initialFocus?: HTMLElement | null | undefined;
  /** Gives focus back to the element focused before the trap when it is released. Default true. */
  restoreFocus?: boolean | undefined;
  /**
   * Sits below every non-base trap (a NUI window under its dialogs), whatever order they start in: React starts a
   * child's effects (a dialog rendered inside a window) before its parent's.
   */
  base?: boolean | undefined;
}

export interface FocusTrap {
  release(): void;
}

interface TrapEntry {
  readonly trap: FocusTrap;
  readonly base: boolean;
}

/** Active traps, oldest first. Only the one in charge acts, so a dialog's trap suspends its window's trap. */
const traps: TrapEntry[] = [];

function inCharge(): FocusTrap | undefined {
  return (traps.findLast((entry) => !entry.base) ?? traps.at(-1))?.trap;
}

/**
 * Keeps focus inside `container` (Tab cycling, and focus pulled back if it lands outside) until released.
 * Traps nest: the newest non-base trap is in charge until it is released, then the one below takes over.
 */
export function createFocusTrap(container: HTMLElement, options: FocusTrapOptions = {}): FocusTrap {
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const items = tabbables(container);
  const initial =
    options.initialFocus ??
    container.querySelector<HTMLElement>("[data-autofocus]") ??
    items.find((element) => !element.hasAttribute("data-skip-initial-focus")) ??
    items[0] ??
    container;
  if (initial === container && !container.hasAttribute("tabindex")) container.tabIndex = -1;

  const onKeyDown = (event: KeyboardEvent): void => {
    if (inCharge() === trap) cycleTab(container, event);
  };
  const onFocusIn = (event: FocusEvent): void => {
    if (inCharge() !== trap) return;
    if (event.target instanceof Node && !container.contains(event.target)) (tabbables(container)[0] ?? container).focus();
  };

  const trap: FocusTrap = {
    release() {
      const index = traps.findIndex((entry) => entry.trap === trap);
      if (index === -1) return;
      const wasInCharge = inCharge() === trap;
      traps.splice(index, 1);
      container.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("focusin", onFocusIn);
      if (wasInCharge && (options.restoreFocus ?? true) && previous?.isConnected) previous.focus();
    },
  };
  traps.push({ trap, base: options.base ?? false });
  container.addEventListener("keydown", onKeyDown);
  document.addEventListener("focusin", onFocusIn);
  // After the push, and only when in charge: the trap in charge would otherwise pull this focus move back.
  if (inCharge() === trap) initial.focus();
  return trap;
}
