import { useCallback } from 'react';
import type {
  AppearanceSettings,
  AppearanceUpdate,
  CustomizationConfig,
  FaceCode,
  HairSettings,
  PedAppearance,
  PedHair,
} from '@illenium-appearance/contract';

import Nui from '../../Nui';
import { ClothesState } from './interfaces';
import { CLOTHES_INITIAL_STATE } from './settings';
import { getAllowedTexture } from './textures';

interface EditorExtrasOptions {
  data?: PedAppearance;
  appearanceSettings?: AppearanceSettings;
  config?: CustomizationConfig;
  setData: (data: PedAppearance) => void;
  setAppearanceSettings: (settings: AppearanceSettings) => void;
  setClothes: (clothes: ClothesState) => void;
}

// Handlers of the outfit features (outfitsInEditor, starterOutfits, randomOutfit) and of face code imports (faceImportExport)
const useEditorExtras = ({
  data,
  appearanceSettings,
  config,
  setData,
  setAppearanceSettings,
  setClothes,
}: EditorExtrasOptions) => {
  // Outfits and random clothes change the ped in Lua: take its appearance and settings; every piece is worn again
  const handleAppearanceUpdate = useCallback(
    (update: AppearanceUpdate) => {
      setAppearanceSettings(update.appearanceSettings);
      setData(update.appearanceData);
      setClothes(CLOTHES_INITIAL_STATE);
    },
    [setAppearanceSettings, setData, setClothes],
  );

  const handleRandomOutfit = useCallback(async () => {
    handleAppearanceUpdate(await Nui.post('appearance_random_outfit'));
  }, [handleAppearanceUpdate]);

  // Through the normal change callbacks, so blacklists and the server's save validation apply; head overlays, hair and
  // eye colour only where this menu edits them
  const handleImportFace = useCallback(
    async (face: FaceCode) => {
      if (!data || !appearanceSettings || !config) return;

      Nui.post('appearance_change_head_blend', face.headBlend);
      Nui.post('appearance_change_face_feature', face.faceFeatures);
      const updatedData = { ...data, headBlend: face.headBlend, faceFeatures: face.faceFeatures };

      if (!config.headOverlays) {
        setData(updatedData);
        return;
      }

      Nui.post('appearance_change_head_overlay', face.headOverlays);
      Nui.post('appearance_change_eye_color', face.eyeColor);

      let hair: PedHair = { ...face.hair };
      let hairSettings: HairSettings = await Nui.post('appearance_change_hair', hair);

      // The texture range belongs to the style: a code from another server may name a texture this style lacks
      const texture = getAllowedTexture(hair.texture > hairSettings.texture.max ? 0 : hair.texture, hairSettings);
      if (texture !== hair.texture) {
        hair = { ...hair, texture };
        hairSettings = await Nui.post('appearance_change_hair', hair);
      }

      setData({ ...updatedData, headOverlays: face.headOverlays, eyeColor: face.eyeColor, hair });
      setAppearanceSettings({ ...appearanceSettings, hair: hairSettings });
    },
    [data, appearanceSettings, config, setData, setAppearanceSettings],
  );

  return { handleAppearanceUpdate, handleRandomOutfit, handleImportFace };
};

export default useEditorExtras;
