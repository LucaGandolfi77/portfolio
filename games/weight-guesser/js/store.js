/*
 * PESO MASSIMO — il registro del gabinetto.
 *
 * Salvataggi piccoli, versionati e tolleranti: se localStorage non c'è (Safari
 * privato, test, quota piena) il gioco continua in memoria invece di rompersi.
 */

import { isPreviousDay, localDateKey } from './engine.js';

export const STORAGE_KEY = 'peso-massimo:v1';
export const SCHEMA = 1;

export function emptyState() {
  return {
    schema: SCHEMA,
    lang: null,
    sound: true,
    museum: {},
    achievements: {},
    settings: { tutorialSeen: false },
    stats: {
      rounds: 0,
      games: 0,
      perfects: 0,
      bestScore: 0,
      bestStreak: 0,
      bestDailyStreak: 0,
      endlessBest: 0,
      duelWins: 0,
      lineupPerfects: 0,
      balancePerfects: 0,
    },
    daily: {
      date: null,
      objectId: null,
      guess: null,
      score: null,
      streak: 0,
    },
  };
}

function mergeState(base, saved) {
  if (!saved || typeof saved !== 'object') return base;
  return {
    ...base,
    ...saved,
    schema: SCHEMA,
    museum: { ...base.museum, ...(saved.museum || {}) },
    achievements: { ...base.achievements, ...(saved.achievements || {}) },
    settings: { ...base.settings, ...(saved.settings || {}) },
    stats: { ...base.stats, ...(saved.stats || {}) },
    daily: { ...base.daily, ...(saved.daily || {}) },
  };
}

export function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); },
  };
}

function resolveStorage(storage) {
  if (storage) return storage;
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    /* accesso negato: si continua in memoria */
  }
  return memoryStorage();
}

