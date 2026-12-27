import { useSyncExternalStore } from 'react';
import type { PedFaceFeatures } from '@illenium-appearance/contract';
import { cx } from '@illume';
import type { EditorActions, EditorData } from '../editor/useEditor';
import { useGridMode } from '../editor/gridMode';
import { fmt, useLocales } from '../locales/i18n';
import type { AppLocales } from '../locales/en';
import type { Section } from '../sections';
import { useRoom, type RoomContextValue } from './context';
import { Face, IconCross } from './parts';
import { lineOf, lineText } from './prices';
import { buildRack, NOTHING, type Rack } from './rack';

const equal = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Undoes a face row; undefined: it is as it was */
function putFaceBack(
  section: Section,
  { data, initial }: EditorData,
  actions: EditorActions,
): (() => void) | undefined {
  if (section.kind === 'parents')
    return equal(data.headBlend, initial.headBlend) ? undefined : () => actions.changeHeadBlend(initial.headBlend);
  if (section.kind !== 'region') return undefined;
  const changed = section.region.features
    .map(([key]) => key)
    .filter((key: keyof PedFaceFeatures) => data.faceFeatures[key] !== initial.faceFeatures[key]);
  return changed.length === 0
    ? undefined
    : () => changed.forEach(key => actions.changeFaceFeature(key, initial.faceFeatures[key]));
}

/** Whether a rack's piece, colour or strength differs from what the visit started with */
function rackChanged(section: Section, rack: Rack, { data, initial }: EditorData): boolean {
  if (section.kind === 'hair') return !equal(data.hair, initial.hair);
  if (section.kind === 'overlay')
    return !equal(data.headOverlays[section.overlay], initial.headOverlays[section.overlay]);
  if (rack.value !== rack.initial) return true;
  if (section.kind !== 'slot' || rack.value === NOTHING) return false;
  const texture = ({ components, props }: typeof data) =>
    section.slot.kind === 'component'
      ? components.find(entry => entry.component_id === section.slot.id)?.texture
      : props.find(entry => entry.prop_id === section.slot.id)?.texture;
  return texture(data) !== texture(initial);
}

interface BodyRowsProps {
  sections: readonly Section[];
  active: Section | undefined;
  onOpen: (section: Section) => void;
}

/** The character from head to foot: what each part wears, the part the camera is on, and what is new */
export function BodyRows({ sections, active, onOpen }: BodyRowsProps) {
  const locales = useLocales();
  const room = useRoom();
  const rowHeight = sections.length <= 9 ? 56 : sections.length <= 12 ? 50 : 44;
  useSyncExternalStore(room.thumbnails.subscribe, room.thumbnails.getVersion);
  const { mode } = useGridMode(room.thumbnails.enabled);
  const pictures = room.thumbnails.enabled && mode === 'grid';
  return (
    <>
      {sections.map(section => (
        <BodyRow
          key={section.id}
          section={section}
          room={room}
          locales={locales}
          pictures={pictures}
          height={rowHeight}
          on={section.id === active?.id}
          onOpen={() => onOpen(section)}
        />
      ))}
    </>
  );
}

interface BodyRowProps {
  section: Section;
  room: RoomContextValue;
  locales: AppLocales;
  pictures: boolean;
  height: number;
  on: boolean;
  onOpen: () => void;
}

function BodyRow({ section, room, locales, pictures, height, on, onOpen }: BodyRowProps) {
  const { ui } = locales;
  const { editor, actions, thumbnails, quote, staff, has } = room;
  const rack = buildRack(section, room, locales);
  const line = section.kind === 'slot' && !staff.on ? lineOf(quote.quote?.lines, section.slot) : undefined;
  const wardrobe =
    section.kind === 'slot' && has('clothingItems') && editor.settings.clothingItems?.mode === 'wardrobe';
  const changed = rack !== undefined && rackChanged(section, rack, editor);
  const faceBack = putFaceBack(section, editor, actions);
  // In the wardrobe a piece comes off; everywhere else what is new goes back
  const undo = wardrobe ? rack?.takeOff : changed ? rack?.putBack : faceBack;
  const applied = section.kind === 'zone' ? (editor.data.tattoos?.[section.zone]?.length ?? 0) : 0;
  const fresh = changed || faceBack !== undefined;
  const refused = line?.status === 'missing' || line?.status === 'blocked';

  return (
    <li className={cx('rm-row', on && 'is-on', fresh && 'is-new')} style={{ height }}>
      <button type="button" className="rm-row__go" onClick={onOpen} aria-current={on || undefined}>
        {rack && (
          <span className="rm-row__face">
            {rack.value !== NOTHING && (
              <Face
                store={thumbnails}
                image={rack.image}
                value={rack.value}
                texture={rack.shades.value}
                pictures={pictures}
              />
            )}
          </span>
        )}
        <span className="rm-oneline">{section.label}</span>
        {line ? (
          <b className={cx('il-num', refused && 'is-bad')}>{lineText(line, ui.cart)}</b>
        ) : (
          applied > 0 && <b className="il-num">{applied}</b>
        )}
      </button>
      {undo && (
        <button
          type="button"
          className="rm-row__off"
          onClick={undo}
          aria-label={wardrobe ? `${ui.grid.remove}: ${section.label}` : fmt(ui.cart.remove, section.label)}
        >
          <IconCross />
        </button>
      )}
    </li>
  );
}
