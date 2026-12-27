import { useState, useEffect, useCallback, useMemo } from 'react';
import { useTransition as useTransitionAnimation, animated } from '@react-spring/web';
import { FaDice, FaRandom } from 'react-icons/fa';
import { useNuiState } from '../../hooks/nuiState';
import Nui from '../../Nui';

import {
  type DisplayPayload,
  type CameraDisplayState,
  type CameraPose,
  type Locales,
  isFeatureEnabled,
  CustomizationConfig,
  PedAppearance,
  AppearanceSettings,
  PedHeadBlend,
  PedFaceFeatures,
  PedHeadOverlays,
  PedHeadOverlayValue,
  PedHair,
  ChangeComponentResult,
  Tattoo,
  TattooList,
  TattoosSettings,
} from '@illenium-appearance/contract';
import { CameraState, ClothesState } from './interfaces';

import {
  APPEARANCE_INITIAL_STATE,
  SETTINGS_INITIAL_STATE,
  CAMERA_INITIAL_STATE,
  ROTATE_INITIAL_STATE,
  CLOTHES_INITIAL_STATE,
} from './settings';

import Ped from './Ped';
import HeadBlend from './HeadBlend';
import FaceFeatures from './FaceFeatures';
import HeadOverlays from './HeadOverlays';
import Components from './Components';
import Props from './Props';
import Options from './Options';
import Modal from '../Modal';
import Tattoos from './Tattoos';
import { FADE_ZONE, previewOf, withFade, withoutTattoo, withoutTattoos, withTattoo } from './tattooList';
import Button from './components/Button';
import { randomizeAppearance } from './randomize';
import useCameraOrbit from './useCameraOrbit';
import CameraControls from './CameraControls';
import { ThumbnailsContext } from './Thumbnails';
import EditorOutfits from './EditorOutfits';
import StarterOutfits from './StarterOutfits';
import FaceCodeSection from './FaceCodeSection';
import useEditorExtras from './useEditorExtras';
import { getAllowedTexture } from './textures';
import { ClothingCartPanel, ClothingItemsContext, ClothingItemsToolbar, saveDescription } from './ClothingItems';

import { Wrapper, Container } from './styles';
import FALLBACK_LOCALES from '../../shared/locales/en';

// Separates the components the game changed along with the requested one (e.g. arms matching a new jacket) from its settings
const splitLinkedComponents = ({ linkedComponents = [], ...settings }: ChangeComponentResult) => ({ settings, linkedComponents });

const LOCALES_MAX_ATTEMPTS = 4;

const fetchLocales = async (): Promise<Locales> => {
  for (let attempt = 1; attempt <= LOCALES_MAX_ATTEMPTS; attempt++) {
    try {
      const result: Locales | null = await Nui.post('appearance_get_locales');
      if (result) return result;
    } catch (error) {
      console.error(`Failed to fetch locales (attempt ${attempt}/${LOCALES_MAX_ATTEMPTS})`, error);
    }

    if (attempt < LOCALES_MAX_ATTEMPTS) {
      await new Promise(resolve => setTimeout(resolve, 1000 * 2 ** (attempt - 1)));
    }
  }

  console.error('Failed to fetch locales, falling back to English');
  return FALLBACK_LOCALES;
};

