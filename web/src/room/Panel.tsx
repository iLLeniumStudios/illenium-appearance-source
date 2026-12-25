import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useRoomKeys } from './context';
import { useStageWidth, useStandAt } from './hooks';
import { EDGE, FREE_LEFT } from './layout';

const WIDTH = 440;
const CONTROLS = 'input[type="range"], [role="spinbutton"]';
/** Shift + arrow on a slider */
const FAST = 5;

/** The ped stands between the body list and a panel on the right */
export function useStandBesidePanel(): void {
  const width = useStageWidth();
  useStandAt((FREE_LEFT + width - EDGE - WIDTH) / 2);
}

/** Moves a native slider by steps; React hears the input event as if the player had moved it */
function nudge(input: HTMLInputElement, steps: number): void {
  if (steps > 0) input.stepUp(steps);
  else input.stepDown(-steps);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Sliders and lists of names: up and down choose the control, left and right change it */
export function Panel({ title, tools, children }: { title: string; tools?: ReactNode; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useStandBesidePanel();

  useRoomKeys(event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return false;
    box.current?.querySelector<HTMLElement>(CONTROLS)?.focus();
    return true;
  });

  const onKeyDownCapture = (event: KeyboardEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (!target.matches(CONTROLS)) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const controls = [...(box.current?.querySelectorAll<HTMLElement>(CONTROLS) ?? [])];
      const next = controls.indexOf(target) + (event.key === 'ArrowDown' ? 1 : -1);
      controls[(next + controls.length) % controls.length]?.focus();
    } else if (target instanceof HTMLInputElement && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      nudge(target, (event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? FAST : 1));
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <section
      className="rm-panel"
      style={{ width: WIDTH }}
      aria-label={title}
      ref={box}
      onKeyDownCapture={onKeyDownCapture}
    >
      <header>
        <h2>{title}</h2>
        {tools}
      </header>
      <div className="rm-panel__body rm-scroll">{children}</div>
    </section>
  );
}
