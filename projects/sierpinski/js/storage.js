/* Fractal Observatory — versioned persistence, favorites and custom presets */
import { DEFAULT_SETTINGS, FORMS, PALETTES, QUALITIES } from './config.js';

export const KEY = 'pf.fractal.save.v2';

function clampNum(value, min, max, fallback) {
  const n = Number(value);
  if (!isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function sanitizeSettings(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const d = DEFAULT_SETTINGS;
  const bool = (value, fallback) => typeof value === 'boolean' ? value : fallback;
  return {
    form: FORMS.some(f => f.id === input.form) ? input.form : d.form,
    palette: Object.prototype.hasOwnProperty.call(PALETTES, input.palette) ? input.palette : d.palette,
    glow: Math.round(clampNum(input.glow, 0, 40, d.glow)),
    spin: bool(input.spin, d.spin),
    blend: ['lighter', 'screen', 'source-over'].includes(input.blend) ? input.blend : d.blend,
    symmetry: Math.round(clampNum(input.symmetry, 1, 12, d.symmetry)),
    bg: ['stars', 'grid', 'plain'].includes(input.bg) ? input.bg : d.bg,
    reveal: bool(input.reveal, d.reveal),
    reduced: bool(input.reduced, d.reduced),
    quality: QUALITIES.includes(input.quality) ? input.quality : d.quality
  };
}

function sanitizeParams(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const form of FORMS) {
    const entry = raw[form.id];
    if (!entry || typeof entry !== 'object') continue;
    const clean = {};
    for (const param of form.params) {
      const value = Number(entry[param.k]);
      if (isFinite(value)) clean[param.k] = Math.min(param.max, Math.max(param.min, value));
    }
    (form.flags || []).forEach(flag => { if (typeof entry[flag] === 'boolean') clean[flag] = entry[flag]; });
    if (Object.keys(clean).length) out[form.id] = clean;
  }
  return out;
}

function defaults() {
  return { settings: { ...DEFAULT_SETTINGS }, params: {}, favorites: [], custom: [], lastForm: 'tri' };
}

function read() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || 'null') || {};
    const d = defaults();
    return {
      settings: sanitizeSettings({ ...d.settings, ...(p.settings || {}) }),
      params: sanitizeParams(p.params),
      favorites: Array.isArray(p.favorites) ? p.favorites.filter(x => typeof x === 'string').slice(0, 30) : [],
      custom: Array.isArray(p.custom) ? p.custom.filter(x => x && typeof x === 'object' && typeof x.id === 'string').slice(0, 20) : [],
      lastForm: FORMS.some(f => f.id === p.lastForm) ? p.lastForm : 'tri'
    };
  } catch (e) { return defaults(); }
}

export let profile = read();

export function save() { try { localStorage.setItem(KEY, JSON.stringify(profile)); return true; } catch (e) { return false; } }

export function setSettings(patch, persist = true) {
  profile.settings = sanitizeSettings({ ...profile.settings, ...patch });
  if (persist) save();
  return profile.settings;
}

export function setParams(form, params, persist = true) {
  profile.params[form] = { ...(profile.params[form] || {}), ...params };
  if (persist) save();
  return profile.params[form];
}

export function toggleFavorite(id) {
  const i = profile.favorites.indexOf(id);
  if (i >= 0) profile.favorites.splice(i, 1); else profile.favorites.unshift(id);
  profile.favorites = profile.favorites.slice(0, 30);
  save();
  return i < 0;
}

export function addCustom(preset) {
  profile.custom.unshift({ ...preset, t: Date.now() });
  profile.custom = profile.custom.slice(0, 20);
  save();
}

export function resetAll(persist = true) {
  profile = defaults();
  if (persist) save();
  return profile;
}
