import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { cx, IconSearch, KeyCap } from '@illume';
import type { SlotRef } from '../editor/appearance';
import { useFavourites } from '../editor/favourites';
import { filterPieces, isFiltered, NO_FILTER, type PieceFilter } from '../editor/filter';
import { useGridMode } from '../editor/gridMode';
import { MAIN_COLOURS } from '../editor/colours';
import { IconGrid, IconNumbers, IconStar } from '../icons';
import { fmt, useLocales } from '../locales/i18n';
import { useRoom, useRoomKeys } from './context';
import { Dye, hasDye } from './Dye';
import {
  useInterfaceScale,
  usePacedPick,
  useStable,
  useStageHeight,
  useStageWidth,
  useStandAt,
  useTyped,
} from './hooks';
import { EDGE, FREE_LEFT, panelHeight, panelWidth } from './layout';
import { Face, LimitedMark, Note, OwnedMark, Quiet } from './parts';
import { PieceDialog } from './PieceDialog';
import { priceText } from './prices';
import { NOTHING, type Rack } from './rack';
import { StaffBar, useStaffDesk } from './StaffBar';
import { Tape } from './Tape';
import { hasStock } from './useStaff';
import { Wall } from './Wall';

/** Pieces around the chosen one whose names and prices are asked for ahead */
const AHEAD = 20;
const TILE = 172;
/** Below this the sliders of a dye stand under its palettes */
const NARROW = 800;
/** Below this the palettes stand under each other too */
const VERY_NARROW = 560;
/** The staff bar under the wall, with its gap */
const STAFF_HEIGHT = 136;
/** Below this the arms stand under the stock */
const STAFF_WIDE = 860;
const STAFF_STACKED = { stock: 178, arms: 130 };

