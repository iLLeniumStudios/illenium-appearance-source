import { describe, expect, it } from 'vitest';
import { createFaceCode, parseFaceCode, type AppearanceSettings, type PedAppearance } from '@illenium-appearance/contract';
import { mockData } from '@illenium-appearance/contract/mock';

const settings: AppearanceSettings = mockData.appearance_get_settings.appearanceSettings;
const appearance: PedAppearance = mockData.appearance_get_data.appearanceData;

// Parsed face code JSON that tests may corrupt freely
interface FaceJson {
  version: unknown;
  headBlend: Record<string, unknown>;
  faceFeatures: Record<string, unknown>;
  headOverlays: Record<string, Record<string, unknown>>;
  hair: Record<string, unknown>;
  eyeColor: unknown;
}

// A face code with one value replaced, e.g. edit(code => { code.eyeColor = 99; })
const edit = (change: (code: FaceJson) => void): string => {
  const code: FaceJson = JSON.parse(createFaceCode(appearance));
  change(code);
  return JSON.stringify(code);
};

describe('face codes', () => {
  it('round-trips an exported head', () => {
    const result = parseFaceCode(createFaceCode(appearance), settings);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.face.model).toBe(appearance.model);
    expect(result.face.headBlend).toEqual(appearance.headBlend);
    expect(result.face.faceFeatures).toEqual(appearance.faceFeatures);
    expect(result.face.headOverlays).toEqual(appearance.headOverlays);
    expect(result.face.eyeColor).toBe(appearance.eyeColor);
  });

  it('only exports the head', () => {
    const code = JSON.parse(createFaceCode(appearance));

    expect(Object.keys(code).sort()).toEqual(
      ['version', 'model', 'headBlend', 'faceFeatures', 'headOverlays', 'hair', 'eyeColor'].sort(),
    );
  });

  it('rejects text that is not a version 1 code', () => {
    expect(parseFaceCode('not json', settings)).toEqual({ ok: false, error: 'json' });
    expect(parseFaceCode('[1, 2]', settings)).toEqual({ ok: false, error: 'json' });
    expect(parseFaceCode(edit(code => (code.version = 2)), settings)).toMatchObject({ ok: false, error: 'version' });
  });

  it('names a missing or non-numeric value', () => {
    expect(parseFaceCode(edit(code => delete code.faceFeatures.noseWidth), settings)).toEqual({
      ok: false,
      error: 'shape',
      field: 'faceFeatures.noseWidth',
    });
    expect(parseFaceCode(edit(code => (code.hair.style = '3')), settings)).toEqual({
      ok: false,
      error: 'shape',
      field: 'hair.style',
    });
  });

  it('rejects values outside the current settings', () => {
    const { max } = settings.faceFeatures.noseWidth;

    expect(parseFaceCode(edit(code => (code.faceFeatures.noseWidth = max + 1)), settings)).toMatchObject({
      error: 'range',
      field: 'faceFeatures.noseWidth',
    });
    expect(parseFaceCode(edit(code => (code.headBlend.shapeFirst = 1.5)), settings)).toMatchObject({
      error: 'range',
      field: 'headBlend.shapeFirst',
    });
    expect(parseFaceCode(edit(code => (code.eyeColor = settings.eyeColor.max + 1)), settings)).toMatchObject({
      error: 'range',
      field: 'eyeColor',
    });
  });

  it('rejects a blacklisted hair style', () => {
    const blacklisted: AppearanceSettings = {
      ...settings,
      hair: { ...settings.hair, blacklist: { drawables: [4], textures: [] } },
    };

    expect(parseFaceCode(edit(code => (code.hair.style = 4)), blacklisted)).toMatchObject({
      error: 'range',
      field: 'hair.style',
    });
  });

  it('drops colours of overlays without a palette and unknown keys', () => {
    const result = parseFaceCode(
      edit(code => {
        code.headOverlays.blemishes.color = 3;
        code.faceFeatures.unknown = 5;
      }),
      settings,
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.face.headOverlays.blemishes.color).toBeUndefined();
    expect(result.face.faceFeatures).not.toHaveProperty('unknown');
  });
});
