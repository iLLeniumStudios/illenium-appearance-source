import { tabbables } from '@illume';

const ARROWS = /^Arrow|^Home$|^End$/;
/** Controls that move with the arrows themselves once the player is on them */
const ARROW_CONTROLS = 'input[type="range"], [role="spinbutton"], [role="radiogroup"], [role="switch"]';
const ENTER_CONTROLS = 'button, a, input, select, textarea, [role="switch"]';

const element = (target: EventTarget | null): HTMLElement | undefined =>
  target instanceof HTMLElement ? target : undefined;

export const usesArrows = (event: KeyboardEvent): boolean =>
  ARROWS.test(event.key) && !!element(event.target)?.closest(ARROW_CONTROLS);

/** Enter and Space belong to a control the player tabbed to; after a mouse click they stay the room's */
export const usesEnter = (event: KeyboardEvent): boolean =>
  (event.key === 'Enter' || event.key === ' ') &&
  !!element(event.target)?.matches(ENTER_CONTROLS) &&
  !!element(event.target)?.matches(':focus-visible');

/** Presses a key for the player (a controller's button). In a dialog the arrows move and Enter or Space press the button. */
export function pressKey(key: string): void {
  const target = element(document.activeElement) ?? document.body;
  const dialogs = document.querySelectorAll<HTMLElement>('.il-dialog-backdrop');
  const dialog = dialogs[dialogs.length - 1];
  if (dialog && key !== 'Escape') {
    const controls = tabbables(dialog);
    const at = controls.indexOf(target);
    if (key === 'Enter' || key === ' ') controls[at]?.click();
    else if (key === 'ArrowRight' || key === 'ArrowDown') controls[(at + 1) % controls.length]?.focus();
    else if (key === 'ArrowLeft' || key === 'ArrowUp') controls[(at - 1 + controls.length) % controls.length]?.focus();
    return;
  }
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}
