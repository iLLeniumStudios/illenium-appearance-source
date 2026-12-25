import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { clothingSlotRule, type ClothingItemsSettings } from '@illenium-appearance/contract';
import { cx } from '@illume';
import { slotKey, slotSettings, slotValue, type SlotRef } from '../editor/appearance';
import type { EditorData } from '../editor/useEditor';
import { fmt, useLocales } from '../locales/i18n';
import type { Section } from '../sections';
import { useRoom, useRoomKeys } from './context';
import { useInterfaceScale, useStageHeight, useStageWidth, useStandAt } from './hooks';
import { EDGE, FREE_LEFT, panelHeight, panelWidth } from './layout';
import { Act, Face, Hanger, Note } from './parts';
import { takeOffDrawable } from './rack';

type SlotSection = Section & { kind: 'slot' };

const component = (id: number): SlotRef => ({ kind: 'component', id });
const prop = (id: number): SlotRef => ({ kind: 'prop', id });

/** Where a kind of garment is kept, top to bottom */
const ROWS: readonly { id: string; slots: readonly SlotRef[]; hangs: boolean; height: number }[] = [
  {
    id: 'shelf',
    slots: [prop(0), prop(1), prop(2), component(1), component(7), prop(6), prop(7)],
    hangs: false,
    height: 148,
  },
  { id: 'tops', slots: [component(11), component(8), component(9), component(10)], hangs: true, height: 286 },
  { id: 'legs', slots: [component(4)], hangs: true, height: 262 },
  { id: 'floor', slots: [component(6), component(5)], hangs: false, height: 134 },
];

/** All rows and the top board */
const CLOSET_HEIGHT = 18 + ROWS.reduce((sum, row) => sum + row.height, 0);
const PICKBAR_HEIGHT = 84;

/** Below this a piece shows that it is nearly worn out */
const WORN_OUT = 30;

export interface KeptPiece {
  key: string;
  slot: SlotRef;
  drawable: number;
  texture: number;
  /** Item label; free pieces have none */
  label?: string;
  condition?: number;
}

/** Whether the wardrobe keeps this slot's pieces; a slot that is free as a whole (the arms) is chosen on the rack */
export const isKept = (items: ClothingItemsSettings, slot: SlotRef): boolean =>
  !clothingSlotRule(items, slot.kind, slot.id)?.all;

/** What hangs in the wardrobe: owned pieces the ped does not wear right now, and the free ones of each slot */
export function keptPieces(
  items: ClothingItemsSettings,
  { settings, data }: Pick<EditorData, 'settings' | 'data'>,
  slot: SlotRef,
): KeptPiece[] {
  const blocked = new Set(slotSettings(settings, slot)?.blacklist.drawables);
  const now = slotValue(data, slot);
  const pieces: KeptPiece[] = [];
  const add = (drawable: number, texture: number, more?: Pick<KeptPiece, 'label' | 'condition'>) => {
    if (!blocked.has(drawable))
      pieces.push({ key: `${slotKey(slot)}:${drawable}:${texture}`, slot, drawable, texture, ...more });
  };
  for (const owned of items.owned) {
    if (owned.kind !== slot.kind || owned.id !== slot.id) continue;
    const onPed = owned.drawable === now.drawable && owned.texture === now.texture;
    if (owned.count + (owned.worn ? 1 : 0) - (onPed ? 1 : 0) > 0) add(owned.drawable, owned.texture, owned);
  }
  const takeOff = takeOffDrawable(items, slot);
  for (const drawable of clothingSlotRule(items, slot.kind, slot.id)?.drawables ?? []) {
    if (drawable !== takeOff && drawable !== now.drawable) add(drawable, 0);
  }
  return pieces;
}

interface ClosetProps {
  section: SlotSection;
  sections: readonly Section[];
  items: ClothingItemsSettings;
  /** Turns the list and the camera to the part a piece belongs to */
  onOpen: (section: Section) => void;
}