const Appearance = () => {
  const [config, setConfig] = useState<CustomizationConfig>();

  const [data, setData] = useState<PedAppearance>();
  const [storedData, setStoredData] = useState<PedAppearance>();
  const [appearanceSettings, setAppearanceSettings] = useState<AppearanceSettings>();

  const [camera, setCamera] = useState(CAMERA_INITIAL_STATE);
  const [rotate, setRotate] = useState(ROTATE_INITIAL_STATE);
  const [clothes, setClothes] = useState(CLOTHES_INITIAL_STATE);
  // Light and pose as Lua started them for this visit (appearance_display.camera)
  const [cameraExtras, setCameraExtras] = useState<CameraDisplayState>();

  const [saveModal, setSaveModal] = useState(false);
  const [exitModal, setExitModal] = useState(false);
  // Clothing items' "owned only" filter as the player set it this visit; unset = on in the wardrobe, off in shops
  const [ownedOnly, setOwnedOnly] = useState<boolean>();

  const { display, setDisplay, locales, setLocales } = useNuiState();

  const wrapperTransition = useTransitionAnimation(display.appearance, {
    from: { transform: 'translateX(-50px)', opacity: 0 },
    enter: { transform: 'translateX(0px)', opacity: 1 },
    leave: { transform: 'translateX(-50px)', opacity: 0 },
  });

  const saveModalTransition = useTransitionAnimation(saveModal, {
    from: { opacity: 0 },
    enter: { opacity: 1 },
    leave: { opacity: 0 },
  });

  const exitModalTransition = useTransitionAnimation(exitModal, {
    from: { opacity: 0 },
    enter: { opacity: 1 },
    leave: { opacity: 0 },
  });

  const handleTurnAround = useCallback(() => {
    Nui.post('appearance_turn_around');
  }, []);

  const handleSetClothes = useCallback(
    (key: keyof ClothesState) => {
      setClothes({ ...clothes, [key]: !clothes[key] });
      if (!clothes[key]) {
        Nui.post('appearance_remove_clothes', key);
      } else {
        Nui.post('appearance_wear_clothes', { data, key });
      }
    },
    [data, clothes, setClothes],
  );

  const handleSetCamera = useCallback(
    (key: keyof CameraState) => {
      setCamera({ ...CAMERA_INITIAL_STATE, [key]: !camera[key] });
      setRotate(ROTATE_INITIAL_STATE);

      if (!camera[key]) {
        Nui.post('appearance_set_camera', key);
      } else {
        Nui.post('appearance_set_camera', 'default');
      }
    },
    [camera, setCamera, setRotate],
  );

  const handleRotateLeft = useCallback(() => {
    setRotate({ left: !rotate.left, right: false });

    if (!rotate.left) {
      Nui.post('appearance_rotate_camera', 'left');
    } else {
      Nui.post('appearance_set_camera', 'current');
    }
  }, [setRotate, rotate]);

  const handleRotateRight = useCallback(() => {
    setRotate({ left: false, right: !rotate.right });

    if (!rotate.right) {
      Nui.post('appearance_rotate_camera', 'right');
    } else {
      Nui.post('appearance_set_camera', 'current');
    }
  }, [setRotate, rotate]);

  const handleSaveModal = useCallback(() => {
    setSaveModal(true);
  }, [setSaveModal]);

  const handleExitModal = useCallback(() => {
    setExitModal(true);
  }, [setExitModal]);

  const handleSave = useCallback(
    async (accept: boolean) => {
      if (accept) {
        await Nui.post('appearance_save', data);
        setSaveModal(false);
      } else {
        setSaveModal(false);
      }
    },
    [setSaveModal, data],
  );

  const handleExit = useCallback(
    async (accept: boolean) => {
      if (accept) {
        await Nui.post('appearance_exit');
        setExitModal(false);
      } else {
        setExitModal(false);
      }
    },
    [setExitModal],
  );

  const handleModelChange = useCallback(
    async (value: string) => {
      const { appearanceSettings: _appearanceSettings, appearanceData } = await Nui.post(
        'appearance_change_model',
        value,
      );

      setAppearanceSettings(_appearanceSettings);
      setData(appearanceData);
    },
    [setData, setAppearanceSettings],
  );

  const handleHeadBlendChange = useCallback(
    (key: keyof PedHeadBlend, value: number) => {
      if (!data) return;

      const updatedHeadBlend = { ...data.headBlend, [key]: value };

      const updatedData = { ...data, headBlend: updatedHeadBlend };

      setData(updatedData);

      Nui.post('appearance_change_head_blend', updatedHeadBlend);
    },
    [data, setData],
  );

  const handleFaceFeatureChange = useCallback(
    (key: keyof PedFaceFeatures, value: number) => {
      if (!data) return;

      const updatedFaceFeatures = { ...data.faceFeatures, [key]: value };

      const updatedData = { ...data, faceFeatures: updatedFaceFeatures };

      setData(updatedData);

      Nui.post('appearance_change_face_feature', updatedFaceFeatures);
    },
    [data, setData],
  );

  const handleHairChange = useCallback(
    async (key: keyof PedHair, value: number) => {
      if (!data || !appearanceSettings) return;

      const updatedHair = { ...data.hair, [key]: value };

      const updatedData = { ...data, hair: updatedHair };

      setData(updatedData);

      let updatedHairSettings = await Nui.post('appearance_change_hair', updatedHair);

      const allowedTexture = getAllowedTexture(updatedHair.texture, updatedHairSettings);

      if (allowedTexture !== updatedHair.texture) {
        const allowedHair = { ...updatedHair, texture: allowedTexture };

        setData({ ...data, hair: allowedHair });

        updatedHairSettings = await Nui.post('appearance_change_hair', allowedHair);
      }

      const updatedSettings = { ...appearanceSettings, hair: updatedHairSettings };

      setAppearanceSettings(updatedSettings);
    },
    [data, setData, appearanceSettings, setAppearanceSettings],
  );

  const handleChangeFade = useCallback(async (value: number) => {
    if (!data || !appearanceSettings) return;
      const updatedTattoos = withFade(data.tattoos, { ...appearanceSettings.tattoos.items[FADE_ZONE][value] });
      await Nui.post('appearance_apply_tattoo', updatedTattoos);
      setData({ ...data, tattoos: updatedTattoos });
  }, [appearanceSettings, data, setData])

  const handleHeadOverlayChange = useCallback(
    (key: keyof PedHeadOverlays, option: keyof PedHeadOverlayValue, value: number) => {
      if (!data) return;

      const updatedValue = { ...data.headOverlays[key], [option]: value };

      const updatedData = { ...data, headOverlays: { ...data.headOverlays, [key]: updatedValue } };

      setData(updatedData);

      Nui.post('appearance_change_head_overlay', { ...data.headOverlays, [key]: updatedValue });
    },
    [data, setData],
  );

  const handleEyeColorChange = useCallback(
    (value: number) => {
      if (!data) return;

      const updatedData = { ...data, eyeColor: value };

      setData(updatedData);

      Nui.post('appearance_change_eye_color', value);
    },
    [data, setData],
  );

  const handleComponentDrawableChange = useCallback(
    async (component_id: number, drawable: number) => {
      if (!data || !appearanceSettings) return;

      const component = data.components.find(c => c.component_id === component_id);

      if (!component) return;

      const updatedComponent = { ...component, drawable, texture: 0 };

      const filteredComponents = data.components.filter(c => c.component_id !== component_id);

      const updatedComponents = [...filteredComponents, updatedComponent];

      const updatedData = { ...data, components: updatedComponents };

      setData(updatedData);

      const changeResult = splitLinkedComponents(await Nui.post('appearance_change_component', updatedComponent));

      let updatedComponentSettings = changeResult.settings;

      const { linkedComponents } = changeResult;

      const linkedIds = linkedComponents.map(({ component: linked }) => linked.component_id);

      const unlinkedComponents = filteredComponents.filter(c => !linkedIds.includes(c.component_id));

      let finalComponent = updatedComponent;

      const allowedTexture = getAllowedTexture(updatedComponent.texture, updatedComponentSettings);

      if (allowedTexture !== updatedComponent.texture) {
        finalComponent = { ...updatedComponent, texture: allowedTexture };

        updatedComponentSettings = splitLinkedComponents(await Nui.post('appearance_change_component', finalComponent)).settings;
      }

      if (finalComponent !== updatedComponent || linkedComponents.length > 0) {
        setData({
          ...data,
          components: [...unlinkedComponents, ...linkedComponents.map(({ component: linked }) => linked), finalComponent],
        });
      }

      const changedIds = [component_id, ...linkedIds];

      const filteredComponentsSettings = appearanceSettings.components.filter(c => !changedIds.includes(c.component_id));

      const updatedComponentsSettings = [
        ...filteredComponentsSettings,
        ...linkedComponents.map(({ settings: linkedSettings }) => linkedSettings),
        updatedComponentSettings,
      ];

      const updatedSettings = { ...appearanceSettings, components: updatedComponentsSettings };

      setAppearanceSettings(updatedSettings);
    },
    [data, setData, appearanceSettings, setAppearanceSettings],
  );

  const handleComponentTextureChange = useCallback(
    async (component_id: number, texture: number) => {
      if (!data || !appearanceSettings) return;

      const component = data.components.find(c => c.component_id === component_id);

      if (!component) return;

      const updatedComponent = { ...component, texture };

      const filteredComponents = data.components.filter(c => c.component_id !== component_id);

      const updatedComponents = [...filteredComponents, updatedComponent];

      const updatedData = { ...data, components: updatedComponents };

      setData(updatedData);

      const updatedComponentSettings = await Nui.post('appearance_change_component', updatedComponent);

      const filteredComponentsSettings = appearanceSettings.components.filter(c => c.component_id !== component_id);

      const updatedComponentsSettings = [...filteredComponentsSettings, updatedComponentSettings];

      const updatedSettings = { ...appearanceSettings, components: updatedComponentsSettings };

      setAppearanceSettings(updatedSettings);
    },
    [data, setData, appearanceSettings, setAppearanceSettings],
  );

  const handlePropDrawableChange = useCallback(
    async (prop_id: number, drawable: number) => {
      if (!data || !appearanceSettings) return;

      const prop = data.props.find(p => p.prop_id === prop_id);

      if (!prop) return;

      const updatedProp = { ...prop, drawable, texture: 0 };

      const filteredProps = data.props.filter(p => p.prop_id !== prop_id);

      const updatedProps = [...filteredProps, updatedProp];

      const updatedData = { ...data, props: updatedProps };

      setData(updatedData);

      let updatedPropSettings = await Nui.post('appearance_change_prop', updatedProp);

      const allowedTexture = getAllowedTexture(updatedProp.texture, updatedPropSettings);

      if (allowedTexture !== updatedProp.texture) {
        const allowedProp = { ...updatedProp, texture: allowedTexture };

        setData({ ...data, props: [...filteredProps, allowedProp] });

        updatedPropSettings = await Nui.post('appearance_change_prop', allowedProp);
      }

      const filteredPropsSettings = appearanceSettings.props.filter(c => c.prop_id !== prop_id);

      const updatedPropsSettings = [...filteredPropsSettings, updatedPropSettings];

      const updatedSettings = { ...appearanceSettings, props: updatedPropsSettings };

      setAppearanceSettings(updatedSettings);
    },
    [data, setData, appearanceSettings, setAppearanceSettings],
  );

  const handlePropTextureChange = useCallback(
    async (prop_id: number, texture: number) => {
      if (!data || !appearanceSettings) return;

      const prop = data.props.find(p => p.prop_id === prop_id);

      if (!prop) return;

      const updatedProp = { ...prop, texture };

      const filteredProps = data.props.filter(p => p.prop_id !== prop_id);

      const updatedProps = [...filteredProps, updatedProp];

      const updatedData = { ...data, props: updatedProps };

      setData(updatedData);

      const updatedPropSettings = await Nui.post('appearance_change_prop', updatedProp);

      const filteredPropsSettings = appearanceSettings.props.filter(c => c.prop_id !== prop_id);

      const updatedPropsSettings = [...filteredPropsSettings, updatedPropSettings];

      const updatedSettings = { ...appearanceSettings, props: updatedPropsSettings };

      setAppearanceSettings(updatedSettings);
    },
    [data, setData, appearanceSettings, setAppearanceSettings],
  );

  const isPedFreemodeModel = useMemo(() => {
    if (!data) return;

    return data.model === 'mp_m_freemode_01' || data.model === 'mp_f_freemode_01';
  }, [data]);

  const isPedMale = useMemo(() => {
    if(!data) return;

    if (data.model === 'mp_m_freemode_01') {
      return true;
    }

    return false
  }, [data]);

  const handleRandomize = useCallback(async () => {
    if (!data || !appearanceSettings) return;

    const randomized = randomizeAppearance(data, appearanceSettings, !!isPedMale);
    const updatedData = { ...data, ...randomized };

    setData(updatedData);

    Nui.post('appearance_change_head_blend', randomized.headBlend);
    Nui.post('appearance_change_face_feature', randomized.faceFeatures);
    Nui.post('appearance_change_head_overlay', randomized.headOverlays);
    Nui.post('appearance_change_eye_color', randomized.eyeColor);

    let hairSettings = await Nui.post('appearance_change_hair', randomized.hair);

    const allowedTexture = getAllowedTexture(randomized.hair.texture, hairSettings);

    if (allowedTexture !== randomized.hair.texture) {
      const allowedHair = { ...randomized.hair, texture: allowedTexture };

      setData({ ...updatedData, hair: allowedHair });

      hairSettings = await Nui.post('appearance_change_hair', allowedHair);
    }

    setAppearanceSettings({ ...appearanceSettings, hair: hairSettings });
  }, [data, appearanceSettings, isPedMale]);

  const { handleAppearanceUpdate, handleRandomOutfit, handleImportFace } = useEditorExtras({
    data,
    appearanceSettings,
    config,
    setData,
    setAppearanceSettings,
    setClothes,
  });

  const turnPed = isFeatureEnabled(display.features, 'cameraTurnPed');
  const cameraOrbit = useCameraOrbit({ turnPed });

  const handleLightChange = useCallback((enabled: boolean) => {
    setCameraExtras(state => state && { ...state, light: enabled });
    Nui.post('appearance_set_light', { enabled });
  }, []);

  const handlePoseChange = useCallback((pose: CameraPose) => {
    setCameraExtras(state => state && { ...state, pose });
    Nui.post('appearance_set_pose', { pose });
  }, []);

  const handleResetView = useCallback(() => {
    setRotate(ROTATE_INITIAL_STATE);
    Nui.post('appearance_set_camera', 'current');
  }, []);

  const filterTattoos = (tattooSettings: TattoosSettings) => {
    const items: TattooList = {};
    for (const zone in tattooSettings.items) {
      items[zone] = tattooSettings.items[zone].filter(tattoo => (isPedMale ? tattoo.hashMale : tattoo.hashFemale) !== '');
    }
    return { ...tattooSettings, items };
  };

  const handleApplyTattoo = useCallback(
    async (tattoo: Tattoo, opacity: number) => {
      if (!data) return;
      const updatedTattoos = withTattoo(data.tattoos, tattoo, opacity);
      const applied = await Nui.post('appearance_apply_tattoo', { tattoo: previewOf(tattoo, opacity), updatedTattoos });
      if(applied) {
        setData({ ...data, tattoos: updatedTattoos });
      }
    },
    [data, setData],
  );

  const handlePreviewTattoo = useCallback(
    (tattoo: Tattoo, opacity: number) => {
      if (!data) return;
      Nui.post('appearance_preview_tattoo', { data: data.tattoos, tattoo: previewOf(tattoo, opacity) });
    },
    [data],
  );

  const handleDeleteTattoo = useCallback(
    async (tattoo: Tattoo) => {
      if (!data) return;
      const updatedTattoos = withoutTattoo(data.tattoos, tattoo);
      await Nui.post('appearance_delete_tattoo', updatedTattoos);
      setData({ ...data, tattoos: updatedTattoos });
    },
    [data, setData],
  );

  const handleClearTattoos = useCallback(
    async () => {
      if (!data) return;
      const updatedTattoos = withoutTattoos(data.tattoos);
      await Nui.post('appearance_delete_tattoo', updatedTattoos);
      setData({ ...data, tattoos: updatedTattoos });
    },
    [data, setData],
  );

  useEffect(() => {
    let localesLoaded = !!locales;

    if(!localesLoaded) {
      fetchLocales().then(result => {
        localesLoaded = true;
        setLocales(result);
      });
    }

    Nui.onEvent('appearance_display', (data: DisplayPayload) => {
      // Never leave an invisible menu holding NUI focus while locales are still missing
      if (!localesLoaded) {
        setLocales(FALLBACK_LOCALES);
      }
      setDisplay({ appearance: true, asynchronous: data.asynchronous, features: data.features });
      setCameraExtras(data.camera);
    });

    Nui.onEvent('appearance_hide', () => {
      setDisplay({ appearance: false, asynchronous: false });
      setData(APPEARANCE_INITIAL_STATE);
      setStoredData(APPEARANCE_INITIAL_STATE);
      //setAppearanceSettings(SETTINGS_INITIAL_STATE);
      setCamera(CAMERA_INITIAL_STATE);
      setRotate(ROTATE_INITIAL_STATE);
      setCameraExtras(undefined);
      setOwnedOnly(undefined);
      // Lua restores the ped on close: the next menu starts with every piece worn
      setClothes(CLOTHES_INITIAL_STATE);
    });
  }, []);

  const fetchData = useCallback(async () => {
    const result = await Nui.post('appearance_get_data');
    setConfig(result.config);
    setStoredData(result.appearanceData);
    setData(result.appearanceData); 
  }, []);

  const fetchSettings = useCallback(async () => {
    if(appearanceSettings === undefined || appearanceSettings === SETTINGS_INITIAL_STATE) {
      const result = await Nui.post('appearance_get_settings');
      setAppearanceSettings(result.appearanceSettings);
    }
  }, []);

  useEffect(() => {
    if (display.appearance) {
      if(display.asynchronous) {
        (async () => {
          await fetchSettings();
          await fetchData();
        })();
      } else {
        fetchSettings().catch(console.error);
        fetchData().catch(console.error);
      }
    }
  }, [display.appearance]);

  if (!display.appearance || !config || !appearanceSettings || !data || !storedData || !locales) {
    return null;
  }

  const clothingGroups = isFeatureEnabled(display.features, 'clothingGroups') ? appearanceSettings.clothingGroups : undefined;

  const clothingItemsSettings = isFeatureEnabled(display.features, 'clothingItems') ? appearanceSettings.clothingItems : undefined;
  const clothingItems = clothingItemsSettings && {
    settings: clothingItemsSettings,
    ownedOnly: ownedOnly ?? clothingItemsSettings.mode === 'wardrobe',
    initial: storedData,
  };

  return (
    <>
      {wrapperTransition(
        (style, item) =>
          item && (
            <animated.div style={style}>
              <Wrapper {...(isFeatureEnabled(display.features, 'orbitCamera') ? cameraOrbit : {})}>
                <ThumbnailsContext.Provider
                  value={isFeatureEnabled(display.features, 'thumbnails') ? appearanceSettings.thumbnails : undefined}
                >
                <ClothingItemsContext.Provider value={clothingItems}>
                <Container>
                  {clothingItems && (config.components || config.props) && (
                    <ClothingItemsToolbar
                      ownedOnly={clothingItems.ownedOnly}
                      onToggleOwnedOnly={() => setOwnedOnly(!clothingItems.ownedOnly)}
                    />
                  )}
                  {/* Only when the whole head is editable (new characters, ped menu): a random face is a starting point there */}
                  {isFeatureEnabled(display.features, 'randomize') && isPedFreemodeModel && config.headBlend && config.faceFeatures && config.headOverlays && (
                    <Button onClick={handleRandomize} width="100%" margin="0 0 10px 0">
                      <FaDice size={16} />
                      {locales.randomize}
                    </Button>
                  )}
                  {isFeatureEnabled(display.features, 'randomOutfit') && (config.components || config.props) && (
                    <Button onClick={handleRandomOutfit} width="100%" margin="0 0 10px 0">
                      <FaRandom size={16} />
                      {locales.randomOutfit}
                    </Button>
                  )}
                  {isFeatureEnabled(display.features, 'starterOutfits') && config.starterOutfits && (
                    <StarterOutfits model={data.model} onAppearanceUpdate={handleAppearanceUpdate} />
                  )}
                  {config.ped && (
                    <Ped
                      settings={appearanceSettings.ped}
                      storedData={storedData.model}
                      data={data.model}
                      handleModelChange={handleModelChange}
                    />
                  )}
                  {appearanceSettings && (
                    <>
                      {isPedFreemodeModel && config.headBlend && (
                        <HeadBlend
                          settings={appearanceSettings.headBlend}
                          storedData={storedData.headBlend}
                          data={data.headBlend}
                          handleHeadBlendChange={handleHeadBlendChange}
                        />
                      )}
                      {isPedFreemodeModel && config.faceFeatures && (
                        <FaceFeatures
                          settings={appearanceSettings.faceFeatures}
                          storedData={storedData.faceFeatures}
                          data={data.faceFeatures}
                          handleFaceFeatureChange={handleFaceFeatureChange}
                        />
                      )}
                      {isFeatureEnabled(display.features, 'faceImportExport') && isPedFreemodeModel && config.headBlend && config.faceFeatures && (
                        <FaceCodeSection data={data} settings={appearanceSettings} onImport={handleImportFace} />
                      )}
                      {config.headOverlays && (
                        <HeadOverlays
                          settings={{
                            hair: appearanceSettings.hair,
                            headOverlays: appearanceSettings.headOverlays,
                            eyeColor: appearanceSettings.eyeColor,
                            fade: appearanceSettings.tattoos.items['ZONE_HAIR']
                          }}
                          storedData={{
                            hair: storedData.hair,
                            headOverlays: storedData.headOverlays,
                            eyeColor: storedData.eyeColor,
                            fade: storedData.tattoos?.ZONE_HAIR?.length > 0 ? storedData.tattoos.ZONE_HAIR[0] : null
                          }}
                          data={{
                            hair: data.hair,
                            headOverlays: data.headOverlays,
                            eyeColor: data.eyeColor,
                            fade: data.tattoos?.ZONE_HAIR?.length > 0 ? data.tattoos.ZONE_HAIR[0] : null
                          }}
                          isPedFreemodeModel={isPedFreemodeModel}
                          handleHairChange={handleHairChange}
                          handleHeadOverlayChange={handleHeadOverlayChange}
                          handleEyeColorChange={handleEyeColorChange}
                          handleChangeFade={handleChangeFade}
                          automaticFade={config.automaticFade}
                        />
                      )}
                    </>
                  )}
                  {config.components && (
                    <Components
                      settings={appearanceSettings.components}
                      data={data.components}
                      storedData={storedData.components}
                      handleComponentDrawableChange={handleComponentDrawableChange}
                      handleComponentTextureChange={handleComponentTextureChange}
                      componentConfig={config.componentConfig}
                      hasTracker={config.hasTracker}
                      isPedFreemodeModel={isPedFreemodeModel}
                      groups={clothingGroups}
                    />
                  )}
                  {config.props && (
                    <Props
                      settings={appearanceSettings.props}
                      data={data.props}
                      storedData={storedData.props}
                      handlePropDrawableChange={handlePropDrawableChange}
                      handlePropTextureChange={handlePropTextureChange}
                      propConfig={config.propConfig}
                      groups={clothingGroups}
                    />
                  )}
                  {isFeatureEnabled(display.features, 'outfitsInEditor') && config.components && (
                    <EditorOutfits
                      model={data.model}
                      clothesOff={clothes.head || clothes.body || clothes.bottom}
                      onAppearanceUpdate={handleAppearanceUpdate}
                    />
                  )}
                  {isPedFreemodeModel && config.tattoos && (
                    <Tattoos
                      settings={filterTattoos(appearanceSettings.tattoos)}
                      data={data.tattoos}
                      storedData={storedData.tattoos}
                      handleApplyTattoo={handleApplyTattoo}
                      handlePreviewTattoo={handlePreviewTattoo}
                      handleDeleteTattoo={handleDeleteTattoo}
                      handleClearTattoos={handleClearTattoos}
                    />
                  )}
                  {clothingItems && (config.components || config.props) && <ClothingCartPanel current={data} />}
                </Container>
                </ClothingItemsContext.Provider>
                </ThumbnailsContext.Provider>
                <CameraControls
                  locales={locales}
                  light={cameraExtras && isFeatureEnabled(display.features, 'cameraLight') ? cameraExtras.light : undefined}
                  pose={cameraExtras && isFeatureEnabled(display.features, 'cameraPoses') ? cameraExtras.pose : undefined}
                  orbit={isFeatureEnabled(display.features, 'orbitCamera')}
                  turnPed={turnPed}
                  onLightChange={handleLightChange}
                  onPoseChange={handlePoseChange}
                  onResetView={handleResetView}
                />
                <Options
                  camera={camera}
                  rotate={rotate}
                  clothes={clothes}
                  handleSetClothes={handleSetClothes}
                  handleSetCamera={handleSetCamera}
                  handleTurnAround={handleTurnAround}
                  handleRotateLeft={handleRotateLeft}
                  handleRotateRight={handleRotateRight}
                  handleSave={handleSaveModal}
                  handleExit={handleExitModal}
                  enableExit={config.enableExit}
                />
              </Wrapper>
            </animated.div>
          ),
      )}
      {saveModalTransition(
        (style, item) =>
          item && (
            <animated.div style={style}>
              <Modal
                title={locales.modal.save.title}
                description={saveDescription(locales, clothingItems, data)}
                accept={locales.modal.accept}
                decline={locales.modal.decline}
                handleAccept={() => handleSave(true)}
                handleDecline={() => handleSave(false)}
              />
            </animated.div>
          ),
      )}
      {exitModalTransition(
        (style, item) =>
          item && (
            <animated.div style={style}>
              <Modal
                title={locales.modal.exit.title}
                description={locales.modal.exit.description}
                accept={locales.modal.accept}
                decline={locales.modal.decline}
                handleAccept={() => handleExit(true)}
                handleDecline={() => handleExit(false)}
              />
            </animated.div>
          ),
      )}
    </>
  );
};

export default Appearance;
