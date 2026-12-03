/* Pure stick maths, shared by touch, keyboard and gamepad. */
import { clamp } from '../sim/math.js';

export const neutral = mode => ({ throttle: mode === 'assist' ? 0.5 : 0, yaw: 0, pitch: 0, roll: 0 });

export function deadzone(v, dz = 0.07) {
  return Math.abs(v) <= dz ? 0 : Math.sign(v) * (Math.abs(v) - dz) / (1 - dz);
}

/* A thumb dragged (dx, dy) pixels from where it landed. */
export function leftStick(dx, dy, radius, startThrottle, mode) {
  const yaw = deadzone(clamp(dx / radius, -1, 1), 0.1);
  const throttle = mode === 'assist'
    ? clamp(0.5 - dy / radius / 2, 0, 1)          // springs back: up climbs, down sinks
    : clamp(startThrottle - dy / radius / 2, 0, 1); // stays where it is left
  return { yaw, throttle };
}

export function rightStick(dx, dy, radius) {
  return { roll: deadzone(clamp(dx / radius, -1, 1), 0.05), pitch: deadzone(clamp(-dy / radius, -1, 1), 0.05) };
}

/* Standard-mapping gamepad (mode 2). */
export function padSticks(axes) {
  const [lx = 0, ly = 0, rx = 0, ry = 0] = axes;
  return { yaw: deadzone(lx), throttle: clamp((1 - ly) / 2, 0, 1), roll: deadzone(rx), pitch: deadzone(-ry) };
}
