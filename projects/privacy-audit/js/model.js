/* Privacy Audit 3D — pure scoring, scope, danger-phrase and log helpers */
import { CATEGORY_COLORS } from './config.js';

export const APP_LS_PREFIX = 'pa:';
export const APP_COOKIE_PREFIX = 'pa_';
export const APP_DB_NAME = 'PrivacyAuditDB';
export const OTHER_PREFIXES = ['oes:', 'ol:', 'site_lang', 'lang', 'index_scroll', 'spotify', 'pf.'];
export const LOG_KEY = 'pa:log';
export const MAX_LOG = 50;
export const SCORE_PENALTY = 3;

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function computeSurface(snapshot) {
  if (!snapshot) return 0;
  const cookies = Number(snapshot.cookies && snapshot.cookies.total) || 0;
  const storage = Number(snapshot.localStorage && snapshot.localStorage.total) || 0;
  const idb = Number(snapshot.indexedDb && snapshot.indexedDb.totalRecords) || 0;
  return Math.max(0, cookies) + Math.max(0, storage) + Math.max(0, idb);
}

export function privacyScore(snapshot) {
  return clamp(100 - computeSurface(snapshot) * SCORE_PENALTY, 0, 100);
}

export function scoreTone(score) {
  const n = Number(score) || 0;
  if (n >= 80) return 'good';
  if (n >= 50) return 'warn';
  return 'bad';
}

export function scoreLabelKey(tone) {
  return tone === 'good' ? 'scoreGood' : tone === 'warn' ? 'scoreWarn' : 'scoreBad';
}

export function permissionLabelKey(state) {
  return ({ granted: 'granted', denied: 'denied', default: 'defaultState', prompt: 'defaultState', unsupported: 'unsupported' })[state] || 'unsupported';
}

export function permissionExposure(snapshot) {
  const p = (snapshot && snapshot.permissions) || {};
  return ['notifications', 'geolocation'].filter((k) => p[k] === 'granted' || p[k] === 'default' || p[k] === 'prompt').length;
}

export function tokenLevels(snapshot) {
  if (!snapshot) return { cookies: 0, storage: 0, database: 0, permissions: 0 };
  return {
    cookies: Math.max(0, Number(snapshot.cookies && snapshot.cookies.total) || 0),
    storage: Math.max(0, Number(snapshot.localStorage && snapshot.localStorage.total) || 0),
    database: Math.max(0, Number(snapshot.indexedDb && snapshot.indexedDb.totalRecords) || 0),
    permissions: permissionExposure(snapshot)
  };
}

export function tokenTone(value) {
  const n = Number(value) || 0;
  if (n <= 0) return 'idle';
  if (n <= 3) return 'low';
  if (n <= 8) return 'medium';
  return 'high';
}

export function tokenColor(category, tone) {
  if (tone === 'idle') return '#64748b';
  if (tone === 'high') return '#fb7185';
  if (tone === 'medium') return '#fbbf24';
  return CATEGORY_COLORS[category] || '#5bc8e8';
}

export function scopeForName(name, isCookie = false) {
  const value = String(name == null ? '' : name);
  const prefix = isCookie ? APP_COOKIE_PREFIX : APP_LS_PREFIX;
  if (value.startsWith(prefix)) return 'app';
  if (OTHER_PREFIXES.some((p) => value.startsWith(p))) return 'other';
  return 'unknown';
}

export function scopeLabelKey(scope) {
  if (scope === 'app') return 'appOnly';
  if (scope === 'other') return 'otherScope';
  return 'unknownScope';
}

export function formatBytes(bytes) {
  const n = Math.max(0, Number(bytes) || 0);
  if (n < 1024) return `${Math.round(n)} ${n === 1 ? 'byte' : 'bytes'}`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function dangerPhrase(scope) {
  return scope === 'all' ? 'DELETE ALL' : 'OK';
}

export function validateDangerPhrase(input, scope) {
  return String(input == null ? '' : input).trim() === dangerPhrase(scope);
}

export function dangerMessageKey(kind) {
  if (kind === 'cookies') return 'clearConfirmCookie';
  if (kind === 'localStorage') return 'clearConfirmLs';
  return 'clearConfirmIdb';
}

export function normalizeLog(raw) {
  if (!Array.isArray(raw)) return [];
  const allowedStatus = new Set(['ok', 'failed', 'empty', 'info']);
  return raw
    .filter((e) => e && typeof e === 'object')
    .map((e) => ({
      time: typeof e.time === 'string' && !Number.isNaN(Date.parse(e.time)) ? e.time : new Date(0).toISOString(),
      action: typeof e.action === 'string' ? e.action.slice(0, 40) : 'unknown',
      detail: typeof e.detail === 'string' ? e.detail.slice(0, 200) : '',
      status: allowedStatus.has(e.status) ? e.status : 'info'
    }))
    .slice(0, MAX_LOG);
}

export function summary(snapshot) {
  if (!snapshot) {
    return { score: 100, tone: 'good', surface: 0, tokens: { cookies: 0, storage: 0, database: 0, permissions: 0 } };
  }
  const surface = computeSurface(snapshot);
  const score = clamp(100 - surface * SCORE_PENALTY, 0, 100);
  return { score, tone: scoreTone(score), surface, tokens: tokenLevels(snapshot) };
}

export function tabFromKey(key) {
  const map = { '1': 'details', '2': 'controls', '3': 'export', '4': 'log' };
  return map[String(key)] || null;
}
