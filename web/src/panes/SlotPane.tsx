import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  clothingSlotRule,
  ownedClothingDrawables,
  ownedClothingTextures,
  isFreeClothingPiece,
  type CartLine,
  type ClothingItemsSettings,
} from '@illenium-appearance/contract';
import { Badge, Button, EmptyState, IconSearch, KeyCap, TextField, formatMoney } from '@illume';
import { fmt, useLocales } from '../locales/i18n';
import type { AppLocales } from '../locales/en';
import { allowedValues, slotSettings, slotValue, type SlotRef, type SlotValue } from '../editor/appearance';
import { useFavourites } from '../editor/favourites';
import { useShell, usePaneKeys } from '../shell/context';
import { ItemGrid, type ItemGridHandle } from '../ui/ItemGrid';
import { Swatches } from '../ui/Swatches';
import { Stepper } from '../ui/Stepper';
import { PieceStepper } from '../ui/PieceStepper';
import { GridModeToggle, NumberChip, NUMBER_COLUMNS, NUMBER_ROW_HEIGHT } from '../ui/NumberChip';
import { matchesQuery, useGridMode } from '../editor/gridMode';
import { IconStar } from '../icons';
import type { Section } from '../sections';
import { PaneFrame } from './Pane';
import { Chips, type Chip } from './Chips';

type Filter = 'all' | 'owned' | 'favourites' | `group:${number}`;

/** Status word of a tried-on piece in the quote (its price when it is bought) */
export function lineText(line: CartLine, strings: AppLocales['ui']['cart']): string {
  return line.status === 'buy' ? formatMoney(line.price) : strings.statuses[line.status];
}

/** Drawables the "owned" filter keeps: owned and free ones plus the one the visit started with; undefined: no filter */
function ownedDrawables(items: ClothingItemsSettings | undefined, slot: SlotRef, initial: SlotValue): Set<number> | undefined {
  if (!items || items.mode === 'free' || clothingSlotRule(items, slot.kind, slot.id)?.all) return undefined;
  const owned = new Set(ownedClothingDrawables(items, slot.kind, slot.id));
  owned.add(initial.drawable);
  return owned;
}

