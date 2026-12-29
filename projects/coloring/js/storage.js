/**
 * storage.js — preferenze locali di Coloring Studio.
 * Chiavi: pf.coloring.settings, pf.coloring.favorites.
 */

import { addRecent, normalizeHex } from './editor.js';

export const SETTINGS_KEY = 'pf.coloring.settings';
export const FAVORITES_KEY = 'pf.coloring.favorites';
export const RECENT_COLORS_MAX = 8;
export const RECENT_TEMPLATES_MAX = 6;
export const TOOLS = ['fill', 'brush', 'rainbow', 'spray', 'eraser'];
export const PHOTO_MODES = ['original', 'gray', 'edges'];

export const DEFAULT_SETTINGS = Object.freeze({
  tool: 'fill',
  color: '#e63946',
  size: 28,
  tolerance: 32,
  template: 'smiley',
  category: 'All',
  photoMode: 'original',
  recentColors: [],
  recentTemplates: []
});

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const value = JSON.parse(raw);
    return value == null ? fallback : value;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function cleanList(value, max) {
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const item of value) {
    if (typeof item !== 'string' || !item || out.includes(item)) continue;
    out.push(item);
    if (out.length >= max) break;
  }
  return out;
}

export function loadSettings() {
  const raw = readJSON(SETTINGS_KEY, {});
  const source = raw && typeof raw === 'object' ? raw : {};
  const size = Number(source.size);
  const tolerance = Number(source.tolerance);
  const recentColors = cleanList(
    Array.isArray(source.recentColors) ? source.recentColors.map(normalizeHex).filter(Boolean) : [],
    RECENT_COLORS_MAX
  );
  return {
    tool: TOOLS.includes(source.tool) ? source.tool : DEFAULT_SETTINGS.tool,
    color: normalizeHex(source.color) || DEFAULT_SETTINGS.color,
    size: Number.isFinite(size) ? Math.min(80, Math.max(4, Math.round(size))) : DEFAULT_SETTINGS.size,
    tolerance: Number.isFinite(tolerance) ? Math.min(96, Math.max(4, Math.round(tolerance))) : DEFAULT_SETTINGS.tolerance,
    template: typeof source.template === 'string' && source.template ? source.template : DEFAULT_SETTINGS.template,
    category: typeof source.category === 'string' && source.category ? source.category : DEFAULT_SETTINGS.category,
    photoMode: PHOTO_MODES.includes(source.photoMode) ? source.photoMode : DEFAULT_SETTINGS.photoMode,
    recentColors,
    recentTemplates: cleanList(source.recentTemplates, RECENT_TEMPLATES_MAX)
  };
}

export function saveSettings(settings) {
  const source = settings && typeof settings === 'object' ? settings : {};
  const clean = {
    tool: TOOLS.includes(source.tool) ? source.tool : DEFAULT_SETTINGS.tool,
    color: normalizeHex(source.color) || DEFAULT_SETTINGS.color,
    size: Math.min(80, Math.max(4, Math.round(Number(source.size) || DEFAULT_SETTINGS.size))),
    tolerance: Math.min(96, Math.max(4, Math.round(Number(source.tolerance) || DEFAULT_SETTINGS.tolerance))),
    template: typeof source.template === 'string' && source.template ? source.template : DEFAULT_SETTINGS.template,
    category: typeof source.category === 'string' && source.category ? source.category : DEFAULT_SETTINGS.category,
    photoMode: PHOTO_MODES.includes(source.photoMode) ? source.photoMode : DEFAULT_SETTINGS.photoMode,
    recentColors: cleanList(
      Array.isArray(source.recentColors) ? source.recentColors.map(normalizeHex).filter(Boolean) : [],
      RECENT_COLORS_MAX
    ),
    recentTemplates: cleanList(source.recentTemplates, RECENT_TEMPLATES_MAX)
  };
  writeJSON(SETTINGS_KEY, clean);
  return clean;
}

export function loadFavorites() {
  const raw = readJSON(FAVORITES_KEY, []);
  return cleanList(raw, 500);
}

export function saveFavorites(list) {
  const clean = cleanList(Array.isArray(list) ? list : [], 500);
  writeJSON(FAVORITES_KEY, clean);
  return clean;
}

export function toggleFavorite(key) {
  if (!key) return loadFavorites();
  const list = loadFavorites();
  const next = list.includes(key) ? list.filter((item) => item !== key) : [...list, key];
  return saveFavorites(next);
}

export function rememberColor(settings, color) {
  const next = normalizeHex(color);
  if (!next) return settings;
  settings.color = next;
  settings.recentColors = addRecent(settings.recentColors, next, RECENT_COLORS_MAX);
  return settings;
}

export function rememberTemplate(settings, key) {
  if (!key) return settings;
  settings.template = key;
  settings.recentTemplates = addRecent(settings.recentTemplates, key, RECENT_TEMPLATES_MAX);
  return settings;
}
