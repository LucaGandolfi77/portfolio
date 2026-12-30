import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { applyStatic, detect, dictKeys, getLang, initLang, localeFor, setLang, t } from '../js/i18n.js';
import { ACTIVITIES, COHORTS, EVENTS, STR } from '../js/config.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const html = readFileSync(resolve(APP, 'index.html'), 'utf8');
const uiSource = readFileSync(resolve(APP, 'js/ui.js'), 'utf8');
const mainSource = readFileSync(resolve(APP, 'js/main.js'), 'utf8');
const chartsSource = readFileSync(resolve(APP, 'js/charts.js'), 'utf8');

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

test('i18n: every key used by HTML, UI and charts exists in both dictionaries', () => {
  const { en, it } = dictKeys();
  const enSet = new Set(en);
  const itSet = new Set(it);
  const used = new Set();
  for (const m of html.matchAll(/data-i18n(?:-aria|-title|-placeholder)?="([^"]+)"/g)) used.add(m[1]);
  for (const src of [uiSource, mainSource, chartsSource]) {
    for (const m of src.matchAll(/\bt\('([^']+)'/g)) used.add(m[1]);
  }
  for (const list of [ACTIVITIES, COHORTS, EVENTS]) {
    for (const item of list) {
      assert.ok(item.en && item.it, `bilingual item ${item.id}`);
      assert.ok(item.icon && !/[\u{1F300}-\u{1FAFF}]/u.test(item.icon), `svg icon id for ${item.id}`);
    }
  }
  const descKeys = ['eventNoneDesc', 'eventSnowDesc', 'eventHeatDesc', 'eventHolidayDesc', 'eventGameDayDesc', 'eventBlackoutDesc'];
  const cohortKeys = ['cohortYoungDesc', 'cohortAdultDesc', 'cohortSeniorDesc'];
  const metricKeys = ['happiness', 'traffic', 'energy', 'productivity', 'sleepDebt'];
  for (const k of [...descKeys, ...cohortKeys, ...metricKeys]) used.add(k);
  for (const k of ['state', 'events', 'population', 'density', 'gdp', 'income', 'livePulse', 'dominant', 'metrics', 'live', 'forecast', 'timeline', 'sparkline', 'sectors', 'demography', 'cohortsTitle', 'activity', 'activityRanking', 'compareTitle', 'compareA', 'compareB', 'compareHint', 'scenarioTitle', 'scenarioHint', 'applyScenario', 'tutorial', 'tutorialText', 'modalClose', 'ok', 'cancel', 'close']) used.add(k);
  const missing = [...used].filter((key) => !enSet.has(key) || !itSet.has(key));
  assert.deepEqual(missing, [], `missing translation keys: ${missing.join(', ')}`);
  for (const m of html.matchAll(/data-i18n(?:-aria|-title|-placeholder)?="([^"]+)"/g)) {
    assert.ok(enSet.has(m[1]), `HTML key missing: ${m[1]}`);
  }
  assert.ok(used.size > 75);
});

test('i18n: interpolation, fallback, normalization and locale', () => {
  assert.equal(t('cohortShare', null, 'en'), 'of population');
  assert.equal(t('cohortShare', null, 'it'), 'della popolazione');
  assert.equal(t('missingKey'), 'missingKey');
  assert.equal(t('cancel', null, 'xx'), 'Cancel');
  assert.equal(t('cancel', undefined, 'it'), 'Annulla');
  assert.equal(t('title', null, 'fr'), 'People Simulator 3D');
  assert.equal(t('stepHour', { unused: 1 }, 'it'), '+1 ora');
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
    { dataset: { i18nAria: 'mapAria' }, setAttribute: (k, v) => attrs.set(k, v) },
    { dataset: { i18nTitle: 'reset' }, title: '' },
    { dataset: { i18nPlaceholder: 'searchPlaceholder' }, placeholder: '' }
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
    assert.equal(store.get('pf.people.lang'), 'en');
    assert.equal(nodes[0].textContent, 'People Simulator 3D');
    assert.equal(attrs.get('aria-label'), '3D map of the United States: click a state to explore its day');
    assert.equal(nodes[2].title, 'Reset view');
    assert.equal(nodes[3].placeholder, 'searchPlaceholder');
    setLang('it');
    assert.equal(nodes[0].textContent, 'People Simulator 3D');
    assert.equal(store.get('pf.lang'), 'it');
    assert.equal(attrs.get('aria-label'), 'Mappa 3D degli Stati Uniti: clicca uno stato per esplorare la sua giornata');
    assert.equal(nodes[2].title, 'Reimposta vista');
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
    globalThis.localStorage = { getItem: (k) => (k === 'pf.people.lang' ? 'it' : null) };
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
