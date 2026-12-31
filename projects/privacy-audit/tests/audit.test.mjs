import test from 'node:test';
import assert from 'node:assert/strict';

import { Audit } from '../js/audit.js';
import { Actions } from '../js/actions.js';
import { buildReport } from '../js/exporter.js';
import { APP_DB_NAME, LOG_KEY, MAX_LOG } from '../js/model.js';

function createSnapshot() {
  return {
    timestamp: '2026-12-30T10:00:00.000Z',
    origin: 'https://example.test',
    secure: true,
    userAgent: 'TestAgent/1.0',
    cookies: {
      items: [
        { name: 'pa_theme', value: 'dark-secret', prefix: 'app' },
        { name: 'session', value: 'abcdef123456', prefix: 'unknown' },
        { name: 'empty', value: '', prefix: 'unknown' }
      ],
      total: 3,
      note: 'HttpOnly cookies are invisible to JavaScript and are not counted.'
    },
    localStorage: {
      items: [
        { key: 'pa:log', size: 12, prefix: 'app', rawValue: '[]' },
        { key: 'pf.lang', size: 2, prefix: 'other', rawValue: 'en' }
      ],
      total: 2,
      bytes: 14
    },
    indexedDb: {
      dbs: [
        { name: APP_DB_NAME, version: 1, stores: [{ name: 'items', count: 2 }], error: null },
        { name: 'OtherAppDB', version: 3, stores: [{ name: 'records', count: 4 }], error: null }
      ],
      totalDbs: 2,
      totalRecords: 6,
      error: null
    },
    permissions: { notifications: 'default', geolocation: 'denied' },
    pwa: { swSupported: true, swRegistration: true, swControlled: true, standalone: false }
  };
}

function stubLocalStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    get length() { return map.size; },
    key(i) { return [...map.keys()][i] ?? null; },
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
    clear() { map.clear(); }
  };
}

test('audit: scopeOf classifies cookies and localStorage keys, appScoped filters correctly', () => {
  const audit = new Audit();
  assert.equal(audit.scopeOf('pa:log'), 'app');
  assert.equal(audit.scopeOf('pf.lang'), 'other');
  assert.equal(audit.scopeOf('mystery'), 'unknown');
  assert.equal(audit.scopeOf('pa_theme', true), 'app');
  assert.equal(audit.scopeOf('pa_theme'), 'unknown');
  const snap = createSnapshot();
  assert.deepEqual(audit.appScoped(snap), {
    lsKeys: ['pa:log'],
    cookies: ['pa_theme'],
    idbNames: [APP_DB_NAME]
  });
});

test('exporter: JSON report redacts values by default and includes score summary', () => {
  const snap = createSnapshot();
  const json = buildReport(snap);
  assert.equal(typeof json, 'string');
  const report = JSON.parse(json);
  assert.equal(report.generatedAt, snap.timestamp);
  assert.equal(report.origin, 'https://example.test');
  assert.equal(report.secureContext, true);
  assert.equal(report.userAgent, 'TestAgent/1.0');
  assert.deepEqual(report.summary, {
    readableCookies: 3,
    localStorageKeys: 2,
    localStorageBytes: 14,
    indexedDbDatabases: 2,
    indexedDbRecords: 6,
    notifications: 'default',
    privacyScore: 67,
    privacyTone: 'warn',
    readableSurface: 11
  });
  assert.deepEqual(report.cookies, [
    { name: 'pa_theme', value: '•••••••••••', scope: 'app' },
    { name: 'session', value: '••••••••••••', scope: 'unknown' },
    { name: 'empty', value: '••••', scope: 'unknown' }
  ]);
  assert.deepEqual(report.localStorage, [
    { key: 'pa:log', size: 12, value: '••••', scope: 'app' },
    { key: 'pf.lang', size: 2, value: '••••', scope: 'other' }
  ]);
  assert.equal(JSON.stringify(report).includes('dark-secret'), false);
  assert.equal(JSON.stringify(report).includes('abcdef123456'), false);
  assert.equal(report.notes.length, 3);
  assert.match(report.notes[2], /redacted by default/i);
  assert.equal(report.indexedDb.length, 2);
  assert.deepEqual(report.permissions, snap.permissions);
  assert.deepEqual(report.pwa, snap.pwa);
});

