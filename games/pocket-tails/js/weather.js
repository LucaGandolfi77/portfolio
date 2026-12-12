/* Pocket Tails: time of day and weather. Pure. Weather is a deterministic function of the date and hour, so it feels consistent
   all day and across the home window and the park, and needs no network. */
const lerp = (a, b, t) => a + (b - a) * t;
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const toHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
export function mix(a, b, t) { const A = hex(a), B = hex(b); return toHex([lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)]); }

/* Keyframes by hour: sky top, sky horizon, light colour, light intensity, ambient intensity */
const KEYS = [
  { h: 0, top: '#141a3a', hor: '#2a2f5c', sun: '#8fa4ff', si: 0.35, amb: 0.55 },
  { h: 5, top: '#2b2f66', hor: '#6b5a8e', sun: '#b79cff', si: 0.4, amb: 0.55 },
  { h: 7, top: '#8fc3ff', hor: '#ffd2b0', sun: '#ffd9b0', si: 0.85, amb: 0.7 },
  { h: 11, top: '#78bfff', hor: '#d8efff', sun: '#fff6e6', si: 1.05, amb: 0.8 },
  { h: 16, top: '#86c4ff', hor: '#ffe9c9', sun: '#fff0d6', si: 1.0, amb: 0.78 },
  { h: 19, top: '#ff9f80', hor: '#ffd08a', sun: '#ffb27a', si: 0.8, amb: 0.65 },
  { h: 21, top: '#2f3270', hor: '#6e5b94', sun: '#9aa8ff', si: 0.45, amb: 0.55 },
  { h: 24, top: '#141a3a', hor: '#2a2f5c', sun: '#8fa4ff', si: 0.35, amb: 0.55 },
];

export function dayPhase(hour) {
  const h = ((hour % 24) + 24) % 24;
  return h >= 22 || h < 6 ? 'night' : h < 9 ? 'morning' : h < 17 ? 'day' : 'evening';
}
export const isNight = (hour) => { const h = ((hour % 24) + 24) % 24; return h >= 21 || h < 6; };

export function sky(hour) {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = (h - a.h) / (b.h - a.h);
  return { top: mix(a.top, b.top, t), hor: mix(a.hor, b.hor, t), sun: mix(a.sun, b.sun, t), sunI: lerp(a.si, b.si, t), amb: lerp(a.amb, b.amb, t), night: isNight(h), phase: dayPhase(h) };
}

function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }

export const WEATHERS = ['clear', 'cloudy', 'rain', 'snow', 'fog'];
/** Weather for a moment in time. Changes every 6 hours, snow only in winter months, rain more likely in spring/autumn. */
export function weatherAt(date) {
  const d = new Date(date);
  const month = d.getMonth();
  const slot = Math.floor(d.getHours() / 6);
  const seed = d.getFullYear() * 1000 + Math.floor((Date.UTC(d.getFullYear(), month, d.getDate()) / 86400000) % 1000) * 4 + slot;
  const r = hash(seed * 7919);
  const winter = month === 11 || month <= 1;
  let kind = 'clear';
  if (r < 0.46) kind = 'clear';
  else if (r < 0.7) kind = 'cloudy';
  else if (r < 0.88) kind = winter ? 'snow' : 'rain';
  else if (r < 0.95) kind = 'fog';
  else kind = winter ? 'snow' : 'rain';
  return { kind, wind: 0.2 + hash(seed * 31) * 0.8, season: winter ? 'winter' : month >= 5 && month <= 7 ? 'summer' : month >= 8 && month <= 10 ? 'autumn' : 'spring' };
}

/** Mood effect of the weather on a pet: indoors-lovers (cats) dislike rain a little, everyone loves a sunny walk. */
export function walkMood(weather, species) {
  if (weather.kind === 'clear') return 1.2;
  if (weather.kind === 'snow') return species === 'dog' ? 1.3 : 0.9;
  if (weather.kind === 'rain') return species === 'cat' ? 0.7 : 0.9;
  return 1.0;
}