export function createStore(storage) {
  const backend = resolveStorage(storage);
  let state = emptyState();

  function load() {
    try {
      const raw = backend.getItem(STORAGE_KEY);
      state = mergeState(emptyState(), raw ? JSON.parse(raw) : null);
    } catch {
      state = emptyState();
    }
    return state;
  }

  function save() {
    try {
      backend.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* quota o modalità privata: lo stato resta in memoria */
    }
    return state;
  }

  function get() {
    return state;
  }

  function update(mutator) {
    const next = mutator(state) || state;
    state = next;
    save();
    return state;
  }

  function setLang(lang) {
    return update((s) => ({ ...s, lang: lang === 'en' ? 'en' : 'it' }));
  }

  function setSound(on) {
    return update((s) => ({ ...s, sound: Boolean(on) }));
  }

  function markTutorialSeen() {
    return update((s) => ({ ...s, settings: { ...s.settings, tutorialSeen: true } }));
  }

  function unlock(objectId) {
    if (!objectId) return false;
    if (state.museum[objectId]) return false;
    update((s) => ({
      ...s,
      museum: { ...s.museum, [objectId]: { at: new Date().toISOString() } },
    }));
    return true;
  }

  function unlockMany(ids) {
    let changed = false;
    for (const id of ids || []) if (unlock(id)) changed = true;
    return changed;
  }

  function addAchievement(id) {
    if (!id || state.achievements[id]) return false;
    update((s) => ({
      ...s,
      achievements: { ...s.achievements, [id]: { at: new Date().toISOString() } },
    }));
    return true;
  }

  function checkAchievements(objects = []) {
    const unlocked = objects.filter((item) => state.museum[item.id]).length;
    const candidates = [];
    if (state.stats.rounds >= 1) candidates.push('prima-pesata');
    if (state.stats.perfects >= 1) candidates.push('perfetto');
    if (state.stats.bestStreak >= 5) candidates.push('serie-5');
    if (unlocked >= 10) candidates.push('museo-10');
    if (objects.length && unlocked >= objects.length) candidates.push('museo-28');
    if (state.stats.balancePerfects >= 1) candidates.push('equilibrio-perfetto');
    if (state.stats.bestDailyStreak >= 3) candidates.push('giorni-3');
    if (state.stats.duelWins >= 1) candidates.push('duello-vinto');
    if (state.stats.endlessBest >= 10) candidates.push('precisione-10');
    const fresh = [];
    for (const id of candidates) if (addAchievement(id)) fresh.push(id);
    return fresh;
  }

  function recordClassic({ score, rounds, perfects, bestStreak, unlocks = [], objects = [] }) {
    unlockMany(unlocks);
    update((s) => ({
      ...s,
      stats: {
        ...s.stats,
        games: s.stats.games + 1,
        rounds: s.stats.rounds + rounds,
        perfects: s.stats.perfects + perfects,
        bestScore: Math.max(s.stats.bestScore, score),
        bestStreak: Math.max(s.stats.bestStreak, bestStreak),
      },
    }));
    return { achievements: checkAchievements(objects) };
  }

  function recordLineup({ score, perfects = 0, rounds = 1, unlocks = [], objects = [] }) {
    unlockMany(unlocks);
    update((s) => ({
      ...s,
      stats: {
        ...s.stats,
        games: s.stats.games + 1,
        rounds: s.stats.rounds + rounds,
        lineupPerfects: s.stats.lineupPerfects + perfects,
      },
    }));
    return { achievements: checkAchievements(objects) };
  }

  function recordBalance({ score, perfect = false, rounds = 1, unlocks = [], objects = [] }) {
    unlockMany(unlocks);
    update((s) => ({
      ...s,
      stats: {
        ...s.stats,
        games: s.stats.games + 1,
        rounds: s.stats.rounds + rounds,
        balancePerfects: s.stats.balancePerfects + (perfect ? 1 : 0),
      },
    }));
    return { achievements: checkAchievements(objects) };
  }

  function recordEndless({ score, bestStreak, rounds, unlocks = [], objects = [] }) {
    unlockMany(unlocks);
    update((s) => ({
      ...s,
      stats: {
        ...s.stats,
        games: s.stats.games + 1,
        rounds: s.stats.rounds + rounds,
        bestStreak: Math.max(s.stats.bestStreak, bestStreak),
        endlessBest: Math.max(s.stats.endlessBest, rounds),
      },
    }));
    return { achievements: checkAchievements(objects) };
  }

  function recordDuel({ won, unlocks = [], objects = [] }) {
    unlockMany(unlocks);
    update((s) => ({
      ...s,
      stats: {
        ...s.stats,
        games: s.stats.games + 1,
        rounds: s.stats.rounds + 3,
        duelWins: s.stats.duelWins + (won ? 1 : 0),
      },
    }));
    return { achievements: checkAchievements(objects) };
  }

  function recordDaily({ date = localDateKey(), objectId, guess, score, objects = [] }) {
    const previous = state.daily && state.daily.date;
    const streak = isPreviousDay(previous, date) ? (state.daily.streak || 0) + 1 : 1;
    unlock(objectId);
    update((s) => ({
      ...s,
      stats: {
        ...s.stats,
        rounds: s.stats.rounds + 1,
        perfects: s.stats.perfects + (score >= 1000 ? 1 : 0),
        bestDailyStreak: Math.max(s.stats.bestDailyStreak, streak),
      },
      daily: { date, objectId, guess, score, streak },
    }));
    return { streak, achievements: checkAchievements(objects) };
  }

  function dailyFor(date = localDateKey()) {
    if (!state.daily || state.daily.date !== date) {
      return { played: false, date, streak: state.daily && isPreviousDay(state.daily.date, date) ? state.daily.streak : 0 };
    }
    return { played: true, ...state.daily };
  }

  function reset() {
    state = emptyState();
    save();
    return state;
  }

  load();
  return {
    load,
    save,
    get,
    update,
    setLang,
    setSound,
    markTutorialSeen,
    unlock,
    unlockMany,
    addAchievement,
    checkAchievements,
    recordClassic,
    recordLineup,
    recordBalance,
    recordEndless,
    recordDuel,
    recordDaily,
    dailyFor,
    reset,
  };
}
