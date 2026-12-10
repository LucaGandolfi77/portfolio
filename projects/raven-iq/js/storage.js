/**
 * Local-first storage for Raven Matrices PWA.
 * Uses pf.raven-iq.* keys in compliance with portfolio storage conventions.
 */

const KEYS = {
  HISTORY: 'pf.raven-iq.history',
  PREFS: 'pf.raven-iq.prefs',
  SESSION: 'pf.raven-iq.session'
};

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadPrefs() {
  return {
    theme: 'dark',
    ageGroup: '18-29',
    ...safeRead(KEYS.PREFS, {})
  };
}

export function savePrefs(partial) {
  const next = { ...loadPrefs(), ...partial };
  safeWrite(KEYS.PREFS, next);
  return next;
}

export function loadHistory() {
  const list = safeRead(KEYS.HISTORY, []);
  return Array.isArray(list) ? list : [];
}

export function saveResultToHistory(result) {
  const list = loadHistory();
  const entry = {
    id: `run-${Date.now()}`,
    completedAt: result.completedAt,
    mode: result.mode,
    iq: result.iq,
    ciLow: result.ciLow,
    ciHigh: result.ciHigh,
    percentile: result.percentile,
    band: result.classification.band,
    rawScore: result.rawScore,
    totalItems: result.totalItems,
    accuracyPct: result.accuracyPct,
    ageGroup: result.ageGroup,
    totalTimeMs: result.totalTimeMs
  };
  const updated = [entry, ...list].slice(0, 30);
  safeWrite(KEYS.HISTORY, updated);
  return updated;
}

export function clearHistory() {
  try {
    localStorage.removeItem(KEYS.HISTORY);
  } catch {
    // ignore
  }
  return [];
}

export function saveActiveSession(session) {
  return safeWrite(KEYS.SESSION, session);
}

export function loadActiveSession() {
  return safeRead(KEYS.SESSION, null);
}

export function clearActiveSession() {
  try {
    localStorage.removeItem(KEYS.SESSION);
  } catch {
    // ignore
  }
}
