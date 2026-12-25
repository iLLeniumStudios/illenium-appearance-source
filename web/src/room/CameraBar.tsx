import type { ComponentType } from 'react';
import type { CameraPose } from '@illenium-appearance/contract';
import { cx, KeyCap } from '@illume';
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

interface CameraBarProps {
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

function CameraButton({
  label,
  hotkey,
  icon: Icon,
  active,
  onClick,
}: {
  label: string;
  hotkey?: string;
  icon: ComponentType<IconProps>;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={cx('rm-camera__button', active && 'is-on')}
      aria-pressed={active}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <Icon size={20} />
      {hotkey && <small aria-hidden="true">{hotkey}</small>}
    </button>
  );
}

/** Camera column beside the list: what it looks at (W / S), side views, turn, pose, light, clothes off for a look */
export function CameraBar({
  focus,
  side,
  pose,
  light,
  clothesOff,
  onFocus,
  onSide,
  onPose,
  onLight,
  onTurn,
  onClothes,
}: CameraBarProps) {
  const { ui, camera, editor } = useLocales();
  return (
    <div className="rm-camera" role="toolbar" aria-orientation="vertical" aria-label={ui.dock.label}>
      <KeyCap>W</KeyCap>
      <CameraButton label={ui.dock.face} icon={IconHead} active={focus === 'face'} onClick={() => onFocus('face')} />
      <CameraButton
        label={ui.dock.upper}
        icon={IconUpper}
        active={focus === 'upper'}
        onClick={() => onFocus('upper')}
      />
      <CameraButton label={ui.dock.full} icon={IconPerson} active={focus === 'full'} onClick={() => onFocus('full')} />
      <CameraButton label={ui.dock.legs} icon={IconLegs} active={focus === 'legs'} onClick={() => onFocus('legs')} />
      <KeyCap>S</KeyCap>
      <hr />
      <CameraButton
        label={editor.rotateLeft}
        hotkey="["
        icon={IconRotateLeft}
        active={side === 'left'}
        onClick={() => onSide('left')}
      />
      <CameraButton label={editor.turnAround} hotkey="T" icon={IconTurn} onClick={onTurn} />
      <CameraButton
        label={editor.rotateRight}
        hotkey="]"
        icon={IconRotateRight}
        active={side === 'right'}
        onClick={() => onSide('right')}
      />
      {(pose !== undefined || light !== undefined) && <hr />}
      {pose !== undefined && (
        <CameraButton
          label={`${camera.pose}: ${camera.poses[pose]}`}
          hotkey="P"
          icon={IconPose}
          active={pose !== 'none'}
          onClick={onPose}
        />
      )}
      {light !== undefined && (
        <CameraButton label={camera.light} hotkey="L" icon={IconLight} active={light} onClick={onLight} />
      )}
      <hr />
      <CameraButton
        label={editor.clothesHead}
        icon={IconHat}
        active={clothesOff.head}
        onClick={() => onClothes('head')}
      />
      <CameraButton
        label={editor.clothesBody}
        icon={IconTop}
        active={clothesOff.body}
        onClick={() => onClothes('body')}
      />
      <CameraButton
        label={editor.clothesBottom}
        icon={IconLegs}
        active={clothesOff.bottom}
        onClick={() => onClothes('bottom')}
      />
    </div>
  );
}
