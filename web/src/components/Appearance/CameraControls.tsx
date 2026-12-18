import { Fragment, type ReactNode } from 'react';
import styled, { css } from 'styled-components';
import { FaLightbulb, FaRegLightbulb, FaCrosshairs } from 'react-icons/fa';
import { CAMERA_POSES, type CameraPose, type Locales } from '@illenium-appearance/contract';

// Camera toolbar at the bottom of the screen: key light (feature cameraLight), poses (cameraPoses), view reset and the
// drag hint of the orbit camera (orbitCamera, cameraTurnPed)

interface CameraControlsProps {
  locales: Locales;
  /** undefined: the feature is off */
  light?: boolean;
  /** undefined: the feature is off */
  pose?: CameraPose;
  orbit: boolean;
  turnPed: boolean;
  onLightChange: (enabled: boolean) => void;
  onPoseChange: (pose: CameraPose) => void;
  onResetView: () => void;
}

const Bar = styled.div`
  position: fixed;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);

  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;

  pointer-events: none;

  > * {
    pointer-events: auto;
  }
`;

const Row = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;

  padding: 6px;
  border-radius: ${props => props.theme.borderRadius || '4px'};

  background: rgba(${props => props.theme.secondaryBackground || '0, 0, 0'}, 0.7);
  box-shadow: 0px 0px 5px rgb(0, 0, 0, 0.2);
`;

const Divider = styled.span`
  width: 1px;
  height: 22px;
  background: rgba(${props => props.theme.fontColor || '255, 255, 255'}, 0.2);
`;

const ControlButton = styled.button<{ $active?: boolean }>`
  height: 32px;
  min-width: 32px;

  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;

  padding: 0 10px;

  border: 0;
  border-radius: ${props => props.theme.borderRadius || '4px'};

  font-size: 12px;
  color: rgba(${props => props.theme.fontColor || '255, 255, 255'}, 0.9);
  background: transparent;
  cursor: pointer;

  transition: background 0.15s;

  &:hover {
    color: rgba(${props => props.theme.fontColorHover || '255, 255, 255'}, 1);
    background: rgba(${props => props.theme.primaryBackground || '0, 0, 0'}, 0.9);
  }

  ${({ $active }) =>
    $active &&
    css`
      color: rgba(${props => props.theme.fontColorSelected || '0, 0, 0'}, 0.85);
      background: rgba(${props => props.theme.primaryBackgroundSelected || '255, 255, 255'}, 1);

      &:hover {
        color: rgba(${props => props.theme.fontColorSelected || '0, 0, 0'}, 1);
        background: rgba(${props => props.theme.primaryBackgroundSelected || '255, 255, 255'}, 1);
      }
    `}
`;

const PoseLabel = styled.span`
  padding: 0 4px;
  font-size: 12px;
  color: rgba(${props => props.theme.fontColor || '255, 255, 255'}, 0.6);
`;

const Hint = styled.small`
  padding: 3px 8px;
  border-radius: ${props => props.theme.borderRadius || '4px'};

  font-size: 11px;
  color: rgba(${props => props.theme.fontColor || '255, 255, 255'}, 0.75);
  background: rgba(${props => props.theme.secondaryBackground || '0, 0, 0'}, 0.45);
`;

const CameraControls = ({
  locales,
  light,
  pose,
  orbit,
  turnPed,
  onLightChange,
  onPoseChange,
  onResetView,
}: CameraControlsProps) => {
  const strings = locales.camera;
  const groups: ReactNode[] = [];

  if (light !== undefined) {
    groups.push(
      <ControlButton key="light" type="button" $active={light} aria-pressed={light} onClick={() => onLightChange(!light)}>
        {light ? <FaLightbulb size={14} /> : <FaRegLightbulb size={14} />}
        {strings.light}
      </ControlButton>,
    );
  }

  if (pose !== undefined) {
    groups.push(
      <Fragment key="pose">
        <PoseLabel>{strings.pose}</PoseLabel>
        {CAMERA_POSES.map(option => (
          <ControlButton
            key={option}
            type="button"
            $active={pose === option}
            aria-pressed={pose === option}
            onClick={() => onPoseChange(option)}
          >
            {strings.poses[option]}
          </ControlButton>
        ))}
      </Fragment>,
    );
  }

  // Ends a free orbit / tilt and returns to the active preset
  if (orbit) {
    groups.push(
      <ControlButton key="reset" type="button" onClick={onResetView}>
        <FaCrosshairs size={14} />
        {strings.resetView}
      </ControlButton>,
    );
  }

  if (groups.length === 0) return null;

  return (
    <Bar>
      <Row>
        {groups.map((group, index) => (
          <Fragment key={index}>
            {index > 0 && <Divider />}
            {group}
          </Fragment>
        ))}
      </Row>
      {orbit && <Hint>{turnPed ? `${strings.hint} · ${strings.hintTurnPed}` : strings.hint}</Hint>}
    </Bar>
  );
};

export default CameraControls;