test('exporter: includeValues exposes raw values and marks the report', () => {
  const snap = createSnapshot();
  const report = JSON.parse(buildReport(snap, { includeValues: true, format: 'json' }));
  assert.equal(report.cookies[0].value, 'dark-secret');
  assert.equal(report.cookies[1].value, 'abcdef123456');
  assert.equal(report.cookies[2].value, '');
  assert.equal(report.localStorage[0].value, '[]');
  assert.equal(report.localStorage[1].value, 'en');
  assert.match(report.notes.join(' '), /included intentionally/i);
  // Unknown format falls back to JSON.
  assert.equal(buildReport(snap, { format: 'weird' }), buildReport(snap, { format: 'json' }));
});

test('exporter: TXT report is readable, redacted and includes the score', () => {
  const snap = createSnapshot();
  const txt = buildReport(snap, { format: 'txt' });
  assert.match(txt, /^PRIVACY AUDIT REPORT/);
  assert.match(txt, /Generated: 2026-12-30T10:00:00\.000Z/);
  assert.match(txt, /Origin: https:\/\/example\.test/);
  assert.match(txt, /Readable cookies: 3/);
  assert.match(txt, /localStorage keys: 2 \(14 bytes\)/);
  assert.match(txt, /IndexedDB databases: 2/);
  assert.match(txt, /IndexedDB records: 6/);
  assert.match(txt, /Notifications: default/);
  assert.match(txt, /Privacy score: 67 \(warn\)/);
  assert.match(txt, /pa_theme = ••••••••••• \[app\]/);
  assert.match(txt, /pf\.lang \(2 bytes\) = •••• \[other\]/);
  assert.match(txt, /PrivacyAuditDB v1/);
  assert.match(txt, /items: 2 records/);
  assert.equal(txt.includes('dark-secret'), false);
  const raw = buildReport(snap, { format: 'txt', includeValues: true });
  assert.match(raw, /pa_theme = dark-secret \[app\]/);
  assert.match(raw, /pf\.lang \(2 bytes\) = en \[other\]/);
});

