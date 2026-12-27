import { useCallback, useEffect, useState } from 'react';
import { FaSave, FaSyncAlt, FaTshirt } from 'react-icons/fa';
import type {
  AppearanceUpdate,
  EditorOutfitList,
  EditorOutfitSource,
  SaveOutfitRequest,
  SaveOutfitResponse,
} from '@illenium-appearance/contract';

import Nui from '../../Nui';
import { useNuiState } from '../../hooks/nuiState';
import Section from './components/Section';
import Item from './components/Item';
import { ActionButton, Badge, Hint, OutfitName, Row, StatusText, TextInput } from './components/Controls';

const MAX_NAME_LENGTH = 50;

interface Status {
  ok: boolean;
  text: string;
}

interface EditorOutfitsProps {
  /** Current ped model: the list only holds outfits for it */
  model: string;
  /** Clothes taken off with the clothes toggles: Lua saves what the ped wears, so saving waits until they are back on */
  clothesOff: boolean;
  onAppearanceUpdate: (update: AppearanceUpdate) => void;
}

// Saved and job / gang outfits inside the editor (feature outfitsInEditor)
const EditorOutfits = ({ model, clothesOff, onAppearanceUpdate }: EditorOutfitsProps) => {
  const { locales } = useNuiState();
  const [list, setList] = useState<EditorOutfitList>();
  const [name, setName] = useState('');
  const [status, setStatus] = useState<Status>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    Nui.post('appearance_get_outfits')
      .then((result: EditorOutfitList) => {
        if (current) setList(result);
      })
      .catch(console.error);
    return () => {
      current = false;
    };
  }, [model]);

  const handleApply = useCallback(
    async (id: string) => {
      if (!locales) return;
      setBusy(true);
      const result: AppearanceUpdate | false = await Nui.post('appearance_apply_outfit', { id });
      setBusy(false);
      if (result) {
        onAppearanceUpdate(result);
        setStatus(undefined);
      } else {
        setStatus({ ok: false, text: locales.outfits.errors.apply });
      }
    },
    [locales, onAppearanceUpdate],
  );

  const save = useCallback(
    async (request: SaveOutfitRequest, successText: string) => {
      if (!locales) return;
      setBusy(true);
      const result: SaveOutfitResponse = await Nui.post('appearance_save_outfit', request);
      setBusy(false);
      setList(result);
      if (result.success) {
        setStatus({ ok: true, text: successText });
        if ('name' in request) setName('');
      } else {
        setStatus({ ok: false, text: locales.outfits.errors[result.error ?? 'failed'] });
      }
    },
    [locales],
  );

  if (!locales || !list) return null;

  // The outfits a store sells and the look the player came in with are newer than this page's own words
  const sourceName = (source: EditorOutfitSource): string | undefined =>
    source === 'store'
      ? locales.ui?.staff.storeOutfits
      : source === 'own'
        ? undefined
        : locales.outfits.sources[source];

  const trimmedName = name.trim();
  const canSave = !busy && !clothesOff && trimmedName !== '' && list.saved < list.max;
  const handleSave = () => {
    if (canSave) save({ name: trimmedName }, locales.outfits.saved);
  };

  return (
    <Section title={locales.outfits.title}>
      <Item title={locales.outfits.count.replace('%d', String(list.saved)).replace('%d', String(list.max))}>
        {list.outfits.length === 0 && <Hint>{locales.outfits.empty}</Hint>}
        {list.outfits.map(outfit => (
          <Row key={outfit.id}>
            <OutfitName title={outfit.name}>{outfit.name}</OutfitName>
            <Badge>{sourceName(outfit.source)}</Badge>
            <ActionButton type="button" title={locales.outfits.apply} disabled={busy} onClick={() => handleApply(outfit.id)}>
              <FaTshirt size={14} />
            </ActionButton>
            {outfit.source === 'player' && (
              <ActionButton
                type="button"
                title={locales.outfits.update}
                disabled={busy || clothesOff}
                onClick={() => save({ id: outfit.id }, locales.outfits.updated)}
              >
                <FaSyncAlt size={13} />
              </ActionButton>
            )}
          </Row>
        ))}
      </Item>
      <Item>
        <Row>
          <TextInput
            value={name}
            maxLength={MAX_NAME_LENGTH}
            placeholder={locales.outfits.namePlaceholder}
            onChange={event => setName(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter') handleSave();
            }}
          />
        </Row>
        <Row>
          <ActionButton type="button" style={{ flex: 1 }} disabled={!canSave} onClick={handleSave}>
            <FaSave size={14} />
            {locales.outfits.save}
          </ActionButton>
        </Row>
        {status && <StatusText $ok={status.ok}>{status.text}</StatusText>}
      </Item>
    </Section>
  );
};

export default EditorOutfits;