/** A clothing slot: filters, search, the image grid, the colourway row and the selected piece */
export function SlotPane({ section, slot }: { section: Section; slot: SlotRef }) {
  const locales = useLocales();
  const { ui } = locales;
  const { editor, actions, has, thumbnails, quote } = useShell();
  useSyncExternalStore(thumbnails.subscribe, thumbnails.getVersion);
  const grid = useRef<ItemGridHandle>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  const settings = slotSettings(editor.settings, slot);
  const current = slotValue(editor.data, slot);
  const initial = slotValue(editor.initial, slot);
  const items = has('clothingItems') ? editor.settings.clothingItems : undefined;
  const owned = ownedDrawables(items, slot, initial);
  const groups = has('clothingGroups')
    ? (editor.settings.clothingGroups ?? []).filter(group => (slot.kind === 'component' ? group.component_id : group.prop_id) === slot.id)
    : [];
  const { favourites, toggle } = useFavourites(`${editor.data.model}:${slot.kind}:${slot.id}`);
  const [filter, setFilter] = useState<Filter>(owned && items?.mode === 'wardrobe' ? 'owned' : 'all');
  const [search, setSearch] = useState('');
  const { mode, setMode } = useGridMode(thumbnails.enabled);
  const numbers = mode === 'numbers';

  const all = settings ? allowedValues(settings.drawable.min, settings.drawable.max, settings.blacklist.drawables) : [];
  const favouriteSet = new Set(favourites);
  const filtered = all.filter(drawable => {
    if (filter === 'owned' && owned && !owned.has(drawable)) return false;
    if (filter === 'favourites' && !favouriteSet.has(drawable)) return false;
    if (filter.startsWith('group:')) {
      const group = groups.find(candidate => `group:${candidate.id}` === filter);
      if (group && !group.drawables.includes(drawable)) return false;
    }
    return matchesQuery(drawable, thumbnails.name(slot, drawable), search);
  });

  // A name search needs every name of the slot (loaded once, a page at a time)
  const nameSearch = thumbnails.named && /[^\d#\s-]/.test(search);
  const lastDrawable = settings?.drawable.max ?? -1;
  useEffect(() => {
    if (nameSearch && lastDrawable >= 0) thumbnails.ensureNames({ kind: slot.kind, id: slot.id }, 0, lastDrawable);
  }, [nameSearch, lastDrawable, thumbnails, slot.kind, slot.id]);

  const line = quote.quote?.lines.find(entry => entry.kind === slot.kind && entry.id === slot.id);

  let textures = settings && current.drawable >= 0 ? allowedValues(Math.max(0, settings.texture.min), settings.texture.max, settings.blacklist.textures) : [];
  // The owned filter steps through the owned colours of a piece that is not free
  if (filter === 'owned' && items && current.drawable >= 0 && !isFreeClothingPiece(items, { ...slot, drawable: current.drawable, texture: 0 })) {
    const allowed = new Set(ownedClothingTextures(items, slot.kind, slot.id, current.drawable));
    if (initial.drawable === current.drawable) allowed.add(initial.texture);
    textures = textures.filter(texture => allowed.has(texture));
  }

  const select = (drawable: number) => {
    let texture = drawable === initial.drawable ? initial.texture : 0;
    if (filter === 'owned' && items && drawable !== initial.drawable) {
      texture = ownedClothingTextures(items, slot.kind, slot.id, drawable)[0] ?? 0;
    }
    void actions.changeSlot(slot, { drawable, texture });
  };

  const selectTexture = (texture: number) => void actions.changeSlot(slot, { drawable: current.drawable, texture });

  const stepTexture = (delta: number) => {
    if (textures.length < 2) return;
    const index = textures.indexOf(current.texture);
    selectTexture(textures[(index + delta + textures.length) % textures.length]);
  };

  const takeOff =
    slot.kind === 'prop'
      ? -1
      : items
        ? clothingSlotRule(items, slot.kind, slot.id)?.takeOff
        : undefined;

  usePaneKeys(event => {
    const key = event.key.toLowerCase();
    if (key === 'z') stepTexture(-1);
    else if (key === 'x') stepTexture(1);
    else if (key === 'f' && current.drawable >= 0) toggle(current.drawable);
    else if (event.key === '/') searchInput.current?.focus();
    else return false;
    return true;
  });

  if (!settings) return null;

  const chips: Chip<Filter>[] = [
    { id: 'all', label: ui.grid.all, count: all.length },
    ...(owned ? [{ id: 'owned' as const, label: ui.grid.owned, count: all.filter(drawable => owned.has(drawable)).length }] : []),
    { id: 'favourites', label: ui.grid.favourites, icon: <IconStar size={13} />, count: all.filter(drawable => favouriteSet.has(drawable)).length },
    ...groups.map(group => ({ id: `group:${group.id}` as const, label: group.label })),
  ];

  const nameOf = (drawable: number) => (drawable < 0 ? undefined : thumbnails.name(slot, drawable));
  const describe = (drawable: number) => {
    if (drawable < 0) return ui.grid.none;
    const name = nameOf(drawable);
    return name ? `${fmt(ui.grid.item, drawable)}, ${name}` : fmt(ui.grid.item, drawable);
  };

  /** The tile's price text: the tried-on piece shows the quote's line, the others the server's price of a new piece */
  const priceText = (drawable: number, selected: boolean): string | undefined => {
    const wearing = drawable === initial.drawable;
    const tileLine = selected && line && line.drawable === drawable ? line : undefined;
    if (tileLine) return lineText(tileLine, ui.cart);
    const price = wearing || owned?.has(drawable) ? undefined : thumbnails.price(slot, drawable);
    return price === undefined ? undefined : price > 0 ? formatMoney(price) : ui.cart.statuses.free;
  };

  const renderChip = (drawable: number, selected: boolean) => (
    <NumberChip
      label={drawable < 0 ? '—' : String(drawable)}
      wearing={drawable === initial.drawable}
      owned={drawable !== initial.drawable && owned?.has(drawable)}
      favourite={favouriteSet.has(drawable)}
      price={priceText(drawable, selected)}
    />
  );

  const renderTile = (drawable: number, selected: boolean) => {
    const url = thumbnails.url(slot, drawable, selected ? current.texture : 0);
    const wearing = drawable === initial.drawable;
    const price = priceText(drawable, selected);
    const name = nameOf(drawable);
    return (
      <>
        <span className="ap-tile__art">
          {drawable < 0 ? (
            <span className="ap-tile__num ap-tile__num--none">{ui.grid.none}</span>
          ) : url ? (
            <img src={url} alt="" loading="lazy" onError={() => thumbnails.markFailed(url)} />
          ) : (
            <span className="ap-tile__num">{drawable}</span>
          )}
        </span>
        <span className="ap-tile__badges">
          {wearing && <Badge tone="accent">{ui.grid.wearing}</Badge>}
          {!wearing && owned?.has(drawable) && <Badge tone="success">{ui.grid.owned}</Badge>}
        </span>
        {favouriteSet.has(drawable) && <IconStar size={13} filled className="ap-tile__fav" />}
        <span className="ap-tile__meta">
          <span className="ap-tile__id il-num">{drawable < 0 ? '—' : `#${drawable}`}</span>
          {name && (
            <span className="ap-tile__name" title={name}>
              {name}
            </span>
          )}
          {price !== undefined && <span className="ap-tile__price">{price}</span>}
        </span>
      </>
    );
  };

  const query = search.trim();
  const empty =
    filter === 'favourites' && query === '' ? (
      <EmptyState icon={<IconStar size={24} />} title={ui.grid.favourites} description={ui.grid.emptyFavourites} />
    ) : (
      <EmptyState
        icon={<IconSearch size={24} />}
        title={fmt(ui.grid.noResults, query ? `"${query}"` : ui.grid.all)}
        action={
          <Button
            size="sm"
            onClick={() => {
              setSearch('');
              setFilter('all');
            }}
          >
            {ui.grid.clearSearch}
          </Button>
        }
      />
    );

  return (
    <PaneFrame section={section} meta={fmt(ui.grid.count, filtered.length)} fixed>
      <div className="ap-toolbar">
        <TextField
          ref={searchInput}
          className="ap-search"
          label={ui.grid.search}
          hideLabel
          placeholder={thumbnails.named ? ui.grid.searchNames : ui.grid.search}
          value={search}
          inputMode={thumbnails.named ? 'text' : 'numeric'}
          leading={<IconSearch size={16} />}
          trailing={<KeyCap>/</KeyCap>}
          onChange={event => setSearch(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Escape' && search !== '') {
              event.preventDefault();
              setSearch('');
            } else if (event.key === 'Enter' || event.key === 'ArrowDown') {
              event.preventDefault();
              const exact = Number(query.replace(/^#/, ''));
              if (event.key === 'Enter' && query !== '' && filtered.includes(exact)) select(exact);
              else if (event.key === 'Enter' && filtered.length > 0 && !filtered.includes(current.drawable)) select(filtered[0]);
              grid.current?.focus();
            }
          }}
        />
        <GridModeToggle mode={mode} onChange={setMode} />
      </div>
      <Chips label={section.label} chips={chips} value={filter} onChange={setFilter} />
      {numbers && (
        <div className="ap-numbers il-plate">
          <PieceStepper
            label={section.label}
            values={filtered.length > 0 ? filtered : all}
            value={current.drawable}
            onChange={select}
            caption={nameOf(current.drawable)}
          />
          {textures.length > 0 && (
            <Stepper
              className="ap-numbers__colour"
              label={ui.grid.colour1}
              values={textures}
              value={current.texture}
              format={texture => String(texture + 1)}
              onChange={selectTexture}
            />
          )}
        </div>
      )}
      <ItemGrid
        ref={grid}
        className={numbers ? 'ap-grid--numbers' : undefined}
        columns={numbers ? NUMBER_COLUMNS : undefined}
        rowHeight={numbers ? NUMBER_ROW_HEIGHT : undefined}
        items={filtered}
        value={current.drawable}
        onSelect={select}
        label={section.label}
        describe={describe}
        renderTile={numbers ? renderChip : renderTile}
        onVisible={values => {
          const drawables = values.filter(value => value >= 0);
          if (drawables.length === 0) return;
          const from = Math.min(...drawables);
          const to = Math.max(...drawables);
          thumbnails.ensureRange(slot, from, to);
          thumbnails.ensureNames(slot, from, to);
        }}
        empty={empty}
      />
      {!numbers && textures.length > 0 && (
        <div className="ap-colourway">
          <div className="ap-colourway__head">
            <span className="il-label">
              {fmt(ui.grid.colour, textures.indexOf(current.texture) + 1, textures.length)}
            </span>
            <span className="ap-keys">
              <KeyCap>Z</KeyCap>
              <KeyCap>X</KeyCap>
            </span>
          </div>
          <Swatches
            row
            label={ui.grid.colours}
            items={textures.map(texture => {
              const url = thumbnails.hasTextureImage(slot, current.drawable, texture) ? thumbnails.url(slot, current.drawable, texture) : undefined;
              return {
                content: url ? <img src={url} alt="" onError={() => thumbnails.markFailed(url)} /> : <span className="ap-swatch__num">{texture + 1}</span>,
              };
            })}
            value={textures.indexOf(current.texture)}
            onChange={index => selectTexture(textures[index])}
            describe={index => fmt(ui.grid.colour, index + 1, textures.length)}
          />
        </div>
      )}
      <div className="ap-selection il-plate">
        <div className="ap-selection__text">
          <span className="ap-selection__title">
            {section.label} {current.drawable < 0 ? `· ${ui.grid.none}` : <span className="il-num">#{current.drawable}</span>}
          </span>
          {!numbers && nameOf(current.drawable) && <span className="ap-selection__name">{nameOf(current.drawable)}</span>}
          <span className="ap-selection__meta">
            {current.drawable === initial.drawable && current.texture === initial.texture ? (
              <Badge tone="accent">{ui.grid.wearing}</Badge>
            ) : line ? (
              <span className="ap-selection__price">{lineText(line, ui.cart)}</span>
            ) : (
              <Badge tone="info">{ui.grid.tryingOn}</Badge>
            )}
          </span>
        </div>
        {current.drawable >= 0 && (
          <Button
            size="sm"
            variant="ghost"
            icon={<IconStar size={14} filled={favouriteSet.has(current.drawable)} />}
            iconEnd={<KeyCap>F</KeyCap>}
            aria-pressed={favouriteSet.has(current.drawable)}
            aria-label={favouriteSet.has(current.drawable) ? ui.grid.unfavourite : ui.grid.favourite}
            title={favouriteSet.has(current.drawable) ? ui.grid.unfavourite : ui.grid.favourite}
            onClick={() => toggle(current.drawable)}
          >
            {ui.shell.keys.favourite}
          </Button>
        )}
        {takeOff !== undefined && current.drawable !== takeOff && (
          <Button size="sm" onClick={() => void actions.changeSlot(slot, { drawable: takeOff, texture: 0 })}>
            {items ? locales.clothingItems.takeOff : ui.grid.remove}
          </Button>
        )}
      </div>
    </PaneFrame>
  );
}
