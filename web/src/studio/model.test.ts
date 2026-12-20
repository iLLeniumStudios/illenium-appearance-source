import { describe, expect, it } from 'vitest';
import { describeItem, parsePieces, reviewImageUrl, SCOPES } from './model';

describe('capture studio panel model', () => {
  it('loads a review image from its published URL when there is one, else from the resource', () => {
    expect(
      reviewImageUrl(
        { image: 'thumbnails/male/component/11/5_0.png', imageUrl: 'https://cdn.example.com/m/abc/original' },
        'illenium-appearance',
      ),
    ).toBe('https://cdn.example.com/m/abc/original');
    expect(reviewImageUrl({ image: 'thumbnails/male/component/11/5_0.png' }, 'illenium-appearance')).toBe(
      'https://cfx-nui-illenium-appearance/thumbnails/male/component/11/5_0.png',
    );
    expect(reviewImageUrl({}, 'illenium-appearance')).toBeUndefined();
  });

  it('turns run summary lines into the pieces to capture again, once each', () => {
    expect(
      parsePieces([
        'male component 11/204_0 timeout (is the server reachable?)',
        'female prop 0/12_3 not finished',
        'male component 11/204_0 not finished',
        'garbage',
      ]),
    ).toEqual([
      { gender: 'male', kind: 'component', id: 11, drawable: 204, texture: 0 },
      { gender: 'female', kind: 'prop', id: 0, drawable: 12, texture: 3 },
    ]);
  });

  it('names review items for the queue', () => {
    expect(describeItem({ type: 'arms', gender: 'male', top: 412, drawable: 4, texture: 0 })).toBe(
      'Arm fit: top 412 → arms 4_0',
    );
    expect(describeItem({ type: 'family', gender: 'male', drawable: 3, family: 1, families: ['Undershirts 1'] })).toBe(
      'Undershirt family: undershirt 3 → Undershirts 1',
    );
    expect(describeItem({ type: 'layering', gender: 'female', top: 7, mode: 'open', clipsWith: [21, 22] })).toBe(
      'Layering: top 7 open · clips 21, 22',
    );
  });

  it('offers the continue and overwrite scopes first, then every slot', () => {
    expect(SCOPES.slice(0, 2).map(scope => scope.value)).toEqual(['missing', 'all']);
    expect(SCOPES.some(scope => scope.value === 'component:11')).toBe(true);
  });
});
