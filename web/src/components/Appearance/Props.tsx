import { useContext } from 'react';
import { useNuiState } from '../../hooks/nuiState';

import Section from './components/Section';
import Item from './components/Item';
import { FlexWrapper } from './styles';
import Input from './components/Input';
import DrawableThumbnails from './Thumbnails';
import { ClothingItemBar, ClothingItemsContext, ownedOnlySettings } from './ClothingItems';

import { ClothingGroupSettings, PropSettings, PedProp, PropConfig } from '@illenium-appearance/contract';

// Section toggle each prop belongs to; clothing groups follow it
const PROP_CONFIG_KEYS: Record<number, keyof PropConfig> = {
  0: 'hats',
  1: 'glasses',
  2: 'ear',
  6: 'watches',
  7: 'bracelets',
};

interface PropsProps {
  settings: PropSettings[];
  data: PedProp[];
  storedData: PedProp[];
  handlePropDrawableChange: (prop_id: number, drawable: number) => void;
  handlePropTextureChange: (prop_id: number, texture: number) => void;
  propConfig: PropConfig;
  groups?: ClothingGroupSettings[];
}

interface DataById<T> {
  [key: number]: T;
}

const Props = ({
  settings,
  data,
  storedData,
  handlePropDrawableChange,
  handlePropTextureChange,
  propConfig,
  groups = [],
}: PropsProps) => {
  const { locales } = useNuiState();
  const clothingItems = useContext(ClothingItemsContext);

  // With clothing items' "owned only" filter, pieces the character does not own join the blacklist
  const settingsById = settings.reduce((object, { prop_id, drawable, texture, blacklist }) => {
    const current = data.find(p => p.prop_id === prop_id)?.drawable ?? -1;
    return {
      ...object,
      [prop_id]: ownedOnlySettings(clothingItems, 'prop', prop_id, { drawable, texture, blacklist }, current),
    };
  }, {} as DataById<Omit<PropSettings, 'prop_id'>>);

  const propsById: any = data.reduce((object, { prop_id, drawable, texture }) => {
    return { ...object, [prop_id]: { drawable, texture } };
  }, {} as DataById<Omit<PedProp, 'prop_id'>>);

  const storedPropsById: any = storedData.reduce((object, { prop_id, drawable, texture }) => {
    return { ...object, [prop_id]: { drawable, texture } };
  }, {} as DataById<Omit<PedProp, 'prop_id'>>);

  if (!locales) {
    return null;
  }

  // Under the steppers: ownership and take off (feature clothingItems), image strip / grid (feature thumbnails); each
  // renders nothing while its feature is off
  const slotExtras = (propId: number, drawables?: number[]) => (
    <>
      <ClothingItemBar
        kind="prop"
        id={propId}
        drawable={propsById[propId].drawable}
        texture={propsById[propId].texture}
        onTakeOff={value => handlePropDrawableChange(propId, value)}
      />
      <DrawableThumbnails
        kind="prop"
        id={propId}
        drawable={propsById[propId].drawable}
        texture={propsById[propId].texture}
        settings={settingsById[propId]}
        drawables={drawables}
        onSelect={value => handlePropDrawableChange(propId, value)}
      />
    </>
  );

  const propGroups = groups.filter(({ prop_id }) => prop_id !== undefined && propConfig[PROP_CONFIG_KEYS[prop_id]]);

  return (
    <>
    <Section title={locales.props.title}>
      {propConfig.hats && <Item title={locales.props.hats}>
        <FlexWrapper>
          <Input
            title={locales.props.drawable}
            min={settingsById[0].drawable.min}
            max={settingsById[0].drawable.max}
            defaultValue={propsById[0].drawable}
            clientValue={storedPropsById[0].drawable}
            blacklisted={settingsById[0].blacklist.drawables}
            onChange={value => handlePropDrawableChange(0, value)}
          />
          <Input
            title={locales.props.texture}
            min={settingsById[0].texture.min}
            max={settingsById[0].texture.max}
            defaultValue={propsById[0].texture}
            clientValue={storedPropsById[0].texture}
            blacklisted={settingsById[0].blacklist.textures}
            onChange={value => handlePropTextureChange(0, value)}
          />
        </FlexWrapper>
        {slotExtras(0)}
      </Item>}
      {propConfig.glasses && <Item title={locales.props.glasses}>
        <FlexWrapper>
          <Input
            title={locales.props.drawable}
            min={settingsById[1].drawable.min}
            max={settingsById[1].drawable.max}
            defaultValue={propsById[1].drawable}
            clientValue={storedPropsById[1].drawable}
            blacklisted={settingsById[1].blacklist.drawables}
            onChange={value => handlePropDrawableChange(1, value)}
          />
          <Input
            title={locales.props.texture}
            min={settingsById[1].texture.min}
            max={settingsById[1].texture.max}
            defaultValue={propsById[1].texture}
            clientValue={storedPropsById[1].texture}
            blacklisted={settingsById[1].blacklist.textures}
            onChange={value => handlePropTextureChange(1, value)}
          />
        </FlexWrapper>
        {slotExtras(1)}
      </Item>}
      {propConfig.ear && <Item title={locales.props.ear}>
        <FlexWrapper>
          <Input
            title={locales.props.drawable}
            min={settingsById[2].drawable.min}
            max={settingsById[2].drawable.max}
            defaultValue={propsById[2].drawable}
            clientValue={storedPropsById[2].drawable}
            blacklisted={settingsById[2].blacklist.drawables}
            onChange={value => handlePropDrawableChange(2, value)}
          />
          <Input
            title={locales.props.texture}
            min={settingsById[2].texture.min}
            max={settingsById[2].texture.max}
            defaultValue={propsById[2].texture}
            clientValue={storedPropsById[2].texture}
            blacklisted={settingsById[2].blacklist.textures}
            onChange={value => handlePropTextureChange(2, value)}
          />
        </FlexWrapper>
        {slotExtras(2)}
      </Item>}
      {propConfig.watches && <Item title={locales.props.watches}>
        <FlexWrapper>
          <Input
            title={locales.props.drawable}
            min={settingsById[6].drawable.min}
            max={settingsById[6].drawable.max}
            defaultValue={propsById[6].drawable}
            clientValue={storedPropsById[6].drawable}
            blacklisted={settingsById[6].blacklist.drawables}
            onChange={value => handlePropDrawableChange(6, value)}
          />
          <Input
            title={locales.props.texture}
            min={settingsById[6].texture.min}
            max={settingsById[6].texture.max}
            defaultValue={propsById[6].texture}
            clientValue={storedPropsById[6].texture}
            blacklisted={settingsById[6].blacklist.textures}
            onChange={value => handlePropTextureChange(6, value)}
          />
        </FlexWrapper>
        {slotExtras(6)}
      </Item>}
      {propConfig.bracelets && <Item title={locales.props.bracelets}>
        <FlexWrapper>
          <Input
            title={locales.props.drawable}
            min={settingsById[7].drawable.min}
            max={settingsById[7].drawable.max}
            defaultValue={propsById[7].drawable}
            clientValue={storedPropsById[7].drawable}
            blacklisted={settingsById[7].blacklist.drawables}
            onChange={value => handlePropDrawableChange(7, value)}
          />
          <Input
            title={locales.props.texture}
            min={settingsById[7].texture.min}
            max={settingsById[7].texture.max}
            defaultValue={propsById[7].texture}
            clientValue={storedPropsById[7].texture}
            blacklisted={settingsById[7].blacklist.textures}
            onChange={value => handlePropTextureChange(7, value)}
          />
        </FlexWrapper>
        {slotExtras(7)}
      </Item>}
    </Section>
    {propGroups.map(({ id, label, prop_id, drawables }) => {
      const propId = prop_id as number;
      // "Owned only" (clothingItems): skip the group positions whose drawable the filter blacklists
      const blocked = new Set(clothingItems?.ownedOnly ? settingsById[propId].blacklist.drawables : []);
      const blockedPositions = drawables.flatMap((drawable, index) => (blocked.has(drawable) ? [index + 1] : []));
      return (
        <Section key={id} title={label}>
          <Item>
            <FlexWrapper>
              {/* Steps through the group's drawables by position (1-based; 0 = current drawable is not in the group) */}
              <Input
                title={locales.props.drawable}
                min={1}
                max={drawables.length}
                blacklisted={blockedPositions}
                defaultValue={drawables.indexOf(propsById[propId].drawable) + 1}
                clientValue={drawables.indexOf(storedPropsById[propId].drawable) + 1}
                onChange={value => handlePropDrawableChange(propId, drawables[value - 1])}
              />
              <Input
                title={locales.props.texture}
                min={settingsById[propId].texture.min}
                max={settingsById[propId].texture.max}
                defaultValue={propsById[propId].texture}
                clientValue={storedPropsById[propId].texture}
                blacklisted={settingsById[propId].blacklist.textures}
                onChange={value => handlePropTextureChange(propId, value)}
              />
            </FlexWrapper>
            {slotExtras(propId, drawables)}
          </Item>
        </Section>
      );
    })}
    </>
  );
};

export default Props;
