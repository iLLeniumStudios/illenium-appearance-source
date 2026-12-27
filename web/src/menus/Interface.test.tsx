// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { NuiMessage } from '@illenium-appearance/contract';
import { App } from '../App';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { listeners, send } = vi.hoisted(() => ({ listeners: new Set<(message: NuiMessage) => void>(), send: vi.fn() }));
vi.mock('../nui', () => ({
  post: () => new Promise(() => {}),
  send,
  onNuiMessage: (handler: (message: NuiMessage) => void) => {
    listeners.add(handler);
    return () => listeners.delete(handler);
  },
}));
vi.mock('../room/Room', () => ({ Room: () => null }));

let root: Root;
beforeEach(async () => {
  send.mockClear();
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(<App />));
});
afterEach(() => act(async () => root.unmount()));

const tell = (type: string, payload: unknown = {}) =>
  act(async () => {
    for (const listener of listeners) listener({ type, payload } as NuiMessage);
  });
const press = (key: string) =>
  act(async () => {
    (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  });

const labels = { confirm: 'Confirm', cancel: 'Cancel' };

it('a menu is walked with the keyboard, past what cannot be chosen', async () => {
  await tell('interface_menu', {
    token: 5,
    title: 'Outfits',
    back: 'Return',
    options: [{ title: 'Casual' }, { title: 'Off', disabled: true }, { title: 'Work' }],
  });
  await press('ArrowDown');
  await press('Enter');
  expect(send).toHaveBeenLastCalledWith('interface_menu_select', { token: 5, action: 'select', index: 3 });
  await press('Backspace');
  expect(send).toHaveBeenLastCalledWith('interface_menu_select', { token: 5, action: 'back', index: undefined });
  await press('Escape');
  expect(send).toHaveBeenLastCalledWith('interface_menu_select', { token: 5, action: 'close', index: undefined });
});

it('a form keeps the kind of its values, leaves an empty choice out and waits for what is required', async () => {
  const rows = [
    { type: 'input', label: 'Name', required: true },
    { type: 'select', label: 'Rank', default: '0', options: [{ value: 0, label: 'Cadet' }] },
    { type: 'select', label: 'Highest rank', clearable: true, options: [{ value: 0, label: 'Cadet' }] },
  ];
  await tell('interface_input', { token: 6, title: 'Save', labels, rows });
  const submit = () => act(async () => document.querySelector('form')!.requestSubmit());
  await submit();
  expect(send).not.toHaveBeenCalled();
  await tell('interface_input', { token: 7, title: 'Save', labels, rows: [{ ...rows[0], default: 'Patrol' }, ...rows.slice(1)] });
  await submit();
  expect(send).toHaveBeenLastCalledWith('interface_answer', { token: 7, answer: ['Patrol', 0, null] });
});

it('the key hint hides behind the editor', async () => {
  await tell('interface_hint', { text: '[E] Clothing Store' });
  expect(document.querySelector('.rm-hint kbd')?.textContent).toBe('E');
  await tell('appearance_display');
  expect(document.querySelector('.rm-hint')).toBeNull();
  await tell('appearance_hide');
  expect(document.querySelector('.rm-hint')).not.toBeNull();
});

it('what there is to do stands apart from the list, and comes after it for the keyboard', async () => {
  await tell('interface_menu', {
    token: 8,
    title: 'Outfits',
    options: [{ title: 'Save current outfit', action: true }, { title: 'Casual' }],
  });
  expect(document.querySelector('.rm-menu__actions')?.textContent).toBe('Save current outfit');
  await press('Enter');
  expect(send).toHaveBeenLastCalledWith('interface_menu_select', { token: 8, action: 'select', index: 2 });
  await press('ArrowDown');
  await press('Enter');
  expect(send).toHaveBeenLastCalledWith('interface_menu_select', { token: 8, action: 'select', index: 1 });
});
