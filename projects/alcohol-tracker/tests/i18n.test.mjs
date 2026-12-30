import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { applyStatic, detectLang, dictKeys, getLang, initLang, localeFor, setLang, t } from '../js/i18n.js';
import { DRINKS, FOODS, DRINK_CATEGORIES } from '../js/drinks.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const html = readFileSync(resolve(APP, 'index.html'), 'utf8');
const app = readFileSync(resolve(APP, 'js/app.js'), 'utf8');
const i18nSource = readFileSync(resolve(APP, 'js/i18n.js'), 'utf8');
const storageSource = readFileSync(resolve(APP, 'js/storage.js'), 'utf8');

test('i18n: IT and EN dictionaries are aligned and non-empty', () => {
  const keys = dictKeys();
  assert.deepEqual(keys.it, keys.en);
  assert.ok(keys.it.length > 220);
  initLang('it');
  for (const key of keys.it) {
    const it = t(key);
    initLang('en');
    const en = t(key);
    assert.ok(typeof it === 'string' && it.length > 0, `empty IT ${key}`);
    assert.ok(typeof en === 'string' && en.length > 0, `empty EN ${key}`);
  }
  initLang('it');
});

test('i18n: interpolation, fallback, normalization and locale', () => {
  assert.equal(t('stageLimit', { limit: '0,5' }, 'it'), 'Limite 0,5 g/L');
  assert.equal(t('stageLimit', { limit: '0.5' }, 'en'), 'Limit 0.5 g/L');
  assert.equal(t('chartSummary', { peak: '0.40', peakTime: 'today 21:00', now: '0.20', limit: '0.5' }, 'en'),
    'Peak 0.40 g/L at today 21:00; now 0.20 g/L; limit 0.5 g/L.');
  assert.equal(t('bannerMissingKey'), 'bannerMissingKey');
  assert.equal(t('cancel', null, 'xx'), 'Annulla');
  assert.equal(localeFor('it'), 'it-IT');
  assert.equal(localeFor('en'), 'en-GB');
  assert.equal(localeFor('fr'), 'it-IT');
  initLang('en-US');
  assert.equal(getLang(), 'en');
  initLang('de');
  assert.equal(getLang(), 'it');
});

test('i18n: setLang persists via pf.lang and updates document when present', () => {
  const store = new Map();
  const previousStorage = globalThis.localStorage;
  const previousDocument = globalThis.document;
  const attrs = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  const fakeNodes = [
    { dataset: { i18n: 'title' }, textContent: '', querySelectorAll: null },
    { dataset: { i18nPlaceholder: 'searchPlaceholder' }, placeholder: '' },
    { dataset: { i18nAria: 'stageAria' }, setAttribute: (k, v) => attrs.set(k, v) },
    { dataset: { i18nTitle: 'headerSettings' }, title: '' }
  ];
  globalThis.document = {
    documentElement: { lang: 'it' },
    querySelectorAll: (selector) => {
      if (selector === '[data-i18n]') return [fakeNodes[0]];
      if (selector === '[data-i18n-placeholder]') return [fakeNodes[1]];
      if (selector === '[data-i18n-aria]') return [fakeNodes[2]];
      if (selector === '[data-i18n-title]') return [fakeNodes[3]];
      return [];
    }
  };
  try {
    setLang('en');
    assert.equal(getLang(), 'en');
    assert.equal(globalThis.document.documentElement.lang, 'en');
    assert.equal(store.get('pf.lang'), 'en');
    assert.equal(store.get('site_lang'), 'en');
    assert.equal(fakeNodes[0].textContent, 'AlcoTracker');
    assert.equal(fakeNodes[1].placeholder, 'Search drink…');
    assert.equal(attrs.get('aria-label'), '3D glass showing the alcohol level');
    assert.equal(fakeNodes[3].title, 'Settings');
    applyStatic(null);
    applyStatic({});
    globalThis.localStorage.setItem('pf.lang', 'it');
    assert.equal(detectLang(), 'it');
    globalThis.localStorage.setItem('pf.lang', 'en');
    assert.equal(detectLang(), 'en');
    globalThis.localStorage.setItem('pf.lang', 'zz');
    assert.ok(['it', 'en'].includes(detectLang()), 'invalid stored language falls back to navigator');
  } finally {
    globalThis.localStorage = previousStorage;
    globalThis.document = previousDocument;
    initLang('it');
  }
});

test('i18n: every static HTML key exists in both dictionaries', () => {
  const keys = new Set(dictKeys().en);
  const used = new Set();
  for (const match of html.matchAll(/data-i18n(?:-placeholder|-aria|-title)?="([^"]+)"/g)) used.add(match[1]);
  for (const key of used) assert.ok(keys.has(key), `missing HTML i18n key: ${key}`);
  assert.ok(used.size > 60);
});

test('i18n: every app t() key, drink, food and category key exists', () => {
  const keys = new Set(dictKeys().en);
  const used = new Set();
  for (const match of app.matchAll(/\bt\('([a-zA-Z0-9_]+)'/g)) used.add(match[1]);
  // Keys built dynamically in app.js.
  for (const key of ['metabSlow', 'metabMedium', 'metabFast', 'errWeight', 'errHeight', 'errAge', 'errMetab', 'stateSober', 'stateSoberNow', 'stateBelow', 'stateAbove', 'stateNeutral']) used.add(key);
  for (const match of app.matchAll(/t\(`metab\$\{[^}]+\}`\)/g)) {
    used.add('metabSlow'); used.add('metabMedium'); used.add('metabFast');
  }
  for (const d of DRINKS) used.add(d.key);
  for (const f of FOODS) used.add(f.key);
  for (const c of DRINK_CATEGORIES) used.add(c.key);
  for (const key of used) assert.ok(keys.has(key), `missing app i18n key: ${key}`);
  // i18n keys used by storage labels.
  const storageKeys = [...storageSource.matchAll(/foodLabelKey|foodForFactor/g)];
  assert.ok(storageKeys.length > 0);
  // No data-i18n key should be missing from IT either.
  const itKeys = new Set(dictKeys().it);
  for (const key of used) assert.ok(itKeys.has(key), `missing IT key: ${key}`);
});

test('i18n: English and Italian copy are actually distinct', () => {
  assert.notEqual(t('settingsTitle', null, 'it'), t('settingsTitle', null, 'en'));
  assert.equal(t('settingsTitle', null, 'it'), 'Impostazioni');
  assert.equal(t('settingsTitle', null, 'en'), 'Settings');
  assert.notEqual(t('underageTitle', null, 'it'), t('underageTitle', null, 'en'));
  assert.match(i18nSource, /underageTitle/);
});
