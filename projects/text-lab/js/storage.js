/**
 * storage.js — preferenze e cronologia OCR di Text Lab.
 * Chiavi: pf.text.settings, pf.text.history.
 */

import {
  DEFAULT_LANGUAGE,
  HISTORY_TEXT_LIMIT,
  confidenceBand,
  historyPreview,
  normalizeLanguage,
  normalizeOcrText,
  truncateText
} from './text.js';

export const SETTINGS_KEY = 'pf.text.settings';
export const HISTORY_KEY = 'pf.text.history';
export const ADVANCED_KEY = 'pf.text.advanced';
export const HISTORY_LIMIT = 20;

export const DEFAULT_ADVANCED = Object.freeze({
  preset: 'none',
  binarize: false,
  sharpen: false,
  invert: false,
  autoCrop: false,
  deskew: false,
  psm: 'auto',
  boxes: true,
  autoCapture: false
});

const PSM_OPTIONS = ['auto', '6', '7', '11'];

export function loadAdvancedSettings() {
  const raw = readJSON(ADVANCED_KEY, {});
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    preset: ['none', 'auto', 'document', 'photo'].includes(source.preset) ? source.preset : 'none',
    binarize: Boolean(source.binarize),
    sharpen: Boolean(source.sharpen),
    invert: Boolean(source.invert),
    autoCrop: Boolean(source.autoCrop),
    deskew: Boolean(source.deskew),
    psm: PSM_OPTIONS.includes(String(source.psm)) ? String(source.psm) : 'auto',
    boxes: source.boxes === undefined ? true : Boolean(source.boxes),
    autoCapture: Boolean(source.autoCapture)
  };
}

export function saveAdvancedSettings(settings) {
  const source = settings && typeof settings === 'object' ? settings : {};
  return writeJSON(ADVANCED_KEY, {
    preset: ['none', 'auto', 'document', 'photo'].includes(source.preset) ? source.preset : 'none',
    binarize: Boolean(source.binarize),
    sharpen: Boolean(source.sharpen),
    invert: Boolean(source.invert),
    autoCrop: Boolean(source.autoCrop),
    deskew: Boolean(source.deskew),
    psm: PSM_OPTIONS.includes(String(source.psm)) ? String(source.psm) : 'auto',
    boxes: source.boxes === undefined ? true : Boolean(source.boxes),
    autoCapture: Boolean(source.autoCapture)
  });
}

export const DEFAULT_SETTINGS = Object.freeze({
  language: DEFAULT_LANGUAGE,
  grayscale: false,
  contrast: false,
  facing: 'environment'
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

function makeId() {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  } catch {
    /* fallback */
  }
  return 'text-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

export function loadSettings() {
  const raw = readJSON(SETTINGS_KEY, {});
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    language: normalizeLanguage(source.language),
    grayscale: Boolean(source.grayscale),
    contrast: Boolean(source.contrast),
    facing: source.facing === 'user' ? 'user' : 'environment'
  };
}

export function saveSettings(settings) {
  const source = settings && typeof settings === 'object' ? settings : {};
  return writeJSON(SETTINGS_KEY, {
    language: normalizeLanguage(source.language),
    grayscale: Boolean(source.grayscale),
    contrast: Boolean(source.contrast),
    facing: source.facing === 'user' ? 'user' : 'environment'
  });
}

function normalizeHistoryItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const text = normalizeOcrText(truncateText(raw.text, HISTORY_TEXT_LIMIT));
  if (!text) return null;
  const confidence = Number(raw.confidence);
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : makeId(),
    text,
    language: normalizeLanguage(raw.language),
    confidence: Number.isFinite(confidence) ? Math.max(0, Math.min(100, Math.round(confidence))) : 0,
    pinned: Boolean(raw.pinned),
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now()
  };
}

export function loadHistory() {
  const raw = readJSON(HISTORY_KEY, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .map(normalizeHistoryItem)
    .filter(Boolean)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, HISTORY_LIMIT);
}

export function saveHistory(items) {
  const clean = (Array.isArray(items) ? items : [])
    .map(normalizeHistoryItem)
    .filter(Boolean)
    .slice(0, HISTORY_LIMIT);
  writeJSON(HISTORY_KEY, clean);
  return clean;
}

export function addHistoryItem(item) {
  const clean = normalizeHistoryItem(item);
  if (!clean) return { items: loadHistory(), item: null, existed: false };
  const items = loadHistory();
  const index = items.findIndex((entry) => entry.text === clean.text);
  const existed = index >= 0;
  if (existed) {
    clean.id = items[index].id;
    if (typeof item.pinned !== 'boolean') clean.pinned = Boolean(items[index].pinned);
    items.splice(index, 1);
  }
  clean.createdAt = Date.now();
  items.unshift(clean);
  return { items: saveHistory(items), item: clean, existed };
}

export function removeHistoryItem(id) {
  return saveHistory(loadHistory().filter((item) => item.id !== id));
}

export function clearHistory() {
  writeJSON(HISTORY_KEY, []);
  return [];
}

export function togglePinHistoryItem(id) {
  const items = loadHistory();
  const next = items.map((item) => (item.id === id ? { ...item, pinned: !item.pinned } : item));
  return saveHistory(next);
}

export function exportHistory() {
  return JSON.stringify({ app: 'text-lab', version: 1, exportedAt: new Date().toISOString(), items: loadHistory() }, null, 2);
}

export function importHistory(raw, options = {}) {
  let parsed;
  try {
    parsed = JSON.parse(String(raw || ''));
  } catch (error) {
    return { ok: false, count: 0, items: loadHistory(), error: 'json' };
  }
  const incoming = Array.isArray(parsed) ? parsed : Array.isArray(parsed && parsed.items) ? parsed.items : null;
  if (!incoming) return { ok: false, count: 0, items: loadHistory(), error: 'shape' };
  const clean = incoming.map(normalizeHistoryItem).filter(Boolean);
  if (!clean.length) return { ok: false, count: 0, items: loadHistory(), error: 'empty' };
  if (options.merge === false) {
    const saved = saveHistory(clean);
    return { ok: true, count: saved.length, items: saved, error: '' };
  }
  const existing = loadHistory();
  const merged = [...existing];
  for (const item of clean) {
    const i = merged.findIndex((entry) => entry.text === item.text);
    if (i >= 0) merged.splice(i, 1);
    merged.push(item);
  }
  const saved = saveHistory(merged);
  return { ok: true, count: clean.length, items: saved, error: '' };
}

export function historyMeta(item) {
  if (!item) return null;
  return {
    ...item,
    preview: historyPreview(item.text),
    band: confidenceBand(item.confidence)
  };
}
