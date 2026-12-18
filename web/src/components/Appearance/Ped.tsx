import { useCallback, useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';

import { useNuiState } from '../../hooks/nuiState';

import Section from './components/Section';
import Item from './components/Item';
import SelectInput from './components/SelectInput';

import { PedSettings } from '@illenium-appearance/contract';

interface PedProps {
  settings: PedSettings;
  storedData: string;
  data: string;
  handleModelChange: (value: string) => Promise<void>;
}

// Stepping only loads the model once the player stops on one for this long
const STEP_DEBOUNCE = 350;

const Picker = styled.div`
  width: 100%;

  display: flex;
  align-items: flex-end;

  outline: 0;

  > div {
    min-width: 0;
    flex-grow: 1;
    margin: 0 2px;
  }

  > button {
    height: 38px;
    min-width: 30px;

    display: flex;
    align-items: center;
    justify-content: center;

    color: rgba(${props => props.theme.fontColor || '255, 255, 255'}, 1);

    outline: 0;
    border: none;
    border-radius: 2px;

    background: rgba(23, 23, 23, 0.5);

    &:hover {
      color: rgba(${props => props.theme.fontColorHover || '255, 255, 255'}, 1);
      background: rgba(${props => props.theme.primaryBackground || '0, 0, 0'}, 0.9);
      ${props => (props.theme.smoothBackgroundTransition ? 'transition: background 0.2s;' : '')}
      ${props => (props.theme.scaleOnHover ? 'transform: scale(1.1);' : '')}
    }
  }
`;

const Ped = ({ settings, storedData, data, handleModelChange }: PedProps) => {
  const { locales } = useNuiState();

  // Model shown while stepping, before (or while) it is applied in game
  const [pending, setPending] = useState<string>();
  const pendingRef = useRef<string>(undefined);
  const debounceTimer = useRef<number | undefined>(undefined);
  // Model changes are serialized: the game swaps the player ped, so concurrent loads must not overlap
  const applying = useRef(false);
  const queued = useRef<string>(undefined);

  useEffect(() => () => window.clearTimeout(debounceTimer.current), []);

  const applyModel = useCallback(
    async (model: string) => {
      if (applying.current) {
        queued.current = model;
        return;
      }

      applying.current = true;
      let applied = model;
      try {
        // Apply whatever was requested meanwhile; only the latest request matters
        for (let next: string | undefined = model; next !== undefined; ) {
          await handleModelChange(next);
          applied = next;
          next = queued.current !== applied ? queued.current : undefined;
          queued.current = undefined;
        }
      } finally {
        applying.current = false;
        queued.current = undefined;
      }

      if (pendingRef.current === applied) {
        pendingRef.current = undefined;
        setPending(undefined);
      }
    },
    [handleModelChange],
  );

  const selectModel = useCallback(
    (model: string) => {
      window.clearTimeout(debounceTimer.current);
      pendingRef.current = model;
      setPending(model);
      applyModel(model).catch(console.error);
    },
    [applyModel],
  );

  const current = pending ?? data;
  const { items } = settings.model;

  const stepModel = useCallback(
    (factor: number) => {
      if (items.length === 0) return;

      const index = items.indexOf(current);
      const nextIndex = index === -1 ? (factor > 0 ? 0 : items.length - 1) : (index + factor + items.length) % items.length;
      const model = items[nextIndex];

      if (model === current) return;

      pendingRef.current = model;
      setPending(model);

      window.clearTimeout(debounceTimer.current);
      debounceTimer.current = window.setTimeout(() => {
        applyModel(model).catch(console.error);
      }, STEP_DEBOUNCE);
    },
    [items, current, applyModel],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;

      // Leave the arrows to the caret while searching in the select
      const target = event.target as HTMLElement;
      if (target instanceof HTMLInputElement && target.value !== '') return;

      event.preventDefault();
      stepModel(event.key === 'ArrowLeft' ? -1 : 1);
    },
    [stepModel],
  );

  if (!locales) {
    return null;
  }

  return (
    <Section title={locales.ped.title}>
      <Item>
        <Picker tabIndex={0} onKeyDown={handleKeyDown}>
          <button type="button" tabIndex={-1} onClick={() => stepModel(-1)}>
            <FiChevronLeft strokeWidth={5} />
          </button>
          <SelectInput
            title={locales.ped.model}
            items={items}
            defaultValue={current}
            clientValue={storedData}
            onChange={selectModel}
          />
          <button type="button" tabIndex={-1} onClick={() => stepModel(1)}>
            <FiChevronRight strokeWidth={5} />
          </button>
        </Picker>
      </Item>
    </Section>
  );
};

export default Ped;
