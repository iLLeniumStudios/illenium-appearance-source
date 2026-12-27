import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import styled, { css } from 'styled-components';
import { FiGrid, FiX } from 'react-icons/fi';
import { thumbnailUrl, type ThumbnailKind, type ThumbnailSettings } from '@illenium-appearance/contract';

import { useNuiState } from '../../hooks/nuiState';
import { allowedDrawables, windowAround } from './thumbnailList';

// Clothing images (feature `thumbnails`): a strip around the current drawable and a toggleable grid of every drawable

/** URL templates of the current ped; undefined hides every thumbnail */
export const ThumbnailsContext = createContext<ThumbnailSettings | undefined>(undefined);

const STRIP_SIZE = 5;
// Grid tiles are mounted in batches as the grid scrolls, so a slot with hundreds of drawables opens instantly
const GRID_BATCH = 40;

// Images that failed once (missing files are normal) render the number fallback straight away afterwards
const failedImages = new Set<string>();

const TileButton = styled.button<{ $selected: boolean }>`
  position: relative;
  aspect-ratio: 1;
  min-width: 0;

  display: flex;
  align-items: center;
  justify-content: center;

  padding: 0;
  overflow: hidden;

  border: 2px solid transparent;
  border-radius: 4px;

  color: rgba(${props => props.theme.fontColor || '255, 255, 255'}, 0.9);
  background: rgba(${props => props.theme.secondaryBackground || '0, 0, 0'}, 0.6);
  cursor: pointer;

  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  &:hover {
    border-color: rgba(${props => props.theme.fontColor || '255, 255, 255'}, 0.35);
  }

  ${({ $selected }) =>
    $selected &&
    css`
      border-color: rgba(${props => props.theme.primaryBackgroundSelected || '255, 255, 255'}, 1);

      &:hover {
        border-color: rgba(${props => props.theme.primaryBackgroundSelected || '255, 255, 255'}, 1);
      }
    `}
`;

const TileLabel = styled.span<{ $fallback: boolean }>`
  position: absolute;
  z-index: 1;

  ${({ $fallback }) =>
    $fallback
      ? css`
          font-size: 13px;
        `
      : css`
          right: 3px;
          bottom: 2px;
          padding: 0 3px;
          border-radius: 2px;
          font-size: 10px;
          background: rgba(0, 0, 0, 0.55);
        `}
`;

const Strip = styled.div`
  width: 100%;

  display: grid;
  grid-template-columns: repeat(${STRIP_SIZE + 1}, minmax(0, 1fr));
  gap: 4px;
`;

const Grid = styled.div`
  position: relative;
  width: 100%;
  max-height: 264px;
  margin-top: 6px;

  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 4px;

  overflow-y: auto;

  ::-webkit-scrollbar {
    width: 4px;
  }

  ::-webkit-scrollbar-thumb {
    border-radius: 2px;
    background: rgba(${props => props.theme.fontColor || '255, 255, 255'}, 0.3);
  }
`;

const Container = styled.div`
  width: 100%;
`;

interface TileProps {
  url?: string;
  label: string;
  selected: boolean;
  onClick: () => void;
}

const Tile = ({ url, label, selected, onClick }: TileProps) => {
  const [failed, setFailed] = useState(() => url === undefined || failedImages.has(url));

  const handleError = useCallback(() => {
    if (url) failedImages.add(url);
    setFailed(true);
  }, [url]);

  return (
    <TileButton type="button" $selected={selected} onClick={onClick} title={label} aria-pressed={selected}>
      {!failed && <img src={url} alt="" loading="lazy" decoding="async" draggable={false} onError={handleError} />}
      <TileLabel $fallback={failed}>{label}</TileLabel>
    </TileButton>
  );
};

interface DrawableThumbnailsProps {
  kind: ThumbnailKind;
  id: number;
  drawable: number;
  texture: number;
  /** Drawable range and blacklist of the slot */
  settings: { drawable: { min: number; max: number }; blacklist: { drawables: number[] } };
  /** Explicit drawables instead of the whole range (clothing groups) */
  drawables?: number[];
  onSelect: (drawable: number) => void;
}

const DrawableThumbnails = ({ kind, id, drawable, texture, settings, drawables, onSelect }: DrawableThumbnailsProps) => {
  const thumbnails = useContext(ThumbnailsContext);
  const { locales } = useNuiState();

  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(GRID_BATCH);
  const gridRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const { min, max } = settings.drawable;
  const blacklisted = settings.blacklist.drawables;
  const values = useMemo(
    () => (drawables ? drawables.filter(value => !blacklisted.includes(value)) : allowedDrawables(min, max, blacklisted)),
    [drawables, min, max, blacklisted],
  );

  const toggle = useCallback(() => {
    if (!open) {
      // Mount at least up to the current drawable so it can be scrolled into view
      setCount(Math.max(GRID_BATCH, values.indexOf(drawable) + GRID_BATCH / 2));
    }
    setOpen(!open);
  }, [open, values, drawable]);

  // Bring the current drawable into view once the grid opened
  useEffect(() => {
    const grid = gridRef.current;
    const selected = grid?.querySelector<HTMLElement>('[aria-pressed="true"]');
    // Scroll the grid only; scrollIntoView would also scroll the menu
    if (open && grid && selected) {
      grid.scrollTop = selected.offsetTop - (grid.clientHeight - selected.offsetHeight) / 2;
    }
    // Only on open: later selections happen where the player is looking
  }, [open]);

  // Mount the next batch when the end of the grid scrolls into view
  useEffect(() => {
    const grid = gridRef.current;
    const sentinel = sentinelRef.current;
    if (!open || !grid || !sentinel || count >= values.length) return;

    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          setCount(current => Math.min(current + GRID_BATCH, values.length));
        }
      },
      { root: grid, rootMargin: '120px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [open, count, values.length]);

  if (!thumbnails || !locales || values.length === 0) return null;

  const tile = (value: number) => {
    const url = thumbnailUrl(thumbnails, kind, id, value, value === drawable ? texture : 0);
    return (
      <Tile
        key={`${value}:${url ?? ''}`}
        url={url}
        label={value < 0 ? locales.thumbnails.none : String(value)}
        selected={value === drawable}
        onClick={() => onSelect(value)}
      />
    );
  };

  return (
    <Container>
      <Strip>
        {windowAround(values, drawable, STRIP_SIZE).map(tile)}
        <TileButton
          type="button"
          $selected={open}
          onClick={toggle}
          title={open ? locales.thumbnails.close : locales.thumbnails.browse}
          aria-label={open ? locales.thumbnails.close : locales.thumbnails.browse}
        >
          {open ? <FiX size={18} /> : <FiGrid size={18} />}
        </TileButton>
      </Strip>
      {open && (
        <Grid ref={gridRef}>
          {values.slice(0, count).map(tile)}
          {count < values.length && <div ref={sentinelRef} style={{ gridColumn: '1 / -1', height: 1 }} />}
        </Grid>
      )}
    </Container>
  );
};

export default DrawableThumbnails;
