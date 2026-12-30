/* Soundscape Studio 3D — versioned local state (pf.soundscape.state) */
import { MAX_SAVED_MIXES, DEFAULT_TIMER_MINUTES } from './config.js';
import {
  appliesToSettings, mixFromSettings, mixLayersFromPreset, normalizeMix, normalizeSavedMix,
  normalizeSettings, normalizeTimerMinutes, sanitizeMixName, snapshotMix
} from './model.js';

export const STATE_KEY = 'pf.soundscape.state';
export const DEFAULT_PRESET_LAYERS = ['forest', 'stream'];

let mixCounter = 0;

function isObj(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function initialSettings() {
  return normalizeSettings({
    master: 0.8, bass: 0, treble: 0, pan: 0,
    timerMinutes: DEFAULT_TIMER_MINUTES,
    layers: mixLayersFromPreset('glass-garden')
  });
}

export function defaults() {
  return {
    version: 1,
    settings: initialSettings(),
    mixes: []
  };
}

export function normalizeState(raw) {
  const src = isObj(raw) ? raw : {};
  const mixes = [];
  const seen = new Set();
  if (Array.isArray(src.mixes)) {
    for (let i = 0; i < src.mixes.length && mixes.length < MAX_SAVED_MIXES; i += 1) {
      if (!isObj(src.mixes[i])) continue;
      const mix = normalizeSavedMix(src.mixes[i], i);
      if (seen.has(mix.id)) continue;
      seen.add(mix.id);
      mixes.push(mix);
    }
  }
  return {
    version: 1,
    settings: normalizeSettings(src.settings && isObj(src.settings) ? src.settings : initialSettings()),
    mixes
  };
}

export function parseState(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return defaults();
  try {
    const parsed = JSON.parse(raw);
    if (!isObj(parsed)) return defaults();
    // empty object means fresh profile, not initial preset
    if (!parsed.settings && !parsed.mixes) return defaults();
    return normalizeState(parsed);
  } catch (err) {
    return defaults();
  }
}

function read() {
  try {
    return parseState(localStorage.getItem(STATE_KEY));
  } catch (err) {
    return defaults();
  }
}

export let state = read();

export function save() {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
    return true;
  } catch (err) {
    return false;
  }
}

export function setSettings(next) {
  state.settings = normalizeSettings(next);
  save();
  return state.settings;
}

export function updateSettings(patch) {
  state.settings = normalizeSettings({ ...state.settings, ...(isObj(patch) ? patch : {}) });
  save();
  return state.settings;
}

export function makeMixId(existing = []) {
  const taken = new Set(existing.map((m) => m.id));
  let id;
  do {
    mixCounter += 1;
    id = `mix-${Date.now().toString(36)}-${mixCounter}`;
  } while (taken.has(id));
  return id;
}

export function addMix(rawName, sourceSettings = state.settings) {
  const name = sanitizeMixName(rawName);
  if (!name) return { ok: false, reason: 'name', mix: null };
  if (state.mixes.length >= MAX_SAVED_MIXES) return { ok: false, reason: 'limit', mix: null };
  const snap = snapshotMix(mixFromSettings(sourceSettings));
  const mix = {
    id: makeMixId(state.mixes),
    name,
    createdAt: Date.now(),
    ...snap
  };
  state.mixes.unshift(mix);
  state.mixes = state.mixes.slice(0, MAX_SAVED_MIXES);
  save();
  return { ok: true, reason: null, mix };
}

export function removeMix(id) {
  const before = state.mixes.length;
  state.mixes = state.mixes.filter((m) => m.id !== id);
  if (state.mixes.length === before) return false;
  save();
  return true;
}

export function getMix(id) {
  return state.mixes.find((m) => m.id === id) || null;
}

export function applyMix(id) {
  const mix = getMix(id);
  if (!mix) return null;
  state.settings = normalizeSettings(appliesToSettings(state.settings, mix));
  save();
  return state.settings;
}

export function resetState() {
  state = defaults();
  save();
  return state;
}

export function exportSnapshot() {
  return {
    version: state.version,
    settings: {
      ...state.settings,
      layers: Object.fromEntries(Object.entries(state.settings.layers).map(([k, v]) => [k, { ...v }]))
    },
    mixes: state.mixes.map((m) => ({ ...m, layers: Object.fromEntries(Object.entries(m.layers).map(([k, v]) => [k, { ...v }])) }))
  };
}

export { normalizeMix, normalizeTimerMinutes };
