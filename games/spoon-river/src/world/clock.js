/* The living clock of Oak Hill: a slow 24-hour cycle that blends between the four
 * hand-tuned atmospheres. Pure functions only (no Three.js, no DOM), so tests can run in Node.
 */

/** Real seconds per game hour in the "living hours" mode (a full day takes about 18 minutes). */
export const SECONDS_PER_HOUR = 45;
export const DEFAULT_HOUR = 18.4;

/** Clock hour shown when one of the fixed presets is chosen. */
export const PRESET_HOURS = { dusk: 18.8, night: 23, dawn: 6.2, day: 13 };

/** Which atmosphere holds at which hour; between two marks the hill glides from one to the next. */
const MARKS = [
  { h: 0, key: 'night' },
  { h: 4.6, key: 'night' },
  { h: 6.2, key: 'dawn' },
  { h: 7.2, key: 'dawn' },
  { h: 9.5, key: 'day' },
  { h: 15.6, key: 'day' },
  { h: 18.2, key: 'dusk' },
  { h: 19.4, key: 'dusk' },
  { h: 21.4, key: 'night' },
  { h: 24, key: 'night' },
];

export const wrapHour = h => ((h % 24) + 24) % 24;

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** @returns {{from:string,to:string,t:number,key:string}} the blend at this hour (key = the nearest preset) */
export function atmosphereAt(hour) {
  const h = wrapHour(hour);
  for (let i = 0; i < MARKS.length - 1; i++) {
    const a = MARKS[i], b = MARKS[i + 1];
    if (h >= a.h && h < b.h) {
      const t = a.key === b.key ? 0 : smooth(a.h, b.h, h);
      return { from: a.key, to: b.key, t, key: t < 0.5 ? a.key : b.key };
    }
  }
  return { from: 'night', to: 'night', t: 0, key: 'night' };
}

/** Share of the town's windows that are lit: supper, bedtime, dark by midnight, a few early risers. */
export function windowsAt(hour) {
  const h = wrapHour(hour);
  const evening = smooth(16.8, 19, h) * (1 - smooth(20.8, 24, h) * 0.97);
  const late = h < 4 ? 0.03 : 0;
  const morning = smooth(4.4, 5.8, h) * (1 - smooth(7, 8.6, h)) * 0.4;
  return Math.max(evening, late, morning);
}

/**
 * Sun and moon as one travelling disc. Each rises in the east, stands over the river valley (north,
 * where the hill looks) and sets in the west; `fade` hides the change of guard near the horizon.
 */
export function discAt(hour) {
  const h = wrapHour(hour);
  const sun = h >= 5.4 && h < 18;
  const span = sun ? 12.6 : 11.4;
  const p = sun ? (h - 5.4) / span : wrapHour(h - 18) / span;
  const ang = Math.PI * p;
  const top = sun ? 0.82 : 0.5;
  const x = Math.cos(ang) * 0.9;
  const y = 0.04 + Math.sin(ang) * top;
  const z = -(0.42 + Math.sin(ang) * 0.4);
  const len = Math.hypot(x, y, z);
  return { body: sun ? 'sun' : 'moon', dir: [x / len, y / len, z / len], fade: smooth(0, 0.05, p) * (1 - smooth(0.95, 1, p)) };
}

export function formatHour(hour) {
  const total = Math.floor(wrapHour(hour) * 6) * 10; // ten-minute steps
  const hh = Math.floor(total / 60) % 24;
  return `${String(hh).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** Number of church bell strokes when the clock passes a full hour between two instants, else 0. */
export function bellStrokes(prevHour, nextHour) {
  const a = wrapHour(prevHour), b = wrapHour(nextHour);
  if (Math.floor(a) === Math.floor(b)) return 0;
  if (wrapHour(b - a) > 1.5) return 0; // a jump, not the passage of time
  return Math.floor(b) % 12 || 12;
}
