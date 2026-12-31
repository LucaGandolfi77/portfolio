/**
 * storage.js — Pulse profile v2 (`pf.workout.save.v2`), sanitization and
 * automatic migration from the legacy `workout.settings.v1` object.
 */

import { LS_KEY, LEGACY_KEY, DEFAULTS, WORK_RANGE, REST_RANGE, ROUNDS_RANGE, MAX_NAME } from './config.js';
import { clampInt, addSessionToHistory } from './timer.js';

export function defaultProfile() {
  return {
    v: 2,
    work: DEFAULTS.work,
    rest: DEFAULTS.rest,
    rounds: DEFAULTS.rounds,
    sound: DEFAULTS.sound,
    voice: DEFAULTS.voice,
    history: { sessions: 0, totalSec: 0, lastAt: null, lastExercises: 0, lastRounds: 1, lastSec: 0 }
  };
}

function sanitizeHistory(raw) {
  const base = defaultProfile().history;
  if (!raw || typeof raw !== 'object') return base;
  const sessions = clampInt(raw.sessions, 0, 99999, 0);
  const totalSec = clampInt(raw.totalSec, 0, 99999999, 0);
  const lastExercises = clampInt(raw.lastExercises, 0, 999, 0);
  const lastRounds = clampInt(raw.lastRounds, ROUNDS_RANGE[0], ROUNDS_RANGE[1], 1);
  const lastAt = typeof raw.lastAt === 'string' && raw.lastAt.length <= 40 ? raw.lastAt : null;
  const lastSec = clampInt(raw.lastSec, 0, 99999999, 0);
  return { sessions, totalSec, lastAt, lastExercises, lastRounds, lastSec };
}

export function sanitizeProfile(raw) {
  const base = defaultProfile();
  if (!raw || typeof raw !== 'object') return base;
  base.work = clampInt(raw.work, WORK_RANGE[0], WORK_RANGE[1], DEFAULTS.work);
  base.rest = clampInt(raw.rest, REST_RANGE[0], REST_RANGE[1], DEFAULTS.rest);
  base.rounds = clampInt(raw.rounds, ROUNDS_RANGE[0], ROUNDS_RANGE[1], DEFAULTS.rounds);
  base.sound = typeof raw.sound === 'boolean' ? raw.sound : DEFAULTS.sound;
  base.voice = typeof raw.voice === 'boolean' ? raw.voice : DEFAULTS.voice;
  base.history = sanitizeHistory(raw.history);
  return base;
}

export function hasProgress(profile) {
  if (!profile) return false;
  const def = defaultProfile();
  return profile.history.sessions > 0
    || profile.work !== def.work
    || profile.rest !== def.rest
    || profile.rounds !== def.rounds
    || profile.sound !== def.sound
    || profile.voice !== def.voice;
}

export function migrateLegacy() {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return sanitizeProfile(parsed);
  } catch (e) {
    return null;
  }
}

export function loadSave() {
  let stored = null;
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) stored = JSON.parse(raw);
  } catch (e) {
    stored = null;
  }
  if (stored && typeof stored === 'object') {
    return { data: sanitizeProfile(stored), migrated: false };
  }
  const migrated = migrateLegacy();
  if (migrated) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(migrated));
      localStorage.removeItem(LEGACY_KEY);
    } catch (e) { /* keep in memory */ }
    return { data: migrated, migrated: true };
  }
  return { data: defaultProfile(), migrated: false };
}

export function loadProfile() {
  return loadSave().data;
}

export function saveProfile(patch) {
  const current = loadProfile();
  const next = sanitizeProfile({ ...current, ...patch });
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(next));
  } catch (e) {
    try {
      const slim = { ...next, history: defaultProfile().history };
      localStorage.setItem(LS_KEY, JSON.stringify(slim));
    } catch (e2) { /* ignore: in-memory profile still works */ }
  }
  return next;
}

export function recordSession(profile, { exercises, work, rest, rounds, at }) {
  const nextHistory = addSessionToHistory(profile.history, { exercises, work, rest, rounds, at });
  return saveProfile({ ...profile, history: nextHistory });
}

export { MAX_NAME };
