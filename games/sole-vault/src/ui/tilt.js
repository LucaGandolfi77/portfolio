/* Card tilt from the gyroscope when allowed, from the pointer otherwise.
 * iOS 13+ needs DeviceOrientationEvent.requestPermission() / DeviceMotionEvent.requestPermission()
 * from a tap; a refusal just leaves the pointer in charge. Shake events feed the smell test. */
import { Spring } from './spring.js';
import { ShakeDetector } from '../logic/eggs.js';

export const tilt = {
  x: new Spring(0, { stiffness: 90, damping: 14 }),
  y: new Spring(0, { stiffness: 90, damping: 14 }),
  source: 'pointer',
  gyro: false,
  base: null,
  onShake: null,
  value: { x: 0, y: 0 },
};

const shake = new ShakeDetector();

export function pointerTilt(nx, ny) {
  if (tilt.gyro) return;
  tilt.x.to(Math.max(-1, Math.min(1, nx)));
  tilt.y.to(Math.max(-1, Math.min(1, ny)));
}

export function stepTilt(dt) {
  tilt.value.x = tilt.x.step(dt);
  tilt.value.y = tilt.y.step(dt);
  return tilt.value;
}

function onOrient(e) {
  if (e.beta == null || e.gamma == null) return;
  if (!tilt.base) tilt.base = { beta: e.beta, gamma: e.gamma };
  const portrait = (screen.orientation?.angle ?? 0) % 180 === 0;
  const gx = (portrait ? e.gamma - tilt.base.gamma : e.beta - tilt.base.beta) / 25;
  const gy = (portrait ? e.beta - tilt.base.beta : -(e.gamma - tilt.base.gamma)) / 25;
  tilt.x.to(Math.max(-1, Math.min(1, gx)));
  tilt.y.to(Math.max(-1, Math.min(1, -gy)));
  // let the neutral position drift slowly towards how the phone is held
  tilt.base.beta += (e.beta - tilt.base.beta) * 0.004;
  tilt.base.gamma += (e.gamma - tilt.base.gamma) * 0.004;
}

function onMotion(e) {
  const a = e.accelerationIncludingGravity;
  if (!a || a.x == null) return;
  if (shake.push(a.x, a.y, a.z, performance.now())) tilt.onShake?.();
}

let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  addEventListener('deviceorientation', onOrient);
  addEventListener('devicemotion', onMotion);
}

/** Ask for motion sensors. Must run inside a user gesture on iOS. Resolves to true when granted. */
export async function enableMotion() {
  try {
    const O = window.DeviceOrientationEvent;
    const M = window.DeviceMotionEvent;
    if (O && typeof O.requestPermission === 'function') {
      const [o, m] = await Promise.all([O.requestPermission(), M && typeof M.requestPermission === 'function' ? M.requestPermission() : 'granted']);
      if (o !== 'granted') return false;
      if (m !== 'granted') { /* tilt works, shake does not */ }
    } else if (!O) {
      return false;
    }
    listen();
    tilt.gyro = true;
    tilt.base = null;
    tilt.source = 'gyro';
    return true;
  } catch {
    return false;
  }
}

export function disableMotion() {
  tilt.gyro = false;
  tilt.source = 'pointer';
  tilt.x.to(0);
  tilt.y.to(0);
}

/** Desktop and Android without a permission API: motion events just work, start listening for shakes. */
export function passiveMotion() {
  const O = window.DeviceOrientationEvent;
  if (O && typeof O.requestPermission !== 'function' && matchMedia('(pointer: coarse)').matches) {
    addEventListener('devicemotion', onMotion);
  }
}
