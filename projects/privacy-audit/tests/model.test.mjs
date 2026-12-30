import test from 'node:test';
import assert from 'node:assert/strict';

import {
  APP_COOKIE_PREFIX, APP_DB_NAME, APP_LS_PREFIX, LOG_KEY, MAX_LOG, OTHER_PREFIXES, SCORE_PENALTY,
  clamp, computeSurface, dangerMessageKey, dangerPhrase, formatBytes, normalizeLog, permissionExposure,
  permissionLabelKey, privacyScore, scopeForName, scopeLabelKey, scoreLabelKey, scoreTone, summary,
  tabFromKey, tokenColor, tokenLevels, tokenTone, validateDangerPhrase
} from '../js/model.js';
import { CATEGORY_COLORS } from '../js/config.js';

const makeSnapshot = (overrides = {}) => ({
  timestamp: '2026-12-30T10:00:00.000Z',
  origin: 'https://example.test',
  secure: true,
  userAgent: 'test-agent',
  cookies: { items: [], total: 0, note: 'HttpOnly hidden' },
  localStorage: { items: [], total: 0, bytes: 0 },
  indexedDb: { dbs: [], totalDbs: 0, totalRecords: 0, error: null },
  permissions: { notifications: 'default', geolocation: 'default' },
  pwa: { swSupported: true, swRegistration: true, swControlled: true, standalone: false },
  ...overrides
});

test('model: constants are scoped to the privacy audit app', () => {
  assert.equal(APP_LS_PREFIX, 'pa:');
  assert.equal(APP_COOKIE_PREFIX, 'pa_');
  assert.equal(APP_DB_NAME, 'PrivacyAuditDB');
  assert.equal(LOG_KEY, 'pa:log');
  assert.equal(MAX_LOG, 50);
  assert.equal(SCORE_PENALTY, 3);
  assert.ok(OTHER_PREFIXES.includes('pf.'));
  assert.equal(CATEGORY_COLORS.cookies, '#f59e0b');
  assert.equal(CATEGORY_COLORS.storage, '#3b82f6');
  assert.equal(CATEGORY_COLORS.database, '#8b5cf6');
  assert.equal(CATEGORY_COLORS.permissions, '#10b981');
});

test('model: surface and privacy score follow the 100 - 3 x items formula', () => {
  assert.equal(computeSurface(null), 0);
  assert.equal(computeSurface(makeSnapshot()), 0);
  assert.equal(computeSurface(makeSnapshot({
    cookies: { total: 2 }, localStorage: { total: 4 }, indexedDb: { totalRecords: 5 }
  })), 11);
  assert.equal(computeSurface(makeSnapshot({
    cookies: { total: -2 }, localStorage: { total: 'x' }, indexedDb: {}
  })), 0);

  assert.equal(privacyScore(null), 100);
  const base = makeSnapshot();
  assert.equal(privacyScore(base), 100);
  assert.equal(privacyScore(makeSnapshot({ localStorage: { total: 4 } })), 88);
  assert.equal(privacyScore(makeSnapshot({ cookies: { total: 2 }, localStorage: { total: 4 }, indexedDb: { totalRecords: 5 } })), 67);
  assert.equal(privacyScore(makeSnapshot({ cookies: { total: 10 }, localStorage: { total: 10 }, indexedDb: { totalRecords: 10 } })), 10);
  assert.equal(privacyScore(makeSnapshot({ cookies: { total: 30 }, localStorage: { total: 30 }, indexedDb: { totalRecords: 30 } })), 0);
  assert.equal(privacyScore(makeSnapshot({ cookies: { total: 1000 } })), 0);
});

test('model: score tones and label keys cover the thresholds', () => {
  assert.equal(scoreTone(100), 'good');
  assert.equal(scoreTone(80), 'good');
  assert.equal(scoreTone(79), 'warn');
  assert.equal(scoreTone(50), 'warn');
  assert.equal(scoreTone(49), 'bad');
  assert.equal(scoreTone(0), 'bad');
  assert.equal(scoreTone('nope'), 'bad');
  assert.equal(scoreLabelKey('good'), 'scoreGood');
  assert.equal(scoreLabelKey('warn'), 'scoreWarn');
  assert.equal(scoreLabelKey('bad'), 'scoreBad');
  assert.equal(scoreLabelKey('other'), 'scoreBad');
});

