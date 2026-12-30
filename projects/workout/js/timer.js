/* Pulse — pure timer helpers (testable in Node) */

export const RING_C = 2 * Math.PI * 118;

export function clampInt(value, min, max, fallback) {
  const n = parseInt(value, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function formatTime(seconds) {
  const sec = Math.max(0, Math.ceil(Number(seconds) || 0));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

export function ringOffset(fraction) {
  const p = Math.max(0, Math.min(1, Number(fraction) || 0));
  return RING_C * (1 - p);
}

export function estimateSessionSeconds({ exercises, work, rest, rounds }) {
  const n = Math.max(0, Number(exercises) || 0);
  const r = Math.max(1, Number(rounds) || 1);
  const w = Math.max(0, Number(work) || 0);
  const b = Math.max(0, Number(rest) || 0);
  const totalExercises = n * r;
  if (!totalExercises) return 0;
  return totalExercises * w + Math.max(0, totalExercises - 1) * b;
}

export function addSessionToHistory(history, { exercises, work, rest, rounds, at }) {
  const prev = history && typeof history === 'object' ? history : {};
  const seconds = estimateSessionSeconds({ exercises, work, rest, rounds });
  return {
    sessions: Math.max(0, Math.floor(Number(prev.sessions) || 0)) + 1,
    totalSec: Math.max(0, Math.floor(Number(prev.totalSec) || 0)) + seconds,
    lastAt: at || new Date().toISOString(),
    lastExercises: Math.max(0, Math.floor(Number(exercises) || 0)),
    lastRounds: Math.max(1, Math.floor(Number(rounds) || 1)),
    lastSec: seconds
  };
}
