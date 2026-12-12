/* Time of day and weather. Pure: the clock, the rain showers, the thunder and the rainbow are plain data, so they can be tested;
   main.js feeds the result to the lights (world.js), the rain streaks, the sound and the rainbow banner.
   A day lasts CYCLE seconds. "day" is the neutral look every level was drawn with; dawn, dusk and night tint it. */
import { rng } from './score.js';

export const CYCLE = 420;                                   // seconds for a whole day: about seven minutes
export const TODS = ['auto', 'dawn', 'day', 'dusk', 'night'];
export const WEATHERS = ['auto', 'clear', 'rain'];
/** Indoor places: undercroft is underground (no weather at all), the cafe hears the rain on its windows. */
export const INDOOR = { undercroft: 'none', cafe: 'muffled', bakery: 'muffled', library: 'muffled' };
/** Where the day starts in each chapter (0 dawn, .2 to .55 day, .72 dusk, .86 night). */
export const START = { rooftop: 0.1, alley: 0.3, market: 0.4, undercroft: 0.3, tower: 0.7, garden: 0.74, cafe: 0.9, bakery: 0.27, library: 0.38, canal: 0.3 };

/* tint = colour multiplier for fog, sky and light colours; hemi/sun = brightness multipliers; sunTint = colour of the sun (the moon at night);
   lamp = how much brighter the level's own lights get; star = how strongly the little night twinkles show (used by the music and the particles) */
const KEYS = [
  { p: 0.00, name: 'dawn', tint: [1.04, 0.9, 0.96], sunTint: [1, 0.8, 0.72], hemi: 0.96, sun: 0.85, lamp: 1.2, night: 0.15 },
  { p: 0.2, name: 'day', tint: [1, 1, 1], sunTint: [1, 1, 1], hemi: 1, sun: 1, lamp: 1, night: 0 },
  { p: 0.55, name: 'day', tint: [1, 1, 1], sunTint: [1, 1, 1], hemi: 1, sun: 1, lamp: 1, night: 0 },
  { p: 0.72, name: 'dusk', tint: [1.02, 0.84, 0.86], sunTint: [1, 0.74, 0.55], hemi: 0.95, sun: 0.8, lamp: 1.35, night: 0.3 },
  { p: 0.86, name: 'night', tint: [0.4, 0.48, 0.92], sunTint: [0.6, 0.72, 1], hemi: 0.92, sun: 0.5, lamp: 1.9, night: 1 },
  { p: 0.96, name: 'night', tint: [0.44, 0.52, 0.9], sunTint: [0.64, 0.75, 1], hemi: 0.92, sun: 0.52, lamp: 1.85, night: 0.9 },
  { p: 1.0, name: 'dawn', tint: [1.04, 0.9, 0.96], sunTint: [1, 0.8, 0.72], hemi: 0.96, sun: 0.85, lamp: 1.2, night: 0.15 },
];
const lerp = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const FIXED = { dawn: 0.0, day: 0.35, dusk: 0.72, night: 0.9 };

/** The look at day-fraction p (0..1, wraps): smooth blend between the two neighbouring keyframes. */
export function gradeAt(p) {
  p = ((p % 1) + 1) % 1; let i = 0; while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
  const a = KEYS[i], b = KEYS[i + 1], k = Math.min(1, Math.max(0, (p - a.p) / (b.p - a.p))), s = k * k * (3 - 2 * k);
  return { p, name: s < 0.5 ? a.name : b.name, tint: mix3(a.tint, b.tint, s), sunTint: mix3(a.sunTint, b.sunTint, s), hemi: lerp(a.hemi, b.hemi, s), sun: lerp(a.sun, b.sun, s), lamp: lerp(a.lamp, b.lamp, s), night: lerp(a.night, b.night, s) };
}
/** Name of the time of day at p (dawn, day, dusk, night). */
export const todName = (p) => gradeAt(p).name;
/** The grade with rain applied: greyer, a little darker, the lamps shine more. */
export function withRain(g, rain = 0) {
  if (rain <= 0) return g;
  const grey = 0.32 * rain, avg = (g.tint[0] + g.tint[1] + g.tint[2]) / 3;
  return { ...g, tint: g.tint.map((v) => lerp(v, avg, grey) * (1 - 0.1 * rain)), hemi: g.hemi * (1 - 0.1 * rain), sun: g.sun * (1 - 0.5 * rain), lamp: g.lamp * (1 + 0.15 * rain) };
}

/** The sky and the weather over time. mode: {tod:'auto'|..., wx:'auto'|'clear'|'rain'}. step() returns the frame:
    {p, grade, rain (0..1), rainbow (0..1), thunder (bool this frame)}. Deterministic for a seed. */
export function createWeather({ seed = 7, start = 0.3 } = {}) {
  const r = rng(seed), W = { clock: start * CYCLE, rain: 0, target: 0, next: 70 + r() * 80, rainbow: 0, bow: 0, thunderT: 30 + r() * 30, wet: 0 };
  W.reset = (chapter) => { W.clock = (START[chapter] ?? 0.3) * CYCLE; W.rain = W.target = W.bow = W.rainbow = 0; W.next = 60 + r() * 80; };
  W.step = (dt, mode = {}, indoor = null) => {
    const tod = mode.tod || 'auto', wx = mode.wx || 'auto';
    W.clock += dt; const p = tod === 'auto' ? (W.clock / CYCLE) % 1 : FIXED[tod] ?? 0.35;
    // showers: clear spells and rain spells, only in the automatic weather
    if (wx === 'auto') { W.next -= dt; if (W.next <= 0) { if (W.target > 0) { W.target = 0; W.next = 100 + r() * 120; W.bow = (todName(p) === 'night' ? 0 : 55); } else { W.target = 0.45 + r() * 0.55; W.next = 55 + r() * 65; W.bow = 0; } } }
    else { const want = wx === 'rain' ? 0.8 : 0; if (W.target !== want) { if (W.target > 0 && want === 0) W.bow = todName(p) === 'night' ? 0 : 40; W.target = want; } }
    W.rain += (W.target - W.rain) * Math.min(1, dt * (W.target > W.rain ? 0.45 : 0.3)); if (W.rain < 0.004 && W.target === 0) W.rain = 0;
    // the rainbow: a while after the rain stops, only in the light
    if (W.bow > 0 && W.rain < 0.08) { W.bow -= dt; W.rainbow += (1 - W.rainbow) * Math.min(1, dt * 0.5); } else W.rainbow += (0 - W.rainbow) * Math.min(1, dt * 0.6);
    if (W.rainbow < 0.005) W.rainbow = 0;
    // distant thunder: heavy rain in the evening or at night
    let thunder = false; const g0 = gradeAt(p);
    if (W.rain > 0.7 && g0.night > 0.25) { W.thunderT -= dt; if (W.thunderT <= 0) { thunder = true; W.thunderT = 25 + r() * 40; } } else W.thunderT = Math.max(W.thunderT, 12);
    const out = indoor === 'none', vis = out ? 0 : indoor === 'muffled' ? 0 : W.rain;
    return { p, grade: indoor ? (indoor === 'none' ? { ...g0, tint: [1, 1, 1], sunTint: [1, 1, 1], hemi: 1, sun: 1, lamp: 1, night: 0 } : withRain(g0, 0)) : withRain(g0, W.rain), rain: vis, heard: out ? 0 : W.rain, rainbow: indoor ? 0 : W.rainbow, thunder: thunder && !out };
  };
  return W;
}