test('model: permissions, token levels and tones', () => {
  assert.equal(permissionExposure(null), 0);
  assert.equal(permissionExposure(makeSnapshot()), 2);
  assert.equal(permissionExposure(makeSnapshot({ permissions: { notifications: 'denied', geolocation: 'unsupported' } })), 0);
  assert.equal(permissionExposure(makeSnapshot({ permissions: { notifications: 'granted', geolocation: 'denied' } })), 1);
  assert.equal(permissionExposure(makeSnapshot({ permissions: { notifications: 'default', geolocation: 'prompt' } })), 2);

  assert.equal(permissionLabelKey('granted'), 'granted');
  assert.equal(permissionLabelKey('denied'), 'denied');
  assert.equal(permissionLabelKey('default'), 'defaultState');
  assert.equal(permissionLabelKey('prompt'), 'defaultState');
  assert.equal(permissionLabelKey('unsupported'), 'unsupported');
  assert.equal(permissionLabelKey('weird'), 'unsupported');

  assert.deepEqual(tokenLevels(null), { cookies: 0, storage: 0, database: 0, permissions: 0 });
  const snap = makeSnapshot({
    cookies: { total: 2 }, localStorage: { total: 4 },
    indexedDb: { totalRecords: 5 }, permissions: { notifications: 'granted', geolocation: 'default' }
  });
  assert.deepEqual(tokenLevels(snap), { cookies: 2, storage: 4, database: 5, permissions: 2 });

  assert.equal(tokenTone(0), 'idle');
  assert.equal(tokenTone(-1), 'idle');
  assert.equal(tokenTone(1), 'low');
  assert.equal(tokenTone(3), 'low');
  assert.equal(tokenTone(4), 'medium');
  assert.equal(tokenTone(8), 'medium');
  assert.equal(tokenTone(9), 'high');
  assert.equal(tokenTone('x'), 'idle');

  assert.equal(tokenColor('cookies', 'idle'), '#64748b');
  assert.equal(tokenColor('cookies', 'high'), '#fb7185');
  assert.equal(tokenColor('cookies', 'medium'), '#fbbf24');
  assert.equal(tokenColor('cookies', 'low'), '#f59e0b');
  assert.equal(tokenColor('storage', 'low'), '#3b82f6');
  assert.equal(tokenColor('database', 'low'), '#8b5cf6');
  assert.equal(tokenColor('permissions', 'low'), '#10b981');
  assert.equal(tokenColor('unknown', 'low'), '#5bc8e8');
});

test('model: item scopes separate app, known other apps and unknown keys', () => {
  assert.equal(scopeForName('pa:log'), 'app');
  assert.equal(scopeForName('pa_theme', true), 'app');
  assert.equal(scopeForName('pa_theme', false), 'unknown');
  assert.equal(scopeForName('pa:theme', true), 'unknown');
  assert.equal(scopeForName('pf.lang'), 'other');
  assert.equal(scopeForName('pf.soundscape.state'), 'other');
  assert.equal(scopeForName('site_lang'), 'other');
  assert.equal(scopeForName('lang'), 'other');
  assert.equal(scopeForName('index_scroll'), 'other');
  assert.equal(scopeForName('spotify:token'), 'other');
  assert.equal(scopeForName('oes:prefs'), 'other');
  assert.equal(scopeForName('ol:session'), 'other');
  assert.equal(scopeForName('random-key'), 'unknown');
  assert.equal(scopeForName(null), 'unknown');
  assert.equal(scopeLabelKey('app'), 'appOnly');
  assert.equal(scopeLabelKey('other'), 'otherScope');
  assert.equal(scopeLabelKey('unknown'), 'unknownScope');
  assert.equal(scopeLabelKey('weird'), 'unknownScope');
});

