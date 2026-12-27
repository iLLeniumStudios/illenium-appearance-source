import { useCallback, useEffect, useRef } from 'react';
import type { OrbitCameraDelta } from '@illenium-appearance/contract';
import Nui from '../../Nui';

const YAW_PER_PIXEL = 0.4; // degrees
const PITCH_PER_PIXEL = 0.25; // degrees
const HEIGHT_PER_PIXEL = 0.004; // metres
const PED_YAW_PER_PIXEL = 0.5; // degrees
// Mouse movement is accumulated and sent at most this often; the game eases the camera between updates
const FLUSH_INTERVAL = 33;

type Delta = Required<OrbitCameraDelta>;

const emptyDelta = (): Delta => ({ yaw: 0, pitch: 0, height: 0, zoom: 0, pedYaw: 0 });

interface Drag {
  pointerId: number;
  button: number;
  x: number;
  y: number;
}

interface CameraOrbitOptions {
  /** Feature cameraTurnPed: the right button turns the ped instead of orbiting */
  turnPed: boolean;
}

/**
 * Camera orbit for the empty screen area around the ped: drag to orbit and tilt, Shift + drag to move the view up and
 * down, wheel to zoom. With `turnPed` a right-button drag turns the ped (and moves the view up and down). Only presses
 * that land directly on the element the handlers are attached to start a drag, so the panels and controls inside it
 * keep their own mouse behaviour.
 */
const useCameraOrbit = ({ turnPed }: CameraOrbitOptions) => {
  const pending = useRef<Delta>(emptyDelta());
  const flushTimer = useRef<number | undefined>(undefined);
  const drag = useRef<Drag | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(flushTimer.current), []);

  const queue = useCallback((change: Partial<Delta>) => {
    const delta = pending.current;
    for (const key of Object.keys(change) as (keyof Delta)[]) {
      delta[key] += change[key] ?? 0;
    }

    if (flushTimer.current !== undefined) return;

    flushTimer.current = window.setTimeout(() => {
      flushTimer.current = undefined;
      const flushed = pending.current;
      pending.current = emptyDelta();
      Nui.post('appearance_orbit_camera', flushed);
    }, FLUSH_INTERVAL);
  }, []);

  const onPointerDown = useCallback((event: React.PointerEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget || (event.button !== 0 && event.button !== 2) || drag.current) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.style.cursor = 'grabbing';
    drag.current = { pointerId: event.pointerId, button: event.button, x: event.clientX, y: event.clientY };
  }, []);

  const onPointerMove = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      const current = drag.current;
      if (!current || current.pointerId !== event.pointerId) return;

      const dx = event.clientX - current.x;
      const dy = event.clientY - current.y;
      current.x = event.clientX;
      current.y = event.clientY;

      // Grab-style: the ped follows the mouse
      if (turnPed && current.button === 2) {
        queue({ pedYaw: dx * PED_YAW_PER_PIXEL, height: dy * HEIGHT_PER_PIXEL });
      } else if (event.shiftKey) {
        queue({ yaw: -dx * YAW_PER_PIXEL, height: dy * HEIGHT_PER_PIXEL });
      } else {
        queue({ yaw: -dx * YAW_PER_PIXEL, pitch: dy * PITCH_PER_PIXEL });
      }
    },
    [queue, turnPed],
  );

  // Fires for pointer up, cancel and any other capture loss
  const onLostPointerCapture = useCallback((event: React.PointerEvent<HTMLElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;

    drag.current = undefined;
    event.currentTarget.style.cursor = '';
  }, []);

  const onWheel = useCallback(
    (event: React.WheelEvent<HTMLElement>) => {
      if (event.target !== event.currentTarget || event.deltaY === 0) return;

      queue({ zoom: Math.sign(event.deltaY) });
    },
    [queue],
  );

  const onContextMenu = useCallback((event: React.MouseEvent<HTMLElement>) => {
    if (event.target === event.currentTarget) event.preventDefault();
  }, []);

  return { onPointerDown, onPointerMove, onLostPointerCapture, onWheel, onContextMenu };
};

export default useCameraOrbit;
