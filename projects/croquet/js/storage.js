/* Crochet Studio 3D — versioned local progress, records and preferences */

import { STITCHES } from './stitches.js';
import { DIFF_IDS, MODE_IDS, bestKey } from './game.js';

export const APP_ID = 'crochet-simulator';
export const STATE_KEY = 'pf.crochet.state';
export const LEGACY_PROGRESS_KEY = 'crochet_progress_v2';
export const LEGACY_SOUND_KEY = 'crochet_sound_v2';
export const LEGACY_BEST_PREFIX = 'crochet_best_v2_';
export const MAX_SCORE = 99999999;

function isObj(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function parseJson(raw) {
  if (isObj(raw)) return raw;
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    return isObj(parsed) ? parsed : null;
  } catch (err) {
    return null;
  }
}

function clampInt(value, min, max, fallback = 0) {
  const num = Math.trunc(Number(value));
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function defaultBest() {
  const best = {};
  for (const mode of MODE_IDS) {
    best[mode] = {};
    for (const diff of DIFF_IDS) best[mode][diff] = 0;
  }
  return best;
}

export function defaultState() {
  return {
    version: 2,
    progress: {},
    best: defaultBest(),
    prefs: { sound: true }
  };
}

export function normalizeProgress(raw) {
  const src = isObj(raw) ? raw : {};
  const out = {};
  for (const stitch of STITCHES) {
    const value = isObj(src[stitch.id]) ? src[stitch.id].done : src[stitch.id];
    const done = clampInt(value, 0, stitch.steps.length, 0);
    if (done > 0) out[stitch.id] = done;
  }
  return out;
}

export function normalizeBest(raw) {
  const src = isObj(raw) ? raw : {};
  const out = defaultBest();
  for (const mode of MODE_IDS) {
    const modeSrc = isObj(src[mode]) ? src[mode] : {};
    for (const diff of DIFF_IDS) {
      out[mode][diff] = clampInt(modeSrc[diff], 0, MAX_SCORE, 0);
    }
  }
  return out;
}

export function normalizeState(raw) {
  const src = isObj(raw) ? raw : {};
  const prefs = isObj(src.prefs) ? src.prefs : {};
  return {
    version: 2,
    progress: normalizeProgress(src.progress),
    best: normalizeBest(src.best),
    prefs: {
      sound: prefs.sound === undefined ? true : Boolean(prefs.sound)
    }
  };
}

export function legacyProgressToProgress(raw) {
  const src = parseJson(raw);
  return normalizeProgress(src || {});
}

export function legacySoundToPref(raw) {
  if (raw == null || raw === '') return true;
  return String(raw) !== '0';
}

export function parseStoredState(rawState, legacy = {}) {
  const current = parseJson(rawState);
  if (current) return { state: normalizeState(current), migratedFrom: null };
  const hasLegacy = legacy && (
    legacy.progress != null || legacy.sound != null || (isObj(legacy.best) && Object.keys(legacy.best).length)
  );
  if (!hasLegacy) return { state: defaultState(), migratedFrom: null };
  const best = defaultBest();
  const legacyBest = isObj(legacy.best) ? legacy.best : {};
  for (const mode of MODE_IDS) {
    for (const diff of DIFF_IDS) {
      const key = `${mode}_${diff}`;
      const value = legacyBest[key];
      if (value !== undefined) best[mode][diff] = clampInt(value, 0, MAX_SCORE, 0);
    }
  }
  return {
    state: normalizeState({
      progress: legacyProgressToProgress(legacy.progress),
      best,
      prefs: { sound: legacySoundToPref(legacy.sound) }
    }),
    migratedFrom: 'legacy-v2'
  };
}

function safeGet(storage, key) {
  try {
    return storage ? storage.getItem(key) : null;
  } catch (err) {
    return null;
  }
}

export function loadState(storage) {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  const rawState = safeGet(store, STATE_KEY);
  const legacyBest = {};
  if (!parseJson(rawState)) {
    for (const mode of MODE_IDS) {
      for (const diff of DIFF_IDS) {
        const raw = safeGet(store, bestKey(mode, diff));
        if (raw != null) legacyBest[`${mode}_${diff}`] = raw;
      }
    }
  }
  return parseStoredState(rawState, {
    progress: safeGet(store, LEGACY_PROGRESS_KEY),
    sound: safeGet(store, LEGACY_SOUND_KEY),
    best: legacyBest
  });
}

export function saveState(state, storage) {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  const normalized = normalizeState(state);
  try {
    if (!store) return false;
    store.setItem(STATE_KEY, JSON.stringify(normalized));
    return true;
  } catch (err) {
    return false;
  }
}

export function getBest(state, mode, diff) {
  if (!state || !isObj(state.best)) return 0;
  const m = MODE_IDS.includes(mode) ? mode : 'zen';
  const d = DIFF_IDS.includes(diff) ? diff : 'normal';
  return clampInt(state.best[m] && state.best[m][d], 0, MAX_SCORE, 0);
}

export function recordBest(state, mode, diff, score) {
  const next = normalizeState(state);
  const m = MODE_IDS.includes(mode) ? mode : 'zen';
  const d = DIFF_IDS.includes(diff) ? diff : 'normal';
  const value = clampInt(score, 0, MAX_SCORE, 0);
  const previous = next.best[m][d];
  const record = value > previous;
  if (record) next.best[m][d] = value;
  return { state: next, record, previous, best: next.best[m][d] };
}

export function markProgress(state, stitchId, done) {
  const next = normalizeState(state);
  const stitch = STITCHES.find((s) => s.id === stitchId);
  if (!stitch) return { state: next, updated: false };
  const value = clampInt(done, 0, stitch.steps.length, 0);
  const previous = next.progress[stitch.id] || 0;
  const updated = value > previous;
  if (updated) next.progress[stitch.id] = value;
  return { state: next, updated, value: Math.max(previous, value), mastered: Math.max(previous, value) >= stitch.steps.length };
}

export function resetProgress(state) {
  const next = normalizeState(state);
  next.progress = {};
  return next;
}

export function resetRecords(state) {
  const next = normalizeState(state);
  next.best = defaultBest();
  return next;
}

export function masteredCount(state) {
  const normalized = normalizeState(state);
  return STITCHES.filter((s) => (normalized.progress[s.id] || 0) >= s.steps.length).length;
}

export function totalStepsDone(state) {
  const normalized = normalizeState(state);
  return STITCHES.reduce((sum, s) => sum + Math.min(s.steps.length, normalized.progress[s.id] || 0), 0);
}