/** One part of the body: a wall of pictures or the numbers on a tape, whichever the server and the player have */
export function RackView({ rack }: { rack: Rack }) {
  const { ui } = useLocales();
  const { editor, thumbnails, quote, has, staff } = useRoom();
  useSyncExternalStore(thumbnails.subscribe, thumbnails.getVersion);
  const width = useStageWidth();
  const stageHeight = useStageHeight();
  const { mode, setMode } = useGridMode(thumbnails.enabled);
  const pictures = thumbnails.enabled && mode === 'grid';
  const panel = panelWidth(width, useInterfaceScale());
  const columns = Math.max(4, Math.floor(panel / TILE));
  useStandAt(pictures ? (FREE_LEFT + width - EDGE - panel) / 2 : width / 2);

  const wardrobe = has('clothingItems') && editor.settings.clothingItems?.mode === 'wardrobe';
  const [filter, setFilter] = useState<PieceFilter>(() => ({
    ...NO_FILTER,
    owned: wardrobe && rack.owned !== undefined,
  }));
  const search = useRef<HTMLInputElement>(null);
  const { favourites, toggle } = useFavourites(rack.scope);
  const pins = new Set(favourites);
  const { shown: value, choose, flush } = usePacedPick(rack.value, rack.pick);
  const { image } = rack;

  const values = useStable(rack.values);
  const nameOf = (piece: number) =>
    piece < 0 ? undefined : (rack.name?.(piece) ?? (image && thumbnails.name(image, piece)));
  const [onlyHidden, setOnlyHidden] = useState(false);
  /** The piece staff write on */
  const [writing, setWriting] = useState<number>();
  const slot = image && image.kind !== 'overlay' && hasStock({ kind: image.kind, id: image.id }) ? image : undefined;
  const hiddenHere =
    staff.on && staff.stock && slot ? staff.hidden({ kind: slot.kind as SlotRef['kind'], id: slot.id }) : undefined;
  const limited =
    staff.on && staff.stock && slot ? staff.limited({ kind: slot.kind as SlotRef['kind'], id: slot.id }) : undefined;
  const list = useStable(
    filterPieces(onlyHidden && hiddenHere ? values.filter(piece => hiddenHere.has(piece)) : values, filter, {
      favourites: pins,
      owned: rack.owned,
      groups: rack.groups,
      name: nameOf,
      colours: piece => image && thumbnails.colours(image, piece),
    }),
  );
  const index = list.indexOf(value);
  const desk = useStaffDesk(slot && { kind: slot.kind as SlotRef['kind'], id: slot.id }, value, list);
  const first = rack.nothing ? NOTHING : 0;
  const last = list.length - 1;

  // Names, prices and pictures around the chosen piece; the wall asks for the rows it shows
  const load = (from: number, to: number) => {
    if (!image) return;
    thumbnails.ensureRange(image, Math.max(0, from), to);
    thumbnails.ensureNames(image, Math.max(0, from), to);
  };
  const lastValue = values[values.length - 1] ?? -1;
  const everything = filter.colour !== undefined;
  const everyName = thumbnails.named && /[^\d#\s-]/.test(filter.query);
  useEffect(() => {
    load(Math.max(0, value - AHEAD), Math.min(lastValue, value + AHEAD));
    // A search by name or colour needs every page of the part, once
    if (image && everything) thumbnails.ensureRange(image, 0, lastValue);
    if (image && everyName) thumbnails.ensureNames(image, 0, lastValue);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `image` is a new object per render, its fields are not
  }, [value, lastValue, everything, everyName, thumbnails, image?.kind, image?.id]);

  const goTo = (position: number) => {
    if (position < 0) choose(NOTHING);
    else if (position <= last) choose(list[position]);
  };
  const step = (by: number) => {
    if (last < 0) return;
    // The chosen piece is not in the list: start at its beginning
    if (index < 0 && value !== NOTHING) goTo(0);
    else goTo(Math.max(first, Math.min(last, index + by)));
  };

  const typed = useTyped(
    number => values.includes(number),
    number => {
      setFilter(NO_FILTER);
      choose(number);
    },
  );

  const { shades } = rack;
  const paint = (by: number) => {
    const [dye] = rack.dyes;
    if (shades.values.length > 1) shades.pick(cycle(shades.values, shades.value, by));
    else if (dye) dye.pick((dye.value + by + dye.colours.length) % dye.colours.length);
  };
  const pin = () => value !== NOTHING && toggle(value);

  useRoomKeys(event => {
    if (typed.key(event.key)) return true;
    if (event.key === 'Enter') {
      flush();
      if (desk.arms && !event.repeat) desk.saveArms();
      return staff.on;
    }
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const row = pictures ? columns : 10;
    const handlers: Record<string, () => void> = {
      ArrowRight: () => step(event.shiftKey ? 10 : 1),
      ArrowLeft: () => step(event.shiftKey ? -10 : -1),
      ArrowDown: () => step(pictures ? row : -row),
      ArrowUp: () => step(pictures ? -row : row),
      Home: () => goTo(0),
      End: () => goTo(last),
      z: () => paint(-1),
      x: () => paint(1),
      f: pin,
      v: () => setFilter({ ...filter, favourites: !filter.favourites }),
      '/': () => search.current?.focus(),
    };
    if (!event.shiftKey) handlers.Backspace = rack.putBack;
    if (desk.hidden) {
      handlers.n = () => setOnlyHidden(!onlyHidden);
      if (!event.repeat) handlers[' '] = desk.toggle;
      if (value !== NOTHING && !event.repeat) handlers.c = () => setWriting(value);
    }
    if (desk.arms) {
      handlers[','] = () => desk.stepArms(-1);
      handlers['.'] = () => desk.stepArms(1);
    }
    const handler = handlers[key];
    if (!handler) return false;
    handler();
    return true;
  });

  const describe = (piece: number) => {
    if (piece < 0) return ui.grid.none;
    const name = nameOf(piece);
    const words = [
      fmt(ui.grid.item, piece),
      name,
      hiddenHere?.has(piece) && ui.staff.notSold,
      limited?.has(piece) && ui.staff.limited,
    ];
    return words.filter(Boolean).join(', ');
  };
  const prices = {
    image,
    store: thumbnails,
    // Staff see what a piece costs, whether or not they may buy it themselves
    lines: staff.on ? undefined : quote.quote?.lines,
    initial: rack.initial,
    owned: rack.owned,
    strings: ui.cart,
  };
  const dye = hasDye(rack);
  // Hair and makeup take their colour from a palette, not from the piece
  const tinted = rack.dyes.length === 0;
  const name = value === NOTHING ? ui.grid.none : nameOf(value);
  const star = value !== NOTHING && (
    <button
      type="button"
      className="rm-star"
      aria-pressed={pins.has(value)}
      aria-label={pins.has(value) ? ui.grid.unfavourite : ui.grid.favourite}
      onClick={pin}
    >
      <IconStar size={24} filled={pins.has(value)} />
      <KeyCap>F</KeyCap>
    </button>
  );
  const favouritesButton = (
    <Quiet
      hotkey="V"
      pressed={filter.favourites}
      label={ui.grid.favourites}
      onClick={() => setFilter({ ...filter, favourites: !filter.favourites })}
    >
      <IconStar size={20} filled />
    </Quiet>
  );
  const ownedButton = rack.owned && (
    <Quiet pressed={filter.owned} onClick={() => setFilter({ ...filter, owned: !filter.owned })}>
      {ui.grid.owned}
    </Quiet>
  );
  const groups = rack.groups.length > 0 && (
    <div className="rm-groups rm-scroll" role="group">
      {rack.groups.map(group => (
        <Quiet
          key={group.id}
          pressed={filter.group === group.id}
          onClick={() => setFilter({ ...filter, group: filter.group === group.id ? undefined : group.id })}
        >
          {group.label}
        </Quiet>
      ))}
    </div>
  );
  const dots = tinted && image && thumbnails.enabled && thumbnails.hasColours(image) && (
    <div className="rm-dots" role="group" aria-label={ui.grid.colours}>
      {MAIN_COLOURS.map((colour, position) => (
        <button
          key={colour}
          type="button"
          className={cx('rm-dot', filter.colour === colour && 'is-on')}
          style={{ background: colour }}
          aria-pressed={filter.colour === colour}
          aria-label={fmt(ui.grid.colour, position + 1, MAIN_COLOURS.length)}
          onClick={() => setFilter({ ...filter, colour: filter.colour === colour ? undefined : colour })}
        />
      ))}
    </div>
  );
  const lookup = (
    <Lookup
      field={search}
      query={filter.query}
      typed={pictures ? typed.typed : ''}
      wrong={typed.wrong}
      label={thumbnails.named || rack.name ? ui.grid.searchNames : ui.grid.search}
      onQuery={query => setFilter({ ...filter, query })}
      onEnter={() => {
        if (last >= 0 && index < 0) goTo(0);
      }}
    />
  );
  const swap = thumbnails.enabled && (
    <Quiet
      label={pictures ? ui.grid.showNumbers : ui.grid.showImages}
      onClick={() => setMode(pictures ? 'numbers' : 'grid')}
    >
      {pictures ? <IconNumbers size={20} /> : <IconGrid size={20} />}
    </Quiet>
  );
  const nothingLeft = last < 0 && (
    <Note
      action={isFiltered(filter) ? <Quiet onClick={() => setFilter(NO_FILTER)}>{ui.room.showAll}</Quiet> : undefined}
    >
      {!isFiltered(filter)
        ? ui.room.emptySlot
        : filter.query.trim() !== ''
          ? fmt(ui.grid.noResults, `"${filter.query.trim()}"`)
          : filter.favourites
            ? ui.grid.emptyFavourites
            : ui.room.emptyWardrobe}
    </Note>
  );

  const bar = staff.on && (
    <StaffBar
      desk={desk}
      value={value}
      total={values.length}
      onlyHidden={onlyHidden}
      onOnlyHidden={() => setOnlyHidden(!onlyHidden)}
      onEdit={() => setWriting(value)}
      className={!pictures ? 'is-side' : panel < STAFF_WIDE ? 'is-below is-narrow' : 'is-below'}
    />
  );

  const pieceDialog = writing !== undefined && slot && (
    <PieceDialog
      slot={{ kind: slot.kind as SlotRef['kind'], id: slot.id }}
      drawable={writing}
      name={nameOf(writing) ?? fmt(ui.grid.item, writing)}
      onClose={() => setWriting(undefined)}
    />
  );

  if (!pictures) {
    const room = width - 2 * (FREE_LEFT + 70);
    return (
      <>
        {bar}
        {pieceDialog}
        <div className={cx('rm-tag', typed.wrong && 'is-wrong', hiddenHere?.has(value) && 'is-hidden')}>
          <span className="rm-tag__n il-num">
            {typed.typed !== '' ? <em className="is-typing">{typed.typed}</em> : value === NOTHING ? '–' : value}
          </span>
          <span className="rm-tag__what">
            {name && <span className="rm-oneline">{name}</span>}
            <b>
              {(hiddenHere?.has(value) ? ui.staff.notSold : priceText(value, prices)) ??
                (value === rack.initial ? ui.grid.wearing : rack.owned?.has(value) ? ui.grid.owned : undefined)}
            </b>
          </span>
          {limited?.has(value) && <LimitedMark label={ui.staff.limited} />}
          {star}
        </div>
        <div className="rm-numbers__tools" style={{ width: width / 2 - 186 - 90 }}>
          {ownedButton}
          {groups}
          {dots}
          {lookup}
          {swap}
        </div>
        {dye && <Dye rack={rack} className="is-side" />}
        <Tape
          list={list}
          index={index}
          first={first}
          onIndex={goTo}
          pins={pins}
          owned={rack.owned}
          hidden={hiddenHere}
          initial={rack.initial}
          width={width}
          height={stageHeight}
          label={rack.label}
          describe={describe}
        >
          <div className="rm-tape__pins">{favouritesButton}</div>
          <Buttons values={shades.values} value={shades.value} width={room} onPick={shades.pick} />
          {nothingLeft && <div className="rm-tape__none">{nothingLeft}</div>}
          {last >= 0 && (
            <span className="rm-tape__type">
              <KeyCap>0-9</KeyCap>
            </span>
          )}
        </Tape>
      </>
    );
  }

  const staffHeight =
    !bar || !(desk.hidden || desk.arms)
      ? 0
      : panel >= STAFF_WIDE
        ? STAFF_HEIGHT
        : (desk.hidden ? STAFF_STACKED.stock : 0) + (desk.arms ? STAFF_STACKED.arms : 0);
  const dyeHeight = !dye ? 0 : rack.dyes.length === 0 ? 96 : panel < VERY_NARROW ? 372 : panel < NARROW ? 234 : 164;
  const height = panelHeight(stageHeight) - 68 - (groups ? 56 : 0) - 146 - dyeHeight - staffHeight;
  return (
    <section className="rm-shopwall" style={{ width: panel }} aria-label={rack.label}>
      {pieceDialog}
      <div className="rm-shopwall__top">
        {favouritesButton}
        {ownedButton}
        {dots}
        {lookup}
        {swap}
      </div>
      {groups}
      {nothingLeft ? (
        <div style={{ height }}>{nothingLeft}</div>
      ) : (
        <Wall
          list={list}
          width={panel}
          height={height}
          columns={columns}
          ratio={1.12}
          focus={index}
          label={rack.label}
          onRange={load}
          tile={(piece, position, style) => {
            const on = position === index;
            const colours = tinted && image ? thumbnails.colours(image, piece) : undefined;
            const main = colours ? Object.values(colours) : [];
            return (
              <button
                key={piece}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={on}
                aria-label={describe(piece)}
                className={cx(
                  'rm-goods',
                  on && 'is-on',
                  piece === rack.initial && 'is-worn',
                  hiddenHere?.has(piece) && 'is-hidden',
                )}
                style={style}
                onClick={() => goTo(on && rack.nothing ? NOTHING : position)}
              >
                <Face store={thumbnails} image={image} value={piece} texture={on ? shades.value : 0} pictures />
                <span className="rm-goods__price">{rack.name ? nameOf(piece) : priceText(piece, prices)}</span>
                {rack.owned?.has(piece) && <OwnedMark label={ui.grid.owned} />}
                {limited?.has(piece) && <LimitedMark label={ui.staff.limited} />}
                {main.length > 0 && (
                  <span className="rm-goods__dots">
                    {main.slice(0, 4).map((hex, dot) => (
                      <i key={dot} style={{ background: hex }} />
                    ))}
                    {main.length > 4 && <small>+{main.length - 4}</small>}
                  </span>
                )}
                {pins.has(piece) && (
                  <span className="rm-goods__star">
                    <IconStar size={18} filled />
                  </span>
                )}
              </button>
            );
          }}
        />
      )}
      <div className="rm-piece">
        <div className="rm-piece__name">
          <b className="rm-twolines">{name ?? fmt(ui.grid.item, value)}</b>
          <span>
            {name && value !== NOTHING && <span className="il-num">{value}</span>}
            {star}
          </span>
        </div>
        {shades.values.length > 1 && (
          <>
            <Shades rack={rack} value={value} />
            <span className="rm-piece__zx">
              <KeyCap>Z</KeyCap>
              <KeyCap>X</KeyCap>
            </span>
          </>
        )}
      </div>
      {dye && <Dye rack={rack} className="is-below" />}
      {bar}
    </section>
  );
}

const cycle = (values: readonly number[], value: number, by: number): number =>
  values[(values.indexOf(value) + by + values.length) % values.length];

/** Keeps the chosen entry of a sideways list in view */
function useInView(value: number): RefObject<HTMLButtonElement | null> {
  const chosen = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    chosen.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [value]);
  return chosen;
}

