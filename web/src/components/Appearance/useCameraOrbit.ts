import { useCallback, useEffect, useRef } from 'react';
import Nui from '../../Nui';

const YAW_PER_PIXEL = 0.4; // degrees
const HEIGHT_PER_PIXEL = 0.004; // metres
// Mouse movement is accumulated and sent at most this often; the game eases the camera between updates
const FLUSH_INTERVAL = 33;

interface OrbitDelta {
  yaw: number;
  height: number;
  zoom: number;
}

interface Drag {
  pointerId: number;
  x: number;
  y: number;
}

/**
 * Camera orbit for the empty screen area around the ped: drag with the left or right mouse button to orbit / move the
 * view up and down, wheel to zoom. Only presses that land directly on the element the handlers are attached to start a
 * drag, so the panels and controls inside it keep their own mouse behaviour.
 */
const useCameraOrbit = () => {
  const pending = useRef<OrbitDelta>({ yaw: 0, height: 0, zoom: 0 });
  const flushTimer = useRef<number | undefined>(undefined);
  const drag = useRef<Drag | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(flushTimer.current), []);

  const queue = useCallback((yaw: number, height: number, zoom: number) => {
    const delta = pending.current;
    delta.yaw += yaw;
    delta.height += height;
    delta.zoom += zoom;

    if (flushTimer.current !== undefined) return;

    flushTimer.current = window.setTimeout(() => {
      flushTimer.current = undefined;
      const flushed = pending.current;
      pending.current = { yaw: 0, height: 0, zoom: 0 };
      Nui.post('appearance_orbit_camera', flushed);
    }, FLUSH_INTERVAL);
  }, []);

  const onPointerDown = useCallback((event: React.PointerEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget || (event.button !== 0 && event.button !== 2) || drag.current) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.style.cursor = 'grabbing';
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  }, []);

  const onPointerMove = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      const current = drag.current;
      if (!current || current.pointerId !== event.pointerId) return;

      // Grab-style: the ped follows the mouse horizontally and vertically
      queue(-(event.clientX - current.x) * YAW_PER_PIXEL, (event.clientY - current.y) * HEIGHT_PER_PIXEL, 0);
      current.x = event.clientX;
      current.y = event.clientY;
    },
    [queue],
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

      queue(0, 0, Math.sign(event.deltaY));
    },
    [queue],
  );

  const onContextMenu = useCallback((event: React.MouseEvent<HTMLElement>) => {
    if (event.target === event.currentTarget) event.preventDefault();
  }, []);

  return { onPointerDown, onPointerMove, onLostPointerCapture, onWheel, onContextMenu };
};

export default useCameraOrbit;
