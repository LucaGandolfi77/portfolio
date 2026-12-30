import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { applyStatic, detectLang, dictKeys, getLang, initLang, localeFor, setLang, t } from '../js/i18n.js';
import { STITCHES } from '../js/stitches.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const html = readFileSync(resolve(APP, 'index.html'), 'utf8');
const app = readFileSync(resolve(APP, 'js/app.js'), 'utf8');

test('i18n: EN and IT dictionaries are aligned and non-empty', () => {
  const keys = dictKeys();
  assert.deepEqual(keys.it, keys.en);
  assert.equal(keys.en.length, 197);
  assert.ok(keys.en.includes('title'));
  assert.ok(keys.en.includes('stepMagic3Desc'));
  for (const key of keys.en) {
    initLang('en');
    const en = t(key);
    initLang('it');
    const it = t(key);
    assert.ok(typeof en === 'string' && en.length > 0, `empty EN ${key}`);
    assert.ok(typeof it === 'string' && it.length > 0, `empty IT ${key}`);
    assert.doesNotMatch(en, /\bundefined\b|\bnull\b/, `bad EN ${key}`);
    assert.doesNotMatch(it, /\bundefined\b|\bnull\b/, `bad IT ${key}`);
  }
  initLang('en');
});

test('i18n: every key used by HTML, app and stitch catalogue exists in both languages', () => {
  const { en, it } = dictKeys();
  const enSet = new Set(en);
  const itSet = new Set(it);
  const used = new Set();
  for (const m of html.matchAll(/data-i18n(?:-aria|-title|-placeholder)?="([^"]+)"/g)) used.add(m[1]);
  for (const m of app.matchAll(/\bt\('([^']+)'/g)) used.add(m[1]);
  for (const m of app.matchAll(/'(?:titleKey|descKey|key|subKey|tipKey|mistakeKey)'\s*:\s*'([^']+)'/g)) used.add(m[1]);
  for (const stitch of STITCHES) {
    for (const key of [stitch.key, stitch.usKey, stitch.ukKey, stitch.tipKey, stitch.mistakeKey]) used.add(key);
    for (const step of stitch.steps) {
      used.add(step.titleKey);
      used.add(step.descKey);
    }
  }
  const missing = [...used].filter((key) => !enSet.has(key) || !itSet.has(key));
  assert.deepEqual(missing, [], `missing translation keys: ${missing.join(', ')}`);
  assert.ok(used.size >= 150);

  // All HTML static keys are in the English dictionary.
  for (const m of html.matchAll(/data-i18n(?:-aria|-title|-placeholder)?="([^"]+)"/g)) {
    assert.ok(enSet.has(m[1]), `HTML key missing: ${m[1]}`);
  }
});

test('i18n: interpolation, fallback, normalization and locale', () => {
  assert.equal(t('stepLabel', { n: 2, total: 4 }, 'en'), 'Step 2/4');
  assert.equal(t('stepLabel', { n: 2, total: 4 }, 'it'), 'Step 2/4');
  assert.equal(t('mastery', { done: 3, total: 7 }, 'en'), '3/7 mastered');
  assert.equal(t('mastery', { done: 3, total: 7 }, 'it'), '3/7 completati');
  assert.equal(t('goStepAria', { n: 1, title: 'Make a loop' }, 'en'), 'Go to step 1: Make a loop');
  assert.equal(t('previewAlt', { name: 'Catena' }, 'it'), 'Anteprima 3D di Catena');
  assert.equal(t('missingKey'), 'missingKey');
  assert.equal(t('cancel', null, 'xx'), 'Cancel');
  assert.equal(t('cancel', undefined, 'it'), 'Annulla');
  assert.equal(t('title', null, 'fr'), 'Crochet Studio 3D');
  assert.equal(t('unknownKey', { a: 1 }, 'en'), 'unknownKey');
  assert.equal(localeFor('it'), 'it-IT');
  assert.equal(localeFor('en'), 'en-GB');
  assert.equal(localeFor('fr'), 'en-GB');
  initLang('en-US');
  assert.equal(getLang(), 'en');
  initLang('it-IT');
  assert.equal(getLang(), 'it');
  initLang('de');
  assert.equal(getLang(), 'en');
  initLang('en');
});

test('i18n: initLang and setLang update document lang and storage', () => {
  const store = new Map();
  const previousStorage = globalThis.localStorage;
  const previousDocument = globalThis.document;
  const attrs = new Map();
  const fakeNodes = [
    { dataset: { i18n: 'title' }, textContent: '' },
    { dataset: { i18nPlaceholder: 'searchPlaceholder' }, placeholder: '' },
    { dataset: { i18nAria: 'stageAria' }, setAttribute: (k, v) => attrs.set(k, v) },
    { dataset: { i18nTitle: 'settingsTitle' }, title: '' }
  ];
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  globalThis.document = {
    documentElement: { lang: 'en' },
    querySelectorAll: (selector) => {
      if (selector === '[data-i18n]') return [fakeNodes[0]];
      if (selector === '[data-i18n-placeholder]') return [fakeNodes[1]];
      if (selector === '[data-i18n-aria]') return [fakeNodes[2]];
      if (selector === '[data-i18n-title]') return [fakeNodes[3]];
      return [];
    }
  };
  try {
    initLang('it');
    assert.equal(getLang(), 'it');
    assert.equal(globalThis.document.documentElement.lang, 'it');
    assert.equal(store.get('pf.lang'), undefined);
    setLang('en');
    assert.equal(getLang(), 'en');
    assert.equal(globalThis.document.documentElement.lang, 'en');
    assert.equal(store.get('pf.lang'), 'en');
    assert.equal(store.get('site_lang'), 'en');
    assert.equal(fakeNodes[0].textContent, 'Crochet Studio 3D');
    assert.equal(attrs.get('aria-label'), '3D crochet stitch demonstration');
    assert.equal(fakeNodes[3].title, 'Settings');
    assert.equal(fakeNodes[1].placeholder, 'searchPlaceholder');
    setLang('it');
    assert.equal(fakeNodes[0].textContent, 'Crochet Studio 3D');
    assert.equal(store.get('pf.lang'), 'it');
    // applyStatic handles missing roots defensively.
    applyStatic(null);
    applyStatic({});
    // Unknown language normalizes to English.
    setLang('zz');
    assert.equal(getLang(), 'en');
  } finally {
    if (previousStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previousStorage;
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
    initLang('en');
  }
});

test('i18n: detectLang reads storage then navigator with English fallback', () => {
  const prevStorage = globalThis.localStorage;
  const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  try {
    globalThis.localStorage = { getItem: (k) => (k === 'pf.lang' ? 'it' : null) };
    assert.equal(detectLang(), 'it');
    globalThis.localStorage = { getItem: () => null };
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'it-CH' }, configurable: true });
    assert.equal(detectLang(), 'it');
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'fr-FR' }, configurable: true });
    assert.equal(detectLang(), 'en');
    globalThis.localStorage = { getItem: () => { throw new Error('denied'); } };
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'it-IT' }, configurable: true });
    assert.equal(detectLang(), 'it');
    globalThis.localStorage = undefined;
    assert.equal(detectLang(), 'it');
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
    if (prevNav) Object.defineProperty(globalThis, 'navigator', prevNav);
  }
});
