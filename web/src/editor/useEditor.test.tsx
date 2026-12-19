// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppearanceSettings, ChangeComponentResult, CustomizationConfig, PedAppearance } from '@illenium-appearance/contract';
import { post } from '../nui';
import { useEditor, type Editor } from './useEditor';
import { slotValue, slotSettings } from './appearance';

vi.mock('../nui', () => ({ post: vi.fn(), send: vi.fn() }));

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const TOPS = { kind: 'component', id: 11 } as const;
const ARMS = { kind: 'component', id: 3 } as const;

const componentSettings = (id: number, textures: number): ChangeComponentResult => ({
  component_id: id,
  drawable: { min: 0, max: 400 },
  texture: { min: 0, max: textures },
  blacklist: { drawables: [], textures: [] },
});

const look = {
  model: 'mp_m_freemode_01',
  components: [
    { component_id: 3, drawable: 0, texture: 0 },
    { component_id: 11, drawable: 4, texture: 0 },
  ],
  props: [],
} as unknown as PedAppearance;

const settings = { components: [componentSettings(3, 0), componentSettings(11, 2)], props: [] } as unknown as AppearanceSettings;

let editor: Editor;
let root: Root;

function Harness({ onRender }: { onRender: (value: Editor) => void }) {
  onRender(useEditor());
  return null;
}

/** Answers of appearance_change_component, resolved by the test in any order */
const pending = new Map<number, (answer: ChangeComponentResult) => void>();

beforeEach(async () => {
  pending.clear();
  vi.mocked(post).mockImplementation(((name: string, request: { drawable: number }) => {
    if (name !== 'appearance_change_component') return Promise.resolve(1);
    return new Promise(resolve => pending.set(request.drawable, resolve));
  }) as never);
  root = createRoot(document.createElement('div'));
  await act(async () =>
    root.render(
      <Harness
        onRender={value => {
          editor = value;
        }}
      />,
    ),
  );
  await act(async () => editor.actions.load({ config: {} as CustomizationConfig, settings, data: look, initial: look }));
});

afterEach(() => act(() => root.unmount()));

describe('useEditor changeSlot', () => {
  it('keeps the newest change when the game answers out of order', async () => {
    await act(async () => {
      void editor.actions.changeSlot(TOPS, { drawable: 20, texture: 0 });
      void editor.actions.changeSlot(TOPS, { drawable: 30, texture: 0 });
    });
    await act(async () => pending.get(30)?.(componentSettings(11, 9)));
    await act(async () => pending.get(20)?.(componentSettings(11, 1)));

    expect(slotValue(editor.editor!.data, TOPS).drawable).toBe(30);
    expect(slotSettings(editor.editor!.settings, TOPS)?.texture.max).toBe(9);
  });

  it('takes the arms the game switched with a new top', async () => {
    await act(async () => {
      void editor.actions.changeSlot(TOPS, { drawable: 20, texture: 0 });
    });
    await act(async () =>
      pending.get(20)?.({
        ...componentSettings(11, 5),
        linkedComponents: [{ component: { component_id: 3, drawable: 14, texture: 0 }, settings: componentSettings(3, 2) }],
      }),
    );

    expect(slotValue(editor.editor!.data, ARMS).drawable).toBe(14);
    expect(slotSettings(editor.editor!.settings, ARMS)?.texture.max).toBe(2);
    expect(slotValue(editor.editor!.initial, ARMS).drawable).toBe(0);
  });
});