/** The wardrobe with clothes as items: it holds what the character owns and does not wear */
export function Closet({ section, sections, items, onOpen }: ClosetProps) {
  const { ui } = useLocales();
  const { editor, actions, thumbnails } = useRoom();
  useSyncExternalStore(thumbnails.subscribe, thumbnails.getVersion);
  const width = useStageWidth();
  const wide = panelWidth(width, useInterfaceScale());
  const high = panelHeight(useStageHeight());
  // A larger interface: the wardrobe slides up and down above the bar with the chosen piece
  const room = high - PICKBAR_HEIGHT - 16;
  const cut = room < CLOSET_HEIGHT;
  const box = useRef<HTMLElement>(null);
  useStandAt((FREE_LEFT + width - EDGE - wide) / 2);
  const [focus, setFocus] = useState<string>();

  const slots = new Map(
    sections.flatMap(entry => (entry.kind === 'slot' ? [[slotKey(entry.slot), entry] as const] : [])),
  );
  const rows = ROWS.map(row => ({
    ...row,
    list: row.slots
      .filter(slot => slots.has(slotKey(slot)) && isKept(items, slot))
      .flatMap(slot => keptPieces(items, editor, slot)),
  }));
  const filled = rows.filter(row => row.list.length > 0);
  const picked = rows.flatMap(row => row.list).find(piece => piece.key === focus);

  // Pictures and names of what hangs here
  const wanted = rows.flatMap(row => row.list.map(piece => piece.key)).join();
  useEffect(() => {
    for (const row of ROWS) {
      for (const slot of row.slots) {
        for (const piece of keptPieces(items, editor, slot)) {
          thumbnails.ensureRange(slot, piece.drawable, piece.drawable);
          if (!piece.label) thumbnails.ensureNames(slot, piece.drawable, piece.drawable);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `wanted` stands for the pieces
  }, [wanted, thumbnails]);

  const titleOf = (piece: KeptPiece) =>
    piece.label ?? thumbnails.name(piece.slot, piece.drawable) ?? fmt(ui.grid.item, piece.drawable);

  const wear = (piece: KeptPiece) => {
    const target = slots.get(slotKey(piece.slot));
    if (target && target.id !== section.id) onOpen(target);
    // The next piece of the row takes the focus, so walking on goes on from here
    const row = rows.find(entry => entry.list.includes(piece))?.list ?? [];
    const at = row.indexOf(piece);
    setFocus((row[at + 1] ?? row[at - 1])?.key);
    void actions.changeSlot(piece.slot, { drawable: piece.drawable, texture: piece.texture });
  };
  const takeOff = () => {
    const drawable = takeOffDrawable(items, section.slot);
    if (drawable !== undefined) void actions.changeSlot(section.slot, { drawable, texture: 0 });
  };
  const goTo = (piece: KeptPiece) => {
    setFocus(piece.key);
    if (cut)
      box.current?.children[rows.findIndex(row => row.list.includes(piece))]?.scrollIntoView({ block: 'nearest' });
  };
  const walk = (dx: number, dy: number) => {
    if (filled.length === 0) return;
    const y = filled.findIndex(row => row.list.some(piece => piece.key === focus));
    if (y < 0) {
      // Start where the body list is
      const start = filled.find(row => row.slots.some(slot => slotKey(slot) === slotKey(section.slot))) ?? filled[0];
      goTo(start.list[0]);
      return;
    }
    const x = filled[y].list.findIndex(piece => piece.key === focus);
    const { list } = filled[Math.max(0, Math.min(filled.length - 1, y + dy))];
    goTo(list[Math.max(0, Math.min(list.length - 1, x + dx))]);
  };

  useRoomKeys(event => {
    const step = event.shiftKey ? 5 : 1;
    if (event.key === 'ArrowRight') walk(step, 0);
    else if (event.key === 'ArrowLeft') walk(-step, 0);
    else if (event.key === 'ArrowDown') walk(0, 1);
    else if (event.key === 'ArrowUp') walk(0, -1);
    else if (event.key === ' ' && picked) wear(picked);
    else if (event.key === 'Backspace' && !event.shiftKey) takeOff();
    else return false;
    return true;
  });

  return (
    <>
      <section
        className={cx('rm-closet', cut && 'rm-scroll')}
        style={cut ? { width: wide, maxHeight: room, overflow: 'hidden auto' } : { width: wide }}
        aria-label={ui.menus.wardrobe}
        ref={box}
      >
        {rows.map(row => (
          <Row
            key={row.id}
            row={row}
            width={wide - 44}
            focus={focus}
            title={titleOf}
            onFocus={setFocus}
            onWear={wear}
          />
        ))}
        {filled.length === 0 && <Note>{ui.room.emptyWardrobe}</Note>}
      </section>
      {picked && (
        <div className="rm-pickbar" style={{ width: wide, top: EDGE + high - PICKBAR_HEIGHT }}>
          <b className="rm-twolines">{titleOf(picked)}</b>
          {picked.condition !== undefined && <Meter value={picked.condition} />}
          <Act hotkey="Space" onClick={() => wear(picked)}>
            {ui.outfits.wear}
          </Act>
        </div>
      )}
    </>
  );
}

const Meter = ({ value, className }: { value: number; className?: string }) => (
  <span
    className={cx('rm-meter', value < WORN_OUT && 'is-low', className)}
    role="img"
    aria-label={`${Math.round(value)}%`}
  >
    <i style={{ transform: `scaleX(${Math.max(8, value) / 100})` }} />
  </span>
);

interface RowProps {
  row: { hangs: boolean; height: number; list: readonly KeptPiece[] };
  width: number;
  focus: string | undefined;
  title: (piece: KeptPiece) => string;
  onFocus: (key: string) => void;
  onWear: (piece: KeptPiece) => void;
}

/** One rail or shelf: few pieces hang loosely, many hang close and slide sideways */
function Row({ row: { hangs, height, list }, width, focus, title, onFocus, onWear }: RowProps) {
  const { thumbnails } = useRoom();
  const box = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(0);
  const item = hangs ? 168 : 116;
  const step = Math.max(hangs ? 96 : 108, Math.min(item + 14, (width - item) / Math.max(1, list.length - 1)));
  const at = list.findIndex(piece => piece.key === focus);
  useEffect(() => {
    const element = box.current;
    if (!element || at < 0) return;
    const x = at * step;
    if (x < element.scrollLeft) element.scrollLeft = Math.max(0, x - step);
    else if (x + item > element.scrollLeft + width) element.scrollLeft = x + item - width + step;
  }, [at, step, item, width]);
  const first = Math.max(0, Math.floor((left - item) / step));
  const end = Math.min(list.length, Math.ceil((left + width) / step) + 1);
  const more = list.length > 0 && (list.length - 1) * step + item > width + left + 4;
  return (
    <div className="rm-closetrow" style={{ height }}>
      {hangs && <i className="rm-closetrow__rod" />}
      <div
        className="rm-closetrow__slide"
        ref={box}
        onScroll={event => setLeft(event.currentTarget.scrollLeft)}
        onWheel={event => {
          if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) event.currentTarget.scrollLeft += event.deltaY;
        }}
      >
        <div style={{ position: 'relative', height: '100%', width: list.length ? (list.length - 1) * step + item : 0 }}>
          {list.slice(first, end).map((piece, offset) => {
            const on = piece.key === focus;
            return (
              <button
                key={piece.key}
                type="button"
                tabIndex={-1}
                className={cx('rm-kept', hangs && 'rm-kept--hung', on && 'is-on')}
                style={{ left: (first + offset) * step, width: item, zIndex: on ? 60 : 1 }}
                onPointerEnter={() => onFocus(piece.key)}
                onClick={() => onWear(piece)}
                aria-label={title(piece)}
              >
                {hangs && <Hanger />}
                <Face
                  store={thumbnails}
                  image={piece.slot}
                  value={piece.drawable}
                  texture={piece.texture}
                  pictures={thumbnails.enabled}
                />
                {piece.condition !== undefined && piece.condition < WORN_OUT && (
                  <Meter value={piece.condition} className="rm-kept__worn" />
                )}
              </button>
            );
          })}
        </div>
      </div>
      {left > 4 && <i className="rm-closetrow__more is-left" />}
      {more && <i className="rm-closetrow__more" />}
    </div>
  );
}
