// @vitest-environment happy-dom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PieceStepper } from './PieceStepper';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const VALUES = [0, 1, 2, 5, 12, 120];

let container: HTMLDivElement;
let root: Root;
let changes: number[];

function Harness() {
  const [value, setValue] = useState(1);
  return (
    <PieceStepper
      label="Jackets"
      values={VALUES}
      value={value}
      onChange={next => {
        changes.push(next);
        setValue(next);
      }}
      caption={value === 12 ? 'Black Smooth Fitted' : undefined}
    />
  );
}

const input = () => container.querySelector('input') as HTMLInputElement;

function type(text: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  act(() => {
    setter?.call(input(), text);
    input().dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const press = (key: string) =>
  act(() => void input().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })));

beforeEach(() => {
  changes = [];
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<Harness />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe('PieceStepper (numbers mode)', () => {
  it('jumps to the exact number typed, not the first one containing it, and shows its name', () => {
    type('12');
    press('Enter');
    expect(changes).toEqual([12]);
    expect(input().value).toBe('12');
    expect(container.textContent).toContain('Black Smooth Fitted');
    expect(container.textContent).toContain('5 of 6');
  });

  it('refuses a number the list does not have and keeps the piece', () => {
    type('3');
    press('Enter');
    expect(changes).toEqual([]);
    expect(input().getAttribute('aria-invalid')).toBe('true');
    press('Escape');
    expect(input().value).toBe('1');
    expect(input().getAttribute('aria-invalid')).toBeNull();
  });

  it('steps with the buttons and arrow keys, wrapping at the ends', () => {
    const [previous, next] = container.querySelectorAll('button');
    act(() => previous.click());
    act(() => previous.click());
    press('ArrowUp');
    act(() => next.click());
    expect(changes).toEqual([0, 120, 0, 1]);
  });
});
