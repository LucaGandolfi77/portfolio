/**
 * Hourly Wellness — pure logic (no DOM, no timers, testable in Node).
 * Breathing pattern: 4s inhale + 6s exhale = 10s cycle, 6 cycles = 60s break.
 */

export const BREAK_SECONDS = 60;
export const INHALE_SECONDS = 4;
export const EXHALE_SECONDS = 6;
export const CYCLE_SECONDS = INHALE_SECONDS + EXHALE_SECONDS;
export const TOTAL_CYCLES = BREAK_SECONDS / CYCLE_SECONDS;
export const FREQUENCIES = Object.freeze(['1h', '2h', '3h', 'off']);
export const DEFAULT_SETTINGS = Object.freeze({ frequency: '1h', sound: true });
export const STORAGE_KEYS = Object.freeze({
  settings: 'hww_settings',
  stats: 'hww_stats',
  promptDismissed: 'hww_prompt_dismissed',
  installDismissed: 'hww_install_dismissed'
});

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function normalizeFrequency(value) {
  return FREQUENCIES.includes(value) ? value : DEFAULT_SETTINGS.frequency;
}

export function normalizeSettings(raw) {
  const data = raw && typeof raw === 'object' ? raw : {};
  return {
    frequency: normalizeFrequency(data.frequency),
    sound: data.sound !== false
  };
}

/* ------------------------------------------------------------------ breath */

/**
 * Snapshot of a breathing session at `elapsedMs` (0..duration).
 * Pure and deterministic: the UI can call it on every animation frame.
 */
export function breathingSnapshot(elapsedMs, durationSeconds = BREAK_SECONDS) {
  const durationMs = Math.max(1, Number(durationSeconds) || BREAK_SECONDS) * 1000;
  const ms = clamp(Number.isFinite(Number(elapsedMs)) ? Number(elapsedMs) : 0, 0, durationMs);
  const done = ms >= durationMs;
  const cycleMs = CYCLE_SECONDS * 1000;
  const inhaleMs = INHALE_SECONDS * 1000;
  const cycleIndex = Math.min(Math.floor(ms / cycleMs), TOTAL_CYCLES - 1);
  const cyclePos = ms % cycleMs;
  const inInhale = cyclePos < inhaleMs;
  const phase = done ? 'done' : inInhale ? 'inhale' : 'exhale';
  const phaseDurationMs = (inInhale ? INHALE_SECONDS : EXHALE_SECONDS) * 1000;
  const phaseElapsedMs = done ? phaseDurationMs : inInhale ? cyclePos : cyclePos - inhaleMs;
  const phaseRemainingMs = Math.max(0, phaseDurationMs - phaseElapsedMs);
  const remainingMs = durationMs - ms;
  return {
    elapsedMs: ms,
    durationMs,
    done,
    progress: ms / durationMs,
    remainingMs,
    remainingSeconds: Math.ceil(remainingMs / 1000),
    phase,
    phaseElapsedMs,
    phaseDurationMs,
    phaseRemainingMs,
    phaseRemainingSeconds: Math.ceil(phaseRemainingMs / 1000),
    phaseProgress: phaseDurationMs ? phaseElapsedMs / phaseDurationMs : 1,
    cycleIndex,
    totalCycles: TOTAL_CYCLES
  };
}

/** Orb scale factor for the current phase (0.94 → 1.14 inhale, 1.14 → 0.90 exhale). */
export function orbScale(snapshot) {
  if (!snapshot || snapshot.done) return 0.96;
  const eased = 0.5 - 0.5 * Math.cos(Math.PI * clamp(snapshot.phaseProgress, 0, 1));
  return snapshot.phase === 'inhale' ? 0.94 + 0.2 * eased : 1.14 - 0.24 * eased;
}

/* --------------------------------------------------------------- reminders */

/**
 * Next aligned reminder slot (local time). 1h = top of every hour,
 * 2h = even hours, 3h = hours divisible by three. 'off' = null.
 */
export function nextReminder(now, frequency = '1h') {
  const freq = normalizeFrequency(frequency);
  if (freq === 'off') return null;
  const step = Number.parseInt(freq, 10) || 1;
  const base = now instanceof Date ? new Date(now.getTime()) : new Date(now);
  const next = new Date(base.getTime());
  next.setMinutes(0, 0, 0);
  next.setHours(next.getHours() + 1);
  let guard = 0;
  while (next.getHours() % step !== 0 && guard < 72) {
    next.setHours(next.getHours() + 1);
    guard += 1;
  }
  return next;
}

export function countdownParts(ms) {
  const safe = Math.max(0, Number.isFinite(Number(ms)) ? Number(ms) : 0);
  const totalSeconds = Math.floor(safe / 1000);
  return {
    totalSeconds,
    minutes: Math.floor(totalSeconds / 60),
    seconds: totalSeconds % 60
  };
}

/* ------------------------------------------------------------------- dates */

export function pad2(value) {
  return String(value).padStart(2, '0');
}