test('actions: log keeps the newest entries capped at MAX_LOG and notifies listener', () => {
  const store = stubLocalStorage();
  const prev = globalThis.localStorage;
  globalThis.localStorage = store;
  try {
    const seen = [];
    const actions = new Actions((list) => seen.push(list));
    assert.deepEqual(actions.loadLog(), []);
    for (let i = 0; i < MAX_LOG + 6; i += 1) actions.log('scan', `entry ${i}`);
    const list = actions.loadLog();
    assert.equal(list.length, MAX_LOG);
    assert.equal(list[0].detail, `entry ${MAX_LOG + 5}`);
    assert.equal(list[0].status, 'ok');
    assert.equal(JSON.parse(store.map.get(LOG_KEY)).length, MAX_LOG);
    assert.equal(seen.length, MAX_LOG + 6);
    assert.equal(seen.at(-1).length, MAX_LOG);
    actions.clearLog();
    assert.equal(store.map.has(LOG_KEY), false);
    assert.deepEqual(actions.loadLog(), []);
    assert.deepEqual(seen.at(-1), []);
    store.map.set(LOG_KEY, '{broken');
    assert.deepEqual(actions.loadLog(), []);
  } finally {
    if (prev === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prev;
  }
});

test('actions: app-scope localStorage cleanup keeps other apps, all-scope wipes everything', () => {
  const store = stubLocalStorage({
    'pa:log': '[]',
    'pa:theme': 'dark',
    'pf.lang': 'en',
    'pf.theme': 'light',
    'random': 'x'
  });
  const prev = globalThis.localStorage;
  globalThis.localStorage = store;
  try {
    const actions = new Actions();
    const snap = createSnapshot();
    snap.localStorage.items = [...store.map.keys()].map((key) => ({
      key, size: 1, prefix: key.startsWith('pa:') ? 'app' : key.startsWith('pf.') ? 'other' : 'unknown'
    }));
    const appEntry = actions.clearLocalStorage('app', snap);
    assert.equal(appEntry.action, 'localStorage');
    assert.equal(appEntry.status, 'ok');
    assert.match(appEntry.detail, /2 app keys removed/);
    assert.equal(store.map.has('pa:theme'), false);
    assert.equal(store.map.has('pf.lang'), true);
    assert.equal(store.map.has('random'), true);
    assert.ok(store.map.has(LOG_KEY));

    const allEntry = actions.clearLocalStorage('all', snap);
    assert.equal(allEntry.action, 'localStorage');
    assert.equal(allEntry.status, 'ok');
    assert.deepEqual([...store.map.keys()], [LOG_KEY]);

    // Empty app scope still logs an "empty" status.
    store.map.clear();
    const emptyEntry = actions.clearLocalStorage('app', { localStorage: { items: [] } });
    assert.equal(emptyEntry.status, 'empty');
  } finally {
    if (prev === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prev;
  }
});

test('actions: cookie cleanup deletes only selected readable cookies across paths', () => {
  const writes = [];
  const prevDoc = globalThis.document;
  const prevLoc = globalThis.location;
  globalThis.document = {};
  Object.defineProperty(globalThis.document, 'cookie', {
    get: () => '',
    set: (value) => writes.push(value)
  });
  globalThis.location = { pathname: '/projects/privacy-audit/index.html' };
  try {
    const actions = new Actions();
    const snap = createSnapshot();
    const appEntry = actions.clearCookies('app', snap);
    assert.equal(appEntry.status, 'ok');
    assert.match(appEntry.detail, /1 app cookies/);
    assert.ok(writes.length > 0);
    assert.ok(writes.every((w) => w.startsWith('pa_theme=;')));
    assert.ok(writes.some((w) => w.includes('path=/projects/privacy-audit/index.html')));
    assert.ok(writes.some((w) => w.includes('path=/')));
    assert.ok(writes.every((w) => w.includes('expires=Thu, 01 Jan 1970 00:00:00 GMT')));

    writes.length = 0;
    const allEntry = actions.clearCookies('all', snap);
    assert.equal(allEntry.status, 'ok');
    assert.match(allEntry.detail, /3 readable cookies/);
    assert.ok(writes.some((w) => w.startsWith('session=;')));
    assert.ok(writes.some((w) => w.startsWith('empty=;')));

    const none = actions.clearCookies('app', { cookies: { items: [] } });
    assert.equal(none.status, 'empty');
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
    if (prevLoc === undefined) delete globalThis.location;
    else globalThis.location = prevLoc;
  }
});

test('actions: IndexedDB cleanup respects app scope, all scope and failure reporting', async () => {
  const prev = globalThis.indexedDB;
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = stubLocalStorage();
  try {
    const deleted = [];
    let failNames = new Set();
    globalThis.indexedDB = {
      deleteDatabase(name) {
        deleted.push(name);
        const req = {};
        queueMicrotask(() => {
          if (failNames.has(name)) req.onerror && req.onerror();
          else req.onsuccess && req.onsuccess();
        });
        return req;
      }
    };
    const actions = new Actions();
    const snap = createSnapshot();
    const appEntry = await actions.clearIndexedDb('app', snap);
    assert.deepEqual(deleted, [APP_DB_NAME]);
    assert.equal(appEntry.action, 'indexedDB');
    assert.equal(appEntry.status, 'ok');
    assert.match(appEntry.detail, /1\/1 databases deleted \(app\)/);

    deleted.length = 0;
    const allEntry = await actions.clearIndexedDb('all', snap);
    assert.deepEqual(deleted.sort(), ['OtherAppDB', APP_DB_NAME].sort());
    assert.equal(allEntry.status, 'ok');
    assert.match(allEntry.detail, /2\/2 databases deleted \(all\)/);

    deleted.length = 0;
    failNames = new Set(['OtherAppDB', APP_DB_NAME]);
    const failed = await actions.clearIndexedDb('all', snap);
    assert.equal(failed.status, 'failed');
    assert.match(failed.detail, /0\/2/);

    deleted.length = 0;
    failNames = new Set();
    const empty = await actions.clearIndexedDb('all', { indexedDb: { dbs: [] } });
    assert.equal(empty.status, 'failed');
    assert.match(empty.detail, /0\/0/);
  } finally {
    if (prev === undefined) delete globalThis.indexedDB;
    else globalThis.indexedDB = prev;
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
  }
});

test('actions: notification guidance is logged as info and clearLog empties the log', () => {
  const prev = globalThis.localStorage;
  globalThis.localStorage = stubLocalStorage();
  try {
    const actions = new Actions();
    const entry = actions.notificationGuidance();
    assert.equal(entry.action, 'notifications');
    assert.equal(entry.status, 'info');
    assert.equal(actions.loadLog().length, 1);
    actions.clearLog();
    assert.equal(actions.loadLog().length, 0);
  } finally {
    if (prev === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prev;
  }
});