/** The colours of one piece as pictures */
function Shades({ rack, value }: { rack: Rack; value: number }) {
  const { ui } = useLocales();
  const { thumbnails } = useRoom();
  const { shades, image } = rack;
  const chosen = useInView(shades.value);
  return (
    <div className="rm-shades" role="radiogroup" aria-label={ui.grid.colours}>
      {shades.values.map((texture, position) => (
        <button
          key={texture}
          ref={texture === shades.value ? chosen : undefined}
          type="button"
          role="radio"
          aria-checked={texture === shades.value}
          aria-label={fmt(ui.grid.colour, position + 1, shades.values.length)}
          className={cx('rm-shade', texture === shades.value && 'is-on')}
          onClick={() => shades.pick(texture)}
        >
          {image && (texture === 0 || thumbnails.hasTextureImage(image, value, texture)) ? (
            <Face store={thumbnails} image={image} value={value} texture={texture} pictures />
          ) : (
            <span className="rm-ticket">{texture + 1}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/** The colours of one piece by number: buttons as on a sewing card */
function Buttons({
  values,
  value,
  width,
  onPick,
}: {
  values: readonly number[];
  value: number;
  width: number;
  onPick: (value: number) => void;
}) {
  const { ui } = useLocales();
  const chosen = useInView(value);
  if (values.length < 2) return null;
  return (
    <div className="rm-sewn" role="radiogroup" aria-label={ui.grid.colours} style={{ maxWidth: width }}>
      <KeyCap>Z</KeyCap>
      <div className="rm-sewn__row">
        {values.map((texture, position) => (
          <button
            key={texture}
            ref={texture === value ? chosen : undefined}
            type="button"
            role="radio"
            aria-checked={texture === value}
            aria-label={fmt(ui.grid.colour, position + 1, values.length)}
            className={cx('rm-sewn__button il-num', texture === value && 'is-on')}
            onClick={() => onPick(texture)}
          >
            {texture + 1}
          </button>
        ))}
      </div>
      <KeyCap>X</KeyCap>
    </div>
  );
}

interface LookupProps {
  field: RefObject<HTMLInputElement | null>;
  query: string;
  typed: string;
  wrong: boolean;
  /** What can be searched here */
  label: string;
  onQuery: (query: string) => void;
  onEnter: () => void;
}

/** Search by name or number; a number typed anywhere shows here on the picture wall */
export function Lookup({ field, query, typed, wrong, label, onQuery, onEnter }: LookupProps) {
  const { ui } = useLocales();
  return (
    <label className={cx('rm-lookup', wrong && 'is-wrong')}>
      <IconSearch size={18} />
      {typed !== '' ? (
        <b className="il-num is-typing">{typed}</b>
      ) : (
        <input
          ref={field}
          value={query}
          placeholder={ui.shell.keys.search}
          aria-label={label}
          title={label}
          spellCheck={false}
          onChange={event => onQuery(event.target.value)}
          onKeyDown={event => {
            if (event.key !== 'Enter' && event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            if (event.key === 'Escape') onQuery('');
            else onEnter();
            event.currentTarget.blur();
          }}
        />
      )}
      <KeyCap>/</KeyCap>
    </label>
  );
}
