import type { ComponentType, ReactNode } from 'react';
import type { CameraPose } from '@illenium-appearance/contract';
import { cx } from '@illume';
import { useLocales } from '../locales/i18n';
import type { ClothesOff } from '../editor/useEditor';
import {
  IconHat,
  IconHead,
  IconLegs,
  IconLight,
  IconPerson,
  IconPose,
  IconRotateLeft,
  IconRotateRight,
  IconTop,
  IconTurn,
  IconUpper,
  type IconProps,
} from '../icons';

export type CameraFocus = 'face' | 'upper' | 'full' | 'legs';

interface DockProps {
  /** Active body-part focus; undefined during a side view */
  focus: CameraFocus | undefined;
  side: 'left' | 'right' | undefined;
  /** undefined: poses are off */
  pose: CameraPose | undefined;
  /** undefined: the light toggle is off */
  light: boolean | undefined;
  clothesOff: ClothesOff;
  onFocus: (focus: CameraFocus) => void;
  onSide: (side: 'left' | 'right') => void;
  onPose: () => void;
  onLight: () => void;
  onTurn: () => void;
  onClothes: (key: keyof ClothesOff) => void;
}

function DockButton({
  label,
  hotkey,
  icon: Icon,
  active,
  wide,
  compact,
  value,
  onClick,
}: {
  label: string;
  hotkey?: string;
  icon: ComponentType<IconProps>;
  active?: boolean;
  /** Icon, label and the current value side by side (pose, light) */
  wide?: boolean;
  /** Icon only; the label is the tooltip and accessible name */
  compact?: boolean;
  value?: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={cx('ap-dock__button', wide && 'ap-dock__button--wide', compact && 'ap-dock__button--compact', active && 'il-cut is-active')}
      aria-pressed={active}
      aria-keyshortcuts={hotkey}
      aria-label={compact ? label : undefined}
      title={compact ? (hotkey ? `${label} · ${hotkey}` : label) : undefined}
      onClick={onClick}
    >
      <Icon size={18} />
      {compact ? null : wide ? (
        <span className="ap-dock__text">
          <small>
            {label}
            {hotkey && ` · ${hotkey}`}
          </small>
          {value}
        </span>
      ) : (
        <span>{label}</span>
      )}
      {!wide && hotkey && <b className="ap-dock__key">{hotkey}</b>}
    </button>
  );
}

/** Camera dock under the ped: body-part focus (1-4), pose (P), light (L), side views ([ ]), turn (T), clothes */
export function Dock({ focus, side, pose, light, clothesOff, onFocus, onSide, onPose, onLight, onTurn, onClothes }: DockProps) {
  const locales = useLocales();
  const { ui, camera, editor } = locales;
  const focusButtons: { id: CameraFocus; label: string; icon: ComponentType<IconProps>; key: string }[] = [
    { id: 'face', label: ui.dock.face, icon: IconHead, key: '1' },
    { id: 'upper', label: ui.dock.upper, icon: IconUpper, key: '2' },
    { id: 'full', label: ui.dock.full, icon: IconPerson, key: '3' },
    { id: 'legs', label: ui.dock.legs, icon: IconLegs, key: '4' },
  ];
  return (
    <div className="ap-dock" role="toolbar" aria-label={ui.dock.label}>
      {focusButtons.map(button => (
        <DockButton key={button.id} label={button.label} hotkey={button.key} icon={button.icon} active={focus === button.id} onClick={() => onFocus(button.id)} />
      ))}
      {(pose !== undefined || light !== undefined) && <span className="ap-dock__sep" aria-hidden="true" />}
      {pose !== undefined && <DockButton wide label={camera.pose} hotkey="P" icon={IconPose} value={camera.poses[pose]} onClick={onPose} />}
      {light !== undefined && (
        <DockButton wide label={camera.light} hotkey="L" icon={IconLight} active={light} value={light ? ui.dock.on : ui.dock.off} onClick={onLight} />
      )}
      <span className="ap-dock__sep" aria-hidden="true" />
      <DockButton compact label={editor.rotateLeft} hotkey="[" icon={IconRotateLeft} active={side === 'left'} onClick={() => onSide('left')} />
      <DockButton compact label={editor.turnAround} hotkey="T" icon={IconTurn} onClick={onTurn} />
      <DockButton compact label={editor.rotateRight} hotkey="]" icon={IconRotateRight} active={side === 'right'} onClick={() => onSide('right')} />
      <span className="ap-dock__sep" aria-hidden="true" />
      <span className="ap-dock__label il-label">{editor.clothes}</span>
      <DockButton compact label={editor.clothesHead} icon={IconHat} active={clothesOff.head} onClick={() => onClothes('head')} />
      <DockButton compact label={editor.clothesBody} icon={IconTop} active={clothesOff.body} onClick={() => onClothes('body')} />
      <DockButton compact label={editor.clothesBottom} icon={IconLegs} active={clothesOff.bottom} onClick={() => onClothes('bottom')} />
    </div>
  );
}
