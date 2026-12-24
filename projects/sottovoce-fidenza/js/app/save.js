/** What the ride remembers, on this device only. */
const KEY = 'sottovoce-fidenza:v1', DEF = { lang: null, season: 'autumn', hour: 'golden', weather: 'clear', control: 'one', left: false, assist: true, calm: null, bob: true, fov: 72, vol: 0.8, town: 1, mute: false, gfx: 'auto', at: null, ink: [], hints: 0 };
export const store = { ...DEF, ink: [] };
export function load() { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in DEF) if (o[k] !== undefined && (DEF[k] === null || typeof o[k] === typeof DEF[k])) store[k] = o[k]; store.ink = Array.isArray(store.ink) ? store.ink.map((v) => v === null ? NaN : v) : [];   // JSON has no NaN: gaps come back as null
  if (!(store.at && isFinite(store.at.x + store.at.z + store.at.h))) store.at = null; } catch { /* a broken save is ignored */ } if (store.lang !== 'it' && store.lang !== 'en') store.lang = (navigator.language || 'it').toLowerCase().startsWith('it') ? 'it' : 'en'; if (store.calm === null) store.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; return store; }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* private mode or full */ } }
