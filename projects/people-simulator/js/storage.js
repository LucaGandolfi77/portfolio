/* People Simulator 3D — versioned local persistence (pf.people.save.v1) */
import { DEFAULT_SETTINGS, SPEEDS, EVENTS, STATES } from './config.js';

export const STATE_KEY = 'pf.people.save.v1';
export const MAX_FAVORITES = 20;
export const MAX_SCENARIOS = 12;

const VALID_STATES = new Set(STATES.map((s) => s[0]));
const VALID_EVENTS = new Set(EVENTS.map((e) => e.id));

function isObj(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function normalizeSettings(raw) {
  const src = isObj(raw) ? raw : {};
  const speed = Number(src.speed);
  return {
    ...DEFAULT_SETTINGS,
    wpm: Number.isFinite(Number(src.wpm)) ? Math.max(0, Math.round(Number(src.wpm))) : DEFAULT_SETTINGS.wpm,
    speed: SPEEDS.includes(speed) ? speed : DEFAULT_SETTINGS.speed,
    event: VALID_EVENTS.has(src.event) ? src.event : DEFAULT_SETTINGS.event,
    theme: ['light', 'dark', 'auto'].includes(src.theme) ? src.theme : DEFAULT_SETTINGS.theme,
    lang: src.lang === 'it' ? 'it' : DEFAULT_SETTINGS.lang
  };
}

function normalizeScenarios(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isObj)
    .map((s) => ({
      event: VALID_EVENTS.has(s.event) ? s.event : 'none',
      state: VALID_STATES.has(s.state) ? s.state : null,
      time: typeof s.time === 'string' && !Number.isNaN(Date.parse(s.time)) ? s.time : new Date().toISOString(),
      t: Number.isFinite(Number(s.t)) ? Number(s.t) : Date.now()
    }))
    .slice(0, MAX_SCENARIOS);
}

export function defaults() {
  return {
    version: 2,
    settings: { ...DEFAULT_SETTINGS },
    favorites: [],
    scenarios: [],
    lastState: null
  };
}

export function normalizeProfile(raw) {
  const src = isObj(raw) ? raw : {};
  const favorites = Array.isArray(src.favorites)
    ? [...new Set(src.favorites.filter((name) => VALID_STATES.has(name)))].slice(0, MAX_FAVORITES)
    : [];
  return {
    version: 2,
    settings: normalizeSettings(src.settings),
    favorites,
    scenarios: normalizeScenarios(src.scenarios),
    lastState: VALID_STATES.has(src.lastState) ? src.lastState : null
  };
}

export function parseProfile(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return defaults();
  try {
    return normalizeProfile(JSON.parse(raw));
  } catch (err) {
    return defaults();
  }
}

function read() {
  try {
    return parseProfile(localStorage.getItem(STATE_KEY));
  } catch (err) {
    return defaults();
  }
}

export let profile = read();

export function save() {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(profile));
    return true;
  } catch (err) {
    return false;
  }
}

export function setSetting(patch) {
  profile.settings = normalizeSettings({ ...profile.settings, ...(isObj(patch) ? patch : {}) });
  save();
  return profile.settings;
}

export function toggleFavorite(name) {
  if (!VALID_STATES.has(name)) return false;
  const i = profile.favorites.indexOf(name);
  if (i >= 0) profile.favorites.splice(i, 1);
  else profile.favorites.unshift(name);
  profile.favorites = profile.favorites.slice(0, MAX_FAVORITES);
  save();
  return i < 0;
}

export function saveScenario(scenario) {
  if (!isObj(scenario)) return null;
  const clean = normalizeScenarios([{ ...scenario, t: Date.now() }])[0] || null;
  if (!clean) return null;
  profile.scenarios.unshift(clean);
  profile.scenarios = profile.scenarios.slice(0, MAX_SCENARIOS);
  save();
  return clean;
}

export function setLastState(name) {
  profile.lastState = VALID_STATES.has(name) ? name : null;
  save();
  return profile.lastState;
}

export function resetProfile() {
  profile = defaults();
  save();
  return profile;
}
