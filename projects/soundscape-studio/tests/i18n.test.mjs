import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { applyStatic, detect, dictKeys, getLang, initLang, localeFor, setLang, t } from '../js/i18n.js';
import { LAYERS, PRESETS, STR } from '../js/config.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const html = readFileSync(resolve(APP, 'index.html'), 'utf8');
const uiSource = readFileSync(resolve(APP, 'js/ui.js'), 'utf8');
const mainSource = readFileSync(resolve(APP, 'js/main.js'), 'utf8');

test('i18n: EN and IT dictionaries are aligned and non-empty', () => {
  const keys = dictKeys();
  assert.deepEqual(keys.it, keys.en);
  assert.ok(keys.en.length >= 100, `keys ${keys.en.length}`);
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

test('i18n: every key used by HTML, UI and main exists in both languages', () => {
  const { en, it } = dictKeys();
  const enSet = new Set(en);
  const itSet = new Set(it);
  const used = new Set();
  for (const m of html.matchAll(/data-i18n(?:-aria|-title|-placeholder)?="([^"]+)"/g)) used.add(m[1]);
  for (const src of [uiSource, mainSource]) {
    for (const m of src.matchAll(/\bt\('([^']+)'/g)) used.add(m[1]);
  }
  const dynamicKeys = [
    'statusPlaying', 'statusPaused', 'statusStopped', 'statusReady',
    'panLeft', 'panCenter', 'panRight', 'timerReady', 'timerRunning', 'timerPaused', 'timerDone',
    'timerStart', 'timerPause', 'timerResume', 'play', 'pause', 'emptyMixToast', 'mixLimitToast',
    'nameRequired', 'mixSaved', 'mixDeleted', 'mixApplied', 'presetApplied', 'audioUnavailable',
    'timerComplete', 'layerVolume', 'loadPreset', 'deleteMix'
  ];
  for (const k of dynamicKeys) used.add(k);
  const missing = [...used].filter((key) => !enSet.has(key) || !itSet.has(key));
  assert.deepEqual(missing, [], `missing translation keys: ${missing.join(', ')}`);
  for (const m of html.matchAll(/data-i18n(?:-aria|-title|-placeholder)?="([^"]+)"/g)) {
    assert.ok(enSet.has(m[1]), `HTML key missing: ${m[1]}`);
  }
  assert.ok(used.size >= 85);
});

test('i18n: layers and presets carry bilingual names and descriptions', () => {
  for (const layer of LAYERS) {
    for (const field of ['en', 'it', 'descEn', 'descIt']) assert.ok(layer[field] && layer[field].length > 2, `${layer.id}.${field}`);
    assert.ok(layer.icon && !/[\u{1F300}-\u{1FAFF}]/u.test(layer.icon), layer.id);
  }
  for (const preset of PRESETS) {
    for (const field of ['nameEn', 'nameIt', 'descEn', 'descIt']) assert.ok(preset[field] && preset[field].length > 2, `${preset.id}.${field}`);
    assert.ok(preset.icon && !/[\u{1F300}-\u{1FAFF}]/u.test(preset.icon), preset.id);
  }
});

test('i18n: interpolation, fallback, normalization and locale', () => {
  assert.equal(t('activeLayers', { n: 3 }, 'en'), '3 active');
  assert.equal(t('activeLayers', { n: 3 }, 'it'), '3 attivi');
  assert.equal(t('timerMinutes', { n: 25 }, 'en'), '25 min');
  assert.equal(t('toggleLayer', { name: 'Rain' }, 'en'), 'Toggle Rain layer');
  assert.equal(t('forgotKey'), 'forgotKey');
  assert.equal(t('cancel', null, 'xx'), 'Cancel');
  assert.equal(t('cancel', undefined, 'it'), 'Annulla');
  assert.equal(t('title', null, 'fr'), 'Soundscape Studio 3D');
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
  assert.deepEqual(Object.keys(STR.en).sort(), dictKeys().en);
});

test('i18n: setLang persists pf.lang/site_lang/legacy and updates document', () => {
  const store = new Map();
  const prevStorage = globalThis.localStorage;
  const prevDocument = globalThis.document;
  const attrs = new Map();
  const nodes = [
    { dataset: { i18n: 'title' }, textContent: '' },
    { dataset: { i18nAria: 'stageAria' }, setAttribute: (k, v) => attrs.set(k, v) },
    { dataset: { i18nTitle: 'resetView' }, title: '' },
    { dataset: { i18nPlaceholder: 'mixNamePlaceholder' }, placeholder: '' }
  ];
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  globalThis.document = {
    documentElement: { lang: 'en' },
    querySelectorAll: (sel) => {
      if (sel === '[data-i18n]') return [nodes[0]];
      if (sel === '[data-i18n-aria]') return [nodes[1]];
      if (sel === '[data-i18n-title]') return [nodes[2]];
      if (sel === '[data-i18n-placeholder]') return [nodes[3]];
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
    assert.equal(store.get('pf.soundscape.lang'), 'en');
    assert.equal(nodes[0].textContent, 'Soundscape Studio 3D');
    assert.equal(attrs.get('aria-label'), 'Interactive 3D soundscape diorama');
    assert.equal(nodes[2].title, 'Reset view');
    assert.equal(nodes[3].placeholder, 'My quiet evening');
    setLang('it');
    assert.equal(store.get('pf.lang'), 'it');
    assert.equal(attrs.get('aria-label'), 'Diorama sonoro 3D interattivo');
    assert.equal(nodes[2].title, 'Reimposta vista');
    assert.equal(nodes[3].placeholder, 'La mia sera tranquilla');
    applyStatic(null);
    applyStatic({});
    setLang('zz');
    assert.equal(getLang(), 'en');
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
    initLang('en');
  }
});

test('i18n: detect reads pf.lang/site_lang/legacy then navigator', () => {
  const prevStorage = globalThis.localStorage;
  const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  try {
    globalThis.localStorage = { getItem: (k) => (k === 'pf.lang' ? 'it' : null) };
    assert.equal(detect(), 'it');
    globalThis.localStorage = { getItem: (k) => (k === 'pf.soundscape.lang' ? 'it' : null) };
    assert.equal(detect(), 'it');
    globalThis.localStorage = { getItem: () => null };
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'it-CH' }, configurable: true });
    assert.equal(detect(), 'it');
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'fr-FR' }, configurable: true });
    assert.equal(detect(), 'en');
    globalThis.localStorage = { getItem: () => { throw new Error('denied'); } };
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'it-IT' }, configurable: true });
    assert.equal(detect(), 'it');
    delete globalThis.localStorage;
    assert.equal(detect(), 'it');
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
    if (prevNav) Object.defineProperty(globalThis, 'navigator', prevNav);
  }
});
