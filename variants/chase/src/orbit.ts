import type { OrbitCameraDelta } from "@illenium-appearance/contract";
import { post } from "./nui";

// Drag on the empty screen area: orbit and tilt; Shift + drag: view height; right drag: turn the ped (cameraTurnPed)
const YAW_PER_PIXEL = 0.4; // degrees
const PITCH_PER_PIXEL = 0.25; // degrees
const HEIGHT_PER_PIXEL = 0.004; // metres
const PED_YAW_PER_PIXEL = 0.5; // degrees
// Movement is accumulated and sent at most this often (~30 Hz); the game eases the camera between updates
const FLUSH_INTERVAL = 33;

const pending: Required<OrbitCameraDelta> = { yaw: 0, pitch: 0, pedYaw: 0, height: 0, zoom: 0 };
let timer: number | undefined;

function queue(delta: Partial<OrbitCameraDelta>) {
  for (const key of Object.keys(delta) as (keyof OrbitCameraDelta)[]) pending[key] += delta[key] ?? 0;
  if (timer !== undefined) return;

  timer = window.setTimeout(() => {
    timer = undefined;
    const flushed = { ...pending };
    pending.yaw = pending.pitch = pending.pedYaw = pending.height = pending.zoom = 0;
    post("appearance_orbit_camera", flushed).catch(console.error);
  }, FLUSH_INTERVAL);
}

/** Orbit camera (feature orbitCamera) on the element behind the menu */
export function bindOrbit(space: HTMLElement, blocked: () => boolean, turnPed: () => boolean) {
  let drag: { id: number; x: number; y: number; ped: boolean } | undefined;

  space.onpointerdown = (event) => {
    if ((event.button !== 0 && event.button !== 2) || drag || blocked()) return;
    event.preventDefault();
    space.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, ped: event.button === 2 && turnPed() };
  };
  space.onpointermove = (event) => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x,
      dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (drag.ped) queue({ pedYaw: dx * PED_YAW_PER_PIXEL });
    else if (event.shiftKey) queue({ height: dy * HEIGHT_PER_PIXEL });
    else queue({ yaw: -dx * YAW_PER_PIXEL, pitch: dy * PITCH_PER_PIXEL });
  };
  space.onlostpointercapture = (event) => {
    if (drag?.id === event.pointerId) drag = undefined;
  };
  space.onwheel = (event) => {
    event.preventDefault();
    if (event.deltaY !== 0 && !blocked()) queue({ zoom: Math.sign(event.deltaY) });
  };
  space.oncontextmenu = (event) => event.preventDefault();
}