/** Local calendar day as YYYY-MM-DD (never UTC, so evenings stay on the right day). */
export function dayKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function isDayKey(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function dateFromDayKey(key) {
  if (!isDayKey(key)) return null;
  const [year, month, day] = key.split('-').map(Number);
  const d = new Date(year, month - 1, day, 12, 0, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function addDays(date, delta) {
  const d = new Date(date.getTime());
  d.setDate(d.getDate() + delta);
  return d;
}

export function startOfDay(date) {
  const d = date instanceof Date ? date : new Date(date);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function parseStoredDate(value) {
  if (typeof value !== 'string' || !value) return null;
  if (isDayKey(value)) return dateFromDayKey(value);
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/* ------------------------------------------------------------------- stats */

export function emptyStats() {
  return { log: {}, totalBreaks: 0, lastBreak: null };
}

/**
 * Accepts both the v0.2 shape ({ log, totalBreaks, lastBreak }) and the old
 * v0.1 counters ({ streak, totalBreaks, lastBreak }). Old streaks are expanded
 * into consecutive local days so the previous series is not lost.
 */
export function normalizeStats(raw, now = new Date()) {
  const base = emptyStats();
  if (!raw || typeof raw !== 'object') return base;

  const log = {};
  if (raw.log && typeof raw.log === 'object') {
    for (const [key, count] of Object.entries(raw.log)) {
      if (!isDayKey(key)) continue;
      const n = Number(count);
      if (Number.isFinite(n) && n > 0) log[key] = Math.min(1000, Math.floor(n));
    }
  }

  const rawTotal = Number(raw.totalBreaks);
  const totalBreaks = Number.isFinite(rawTotal) && rawTotal > 0 ? Math.floor(rawTotal) : 0;
  const storedDate = parseStoredDate(raw.lastBreak);

  if (!Object.keys(log).length && totalBreaks > 0) {
    const end = storedDate || (now instanceof Date ? now : new Date(now));
    const rawStreak = Number(raw.streak);
    const legacyStreak = Number.isFinite(rawStreak) && rawStreak > 0 ? Math.floor(rawStreak) : 1;
    const days = clamp(Math.min(legacyStreak, totalBreaks), 1, 366);
    for (let i = 0; i < days; i += 1) {
      const key = dayKey(addDays(end, -i));
      log[key] = (log[key] || 0) + 1;
    }
  }

  let lastBreak = storedDate ? storedDate.toISOString() : null;
  if (!lastBreak) {
    const keys = Object.keys(log).sort();
    const lastKey = keys[keys.length - 1];
    if (lastKey) {
      const d = dateFromDayKey(lastKey);
      lastBreak = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).toISOString();
    }
  }

  const loggedBreaks = Object.values(log).reduce((sum, n) => sum + n, 0);
  return {
    log,
    totalBreaks: Math.max(totalBreaks, loggedBreaks),
    lastBreak
  };
}

/** Consecutive local days with at least one break; today is optional until midnight. */
export function computeStreak(log, now = new Date()) {
  const safeLog = log && typeof log === 'object' ? log : {};
  const today = startOfDay(now);
  let cursor = today;
  if (!(Number(safeLog[dayKey(cursor)]) > 0)) cursor = addDays(cursor, -1);
  let streak = 0;
  let guard = 0;
  while (Number(safeLog[dayKey(cursor)]) > 0 && guard < 10000) {
    streak += 1;
    cursor = addDays(cursor, -1);
    guard += 1;
  }
  return streak;
}

export function todayBreaks(log, now = new Date()) {
  const safeLog = log && typeof log === 'object' ? log : {};
  const n = Number(safeLog[dayKey(now)]);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** Returns a new stats object with one completed break recorded for the local day. */
export function recordBreak(stats, now = new Date()) {
  const current = normalizeStats(stats, now);
  const key = dayKey(now);
  const log = { ...current.log, [key]: (current.log[key] || 0) + 1 };
  return {
    log,
    totalBreaks: current.totalBreaks + 1,
    lastBreak: now.toISOString()
  };
}

/** Last seven local days, oldest first, ending today. */
export function weekDays(log, now = new Date()) {
  const safeLog = log && typeof log === 'object' ? log : {};
  const today = startOfDay(now);
  const days = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = addDays(today, -offset);
    const key = dayKey(date);
    days.push({
      key,
      date: date.getTime(),
      count: Math.max(0, Math.floor(Number(safeLog[key]) || 0)),
      isToday: offset === 0
    });
  }
  return days;
}

export function weeklyActiveDays(days) {
  return (Array.isArray(days) ? days : []).reduce((sum, day) => sum + (day.count > 0 ? 1 : 0), 0);
}

export function weeklyBreaks(days) {
  return (Array.isArray(days) ? days : []).reduce((sum, day) => sum + (Number(day.count) || 0), 0);
}

export function totalMinutes(stats) {
  const total = Number(stats && stats.totalBreaks);
  return Number.isFinite(total) && total > 0 ? Math.floor(total) : 0;
}
