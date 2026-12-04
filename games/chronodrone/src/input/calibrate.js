/* Radio calibration: learn which axis is which by watching what moves. Pure. */
import { clamp } from '../sim/math.js';

export const STEPS = ['rest', 'throttle', 'yaw', 'pitch', 'roll'];
const MOVED = 0.4;

export function createCalibration() {
  let step = 0, rest = null;
  const map = {};
  return {
    get step() { return STEPS[step] ?? null; },
    /* call with the axes while the sticks are held where the step asks; false = nothing moved */
    take(axes) {
      if (STEPS[step] === 'rest') { rest = [...axes]; step++; return true; }
      const used = new Set(Object.values(map).map(m => m.axis));
      let axis = -1, most = MOVED;
      axes.forEach((v, i) => {
        const d = Math.abs(v - (rest[i] ?? 0));
        if (!used.has(i) && d > most) { most = d; axis = i; }
      });
      if (axis < 0) return false;
      map[STEPS[step]] = { axis, rest: rest[axis] ?? 0, full: axes[axis] };
      step++;
      return true;
    },
    result: () => step === STEPS.length ? map : null
  };
}

export const validMap = map => Boolean(map) && STEPS.slice(1).every(name => {
  const m = map[name];
  return m && Number.isInteger(m.axis) && Number.isFinite(m.rest) && Number.isFinite(m.full) && m.rest !== m.full;
});

/* the sticks a calibrated radio is asking for */
export function mapSticks(axes, map, deadzone) {
  const along = name => ((axes[map[name].axis] ?? map[name].rest) - map[name].rest) / (map[name].full - map[name].rest);
  const centred = name => deadzone(clamp(along(name), -1, 1));
  return { throttle: clamp(along('throttle'), 0, 1), yaw: centred('yaw'), pitch: centred('pitch'), roll: centred('roll') };
}
