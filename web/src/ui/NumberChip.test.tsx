// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ItemGrid } from './ItemGrid';
import { NumberChip, NUMBER_COLUMNS, NUMBER_ROW_HEIGHT } from './NumberChip';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

class NoResize {
  observe() {}
  disconnect() {}
}

let container: HTMLDivElement;
let root: Root;
let selected: number[];

const ITEMS = Array.from({ length: 40 }, (_, index) => index);

function render(value: number) {
  act(() =>
    root.render(
      <ItemGrid
        items={ITEMS}
        value={value}
        onSelect={next => selected.push(next)}
        label="Jackets"
        describe={item => `Item ${item}`}
        columns={NUMBER_COLUMNS}
        rowHeight={NUMBER_ROW_HEIGHT}
        renderTile={item => (
          <NumberChip
            label={String(item)}
            wearing={item === 3}
            owned={item === 4}
            favourite={item === 5}
            price={item === 6 ? '$120' : undefined}
          />
        )}
      />,
    ),
  );
}

beforeEach(() => {
  globalThis.ResizeObserver = NoResize as unknown as typeof ResizeObserver;
  selected = [];
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('numbers mode list', () => {
  it('moves a row of six chips with the arrow keys', () => {
    render(2);
    const grid = container.querySelector('[role="listbox"]') as HTMLElement;
    act(() => void grid.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })));
    act(() => void grid.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
    expect(selected).toEqual([8, 3]);
  });

  it('keeps the wearing, owned and favourite marks and the price on the chips', () => {
    render(0);
    const chip = (item: number) => container.querySelector(`[aria-label="Item ${item}"]`) as HTMLElement;
    expect(chip(3).querySelector('.ap-chipnum__mark--wearing')).not.toBeNull();
    expect(chip(4).querySelector('.ap-chipnum__mark--owned')).not.toBeNull();
    expect(chip(5).querySelector('svg')).not.toBeNull();
    expect(chip(6).textContent).toBe('6$120');
    expect(chip(7).querySelector('.ap-chipnum__marks')).toBeNull();
  });
});