test('model: byte formatting and danger phrase validation', () => {
  assert.equal(formatBytes(0), '0 bytes');
  assert.equal(formatBytes(1), '1 byte');
  assert.equal(formatBytes(11), '11 bytes');
  assert.equal(formatBytes(1023), '1023 bytes');
  assert.equal(formatBytes(1024), '1.0 KB');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(1024 * 1024), '1.00 MB');
  assert.equal(formatBytes(-5), '0 bytes');
  assert.equal(formatBytes('x'), '0 bytes');

  assert.equal(dangerPhrase('app'), 'OK');
  assert.equal(dangerPhrase('all'), 'DELETE ALL');
  assert.equal(dangerPhrase(undefined), 'OK');
  assert.equal(validateDangerPhrase('OK', 'app'), true);
  assert.equal(validateDangerPhrase('  OK  ', 'app'), true);
  assert.equal(validateDangerPhrase('ok', 'app'), false);
  assert.equal(validateDangerPhrase('DELETE ALL', 'all'), true);
  assert.equal(validateDangerPhrase('DELETE  ALL', 'all'), false);
  assert.equal(validateDangerPhrase('OK', 'all'), false);
  assert.equal(validateDangerPhrase('DELETE ALL', 'app'), false);
  assert.equal(validateDangerPhrase(null, 'app'), false);
  assert.equal(dangerMessageKey('cookies'), 'clearConfirmCookie');
  assert.equal(dangerMessageKey('localStorage'), 'clearConfirmLs');
  assert.equal(dangerMessageKey('indexedDB'), 'clearConfirmIdb');
  assert.equal(dangerMessageKey('weird'), 'clearConfirmIdb');
});

test('model: log normalization sanitizes malformed entries', () => {
  assert.deepEqual(normalizeLog(null), []);
  assert.deepEqual(normalizeLog('nope'), []);
  const entries = normalizeLog([
    null,
    'bad',
    { time: '2026-12-30T10:00:00.000Z', action: 'cookies', detail: '2 removed', status: 'ok' },
    { time: 'not-a-date', action: 'x'.repeat(60), detail: 'y'.repeat(240), status: 'weird' },
    { action: 'localStorage', detail: 42, status: 'failed' }
  ]);
  assert.equal(entries.length, 3);
  assert.deepEqual(entries[0], { time: '2026-12-30T10:00:00.000Z', action: 'cookies', detail: '2 removed', status: 'ok' });
  assert.equal(entries[1].time, '1970-01-01T00:00:00.000Z');
  assert.equal(entries[1].action.length, 40);
  assert.equal(entries[1].detail.length, 200);
  assert.equal(entries[1].status, 'info');
  assert.equal(entries[2].detail, '');
  assert.equal(entries[2].status, 'failed');
  assert.equal(entries[2].time, '1970-01-01T00:00:00.000Z');
  const many = Array.from({ length: 70 }, (_, i) => ({ action: `a${i}`, detail: '', status: 'ok' }));
  assert.equal(normalizeLog(many).length, MAX_LOG);
  assert.equal(normalizeLog(many)[0].action, 'a0');
});

test('model: summary and keyboard tab mapping', () => {
  assert.deepEqual(summary(null), { score: 100, tone: 'good', surface: 0, tokens: { cookies: 0, storage: 0, database: 0, permissions: 0 } });
  const s = summary(makeSnapshot({
    cookies: { total: 2 }, localStorage: { total: 4 },
    indexedDb: { totalRecords: 5 }, permissions: { notifications: 'granted', geolocation: 'denied' }
  }));
  assert.equal(s.score, 67);
  assert.equal(s.tone, 'warn');
  assert.equal(s.surface, 11);
  assert.deepEqual(s.tokens, { cookies: 2, storage: 4, database: 5, permissions: 1 });
  assert.equal(clamp(120, 0, 100), 100);
  assert.equal(clamp(-1, 0, 100), 0);
  assert.equal(clamp(50, 0, 100), 50);

  assert.equal(tabFromKey('1'), 'details');
  assert.equal(tabFromKey(2), 'controls');
  assert.equal(tabFromKey(3), 'export');
  assert.equal(tabFromKey('4'), 'log');
  assert.equal(tabFromKey('5'), null);
  assert.equal(tabFromKey('r'), null);
});
