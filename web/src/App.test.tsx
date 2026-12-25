// @vitest-environment happy-dom
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { NuiMessage } from '@illenium-appearance/contract';
import { useConfirm } from '@illume';
import { App } from './App';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const listeners = new Set<(message: NuiMessage) => void>();
vi.mock('./nui', () => ({
  post: () => new Promise(() => {}),
  send: () => {},
  onNuiMessage: (handler: (message: NuiMessage) => void) => {
    listeners.add(handler);
    return () => listeners.delete(handler);
  },
}));

/** A room in the middle of a question ("Leave without saving?") */
vi.mock('./room/Room', () => ({
  Room: () => {
    const confirm = useConfirm();
    useEffect(() => void confirm({ title: 'Leave?' }), [confirm]);
    return null;
  },
}));

let root: Root;
beforeEach(() => {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => act(async () => root.unmount()));

const tell = (message: unknown) =>
  act(async () => {
    for (const listener of listeners) listener(message as NuiMessage);
  });

it('an open question closes with the editor (death, logout, a script)', async () => {
  await act(async () => root.render(<App />));
  await tell({ type: 'appearance_display', payload: {} });
  expect(document.querySelector('.il-dialog')?.textContent).toContain('Leave?');
  await tell({ type: 'appearance_hide', payload: {} });
  expect(document.querySelector('.il-dialog-backdrop')).toBeNull();
});

it('the interface follows the size Lua tells, also while the menu is open', async () => {
  const seen = () => Number(document.documentElement.style.zoom) / (window.innerHeight / 1080);
  await act(async () => root.render(<App />));
  await tell({ type: 'appearance_display', payload: {} });
  expect(seen()).toBeCloseTo(1, 2);
  await tell({ type: 'appearance_scale', payload: { scale: 0.8 } });
  expect(seen()).toBeCloseTo(0.8, 2);
  // Out of range: the normal size
  await tell({ type: 'appearance_scale', payload: { scale: 9 } });
  expect(seen()).toBeCloseTo(1, 2);
});
