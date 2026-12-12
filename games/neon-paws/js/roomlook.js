/* How the nook looks: six colour themes for the walls and floor, and the view from its window, which follows the real hour, the
   weather setting and the season. Pure: palettes, the part of the day, whether it rains. The drawing is in nookart.js. */
export const THEMES = {
  peach: { wallA: '#ffd9c4', wallB: '#ffc2b3', floorA: '#d99a78', floorB: '#b9785d', rail: '#8a5a3c' },
  mint: { wallA: '#d6f3e6', wallB: '#b9e6d6', floorA: '#d9b48a', floorB: '#b98e63', rail: '#7a6a4c' },
  lavender: { wallA: '#e6dcff', wallB: '#d2c4f5', floorA: '#c9a58f', floorB: '#a9806c', rail: '#6f5a86' },
  sky: { wallA: '#d3ebff', wallB: '#b5d9f5', floorA: '#e0c39a', floorB: '#c4a074', rail: '#5f7d99' },
  butter: { wallA: '#fff0b8', wallB: '#ffe08a', floorA: '#cf9b6c', floorB: '#ac7a52', rail: '#8a6a3c' },
  dusk: { wallA: '#e8b6c8', wallB: '#c98fb0', floorA: '#8a6a7a', floorB: '#6a4c5e', rail: '#4e3446' },
};
export const THEME_IDS = Object.keys(THEMES), DEFAULT_THEME = 'peach';
export const cleanTheme = (id) => (THEME_IDS.includes(id) ? id : DEFAULT_THEME);
export const themeOf = (id) => THEMES[cleanTheme(id)];
export const PHASES = ['dawn', 'day', 'dusk', 'night'];
/** The part of the day: `tod` is the setting ('auto' follows the clock). */
export function phaseOf(date = new Date(), tod = 'auto') {
  if (PHASES.includes(tod)) return tod;
  const h = date.getHours() + date.getMinutes() / 60; return h >= 5 && h < 7.5 ? 'dawn' : h >= 7.5 && h < 17.5 ? 'day' : h >= 17.5 && h < 20 ? 'dusk' : 'night';
}
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
/** Rain at the window: 'rain' always, 'clear' never, 'auto' on a few hours of a few days (the same for everyone at that hour). */
export function rainAt(date = new Date(), wx = 'auto') {
  if (wx === 'rain') return true; if (wx === 'clear') return false;
  return hash(`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}-${Math.floor(date.getHours() / 3)}`) % 100 < 16;
}
export const SKIES = {
  dawn: { top: '#ffc9a8', bottom: '#fff0c8', sun: [0.25, 0.8, '#fff2b0'], night: 0 },
  day: { top: '#8fd0ff', bottom: '#dff3ff', sun: [0.7, 0.3, '#fff6c0'], night: 0 },
  dusk: { top: '#ff9a8a', bottom: '#ffd7a0', sun: [0.8, 0.85, '#ffe08a'], night: 0.1 },
  night: { top: '#1d2760', bottom: '#4a5090', sun: [0.7, 0.3, '#f4f0d8'], night: 0.22 },
};
/** What the window shows: { phase, rain, snow, night (how much the room darkens), top, bottom, sun: [x, y, colour] }. Snow when it rains in winter. */
export function windowView(date = new Date(), { tod = 'auto', wx = 'auto', season = null } = {}) {
  const phase = phaseOf(date, tod), rain = rainAt(date, wx), s = SKIES[phase];
  return { phase, rain: rain && season !== 'winter', snow: rain && season === 'winter', ...s };
}
