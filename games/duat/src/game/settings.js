/* What the player likes. Kept apart from the journey, so a new journey does not forget it. */
const KEY = 'duat.settings.v2';
export const DEFAULTS = { lang: null, music: 0.7, sfx: 0.8, sens: 1, invert: false, left: false, size: 1, pos: 0, opacity: 0.75, quality: 'auto', shake: 1, flash: false, motion: true, assist: true, relock: true, keepKa: false, tips: true, text: 1, contrast: false, view: 'third', fps: false, haptic: true };
export function loadSettings(store) { try { const s = JSON.parse(store.getItem(KEY) || '{}'), o = { ...DEFAULTS }; for (const k of Object.keys(DEFAULTS)) if (k === 'lang' ? ['en', 'it'].includes(s[k]) : typeof s[k] === typeof DEFAULTS[k]) o[k] = s[k]; return o; } catch { return { ...DEFAULTS }; } }
export function saveSettings(store, s) { try { store.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }
