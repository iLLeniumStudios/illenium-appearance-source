import { useCallback, useEffect, useState } from 'react';
import { FaTshirt } from 'react-icons/fa';
import type { AppearanceUpdate, EditorOutfit, StarterOutfitList } from '@illenium-appearance/contract';

import Nui from '../../Nui';
import { useNuiState } from '../../hooks/nuiState';
import Section from './components/Section';
import Item from './components/Item';
import { ActionButton, OutfitName, Row, StatusText } from './components/Controls';

interface StarterOutfitsProps {
  /** Current ped model: starter outfits exist per model */
  model: string;
  onAppearanceUpdate: (update: AppearanceUpdate) => void;
}

// Outfits admins picked for new characters (feature starterOutfits, config.starterOutfits); hidden when there are none
const StarterOutfits = ({ model, onAppearanceUpdate }: StarterOutfitsProps) => {
  const { locales } = useNuiState();
  const [outfits, setOutfits] = useState<EditorOutfit[]>([]);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    Nui.post('appearance_get_starter_outfits')
      .then((result: StarterOutfitList) => {
        if (current) setOutfits(result.outfits);
      })
      .catch(console.error);
    return () => {
      current = false;
    };
  }, [model]);

  const handleApply = useCallback(
    async (id: string) => {
      setBusy(true);
      const result: AppearanceUpdate | false = await Nui.post('appearance_apply_outfit', { id });
      setBusy(false);
      setFailed(!result);
      if (result) onAppearanceUpdate(result);
    },
    [onAppearanceUpdate],
  );

  if (!locales || outfits.length === 0) return null;

  return (
    <Section title={locales.starterOutfits.title} deps={[outfits, failed]}>
      <Item title={locales.starterOutfits.description}>
        {outfits.map(outfit => (
          <Row key={outfit.id}>
            <OutfitName title={outfit.name}>{outfit.name}</OutfitName>
            <ActionButton type="button" disabled={busy} onClick={() => handleApply(outfit.id)}>
              <FaTshirt size={14} />
              {locales.outfits.apply}
            </ActionButton>
          </Row>
        ))}
        {failed && <StatusText $ok={false}>{locales.outfits.errors.apply}</StatusText>}
      </Item>
    </Section>
  );
};

export default StarterOutfits;
