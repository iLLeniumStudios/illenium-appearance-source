// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { THEME_DEFAULTS, UiProvider } from '@illume';
import { post } from '../nui';
import { RoomContext, type RoomContextValue } from './context';
import { Lineup } from './Lineup';

vi.mock('../nui', () => ({ post: vi.fn(), send: vi.fn() }));

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

it.each([' ', 'Enter'])('a locker room wears the chosen uniform with %j (A and Start on a controller)', async key => {
  vi.mocked(post).mockImplementation(((name: string) =>
    Promise.resolve(
      name === 'appearance_get_outfits'
        ? {
            outfits: [
              { id: 'own', name: '', source: 'own' },
              { id: 'work:1', name: 'Patrol', source: 'job' },
            ],
            saved: 0,
            max: 0,
          }
        : false,
    )) as never);
  const keysRef: RoomContextValue['keysRef'] = { current: undefined };
  const room = {
    editor: { config: { components: true }, data: { model: 'mp_m_freemode_01', components: [], props: [] } },
    actions: {},
    clothesOff: { head: false, body: false, bottom: false },
    display: { menu: 'locker' },
    has: (feature: string) => feature === 'outfitsInEditor',
    staff: { on: false, stock: false },
    keysRef,
  } as unknown as RoomContextValue;
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () =>
    root.render(
      <UiProvider theme={THEME_DEFAULTS}>
        <RoomContext.Provider value={room}>
          <Lineup only list={null} foot={null} view={0} onLeave={() => {}} />
        </RoomContext.Provider>
      </UiProvider>,
    ),
  );
  await act(async () => {
    expect(keysRef.current?.(new KeyboardEvent('keydown', { key }))).toBe(true);
  });
  expect(post).toHaveBeenCalledWith('appearance_wear_outfit', { id: 'work:1' });
  await act(async () => root.unmount());
  vi.mocked(post).mockReset();
});
