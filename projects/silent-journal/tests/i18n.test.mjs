import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { applyStatic, detect, dictKeys, getLang, initLang, localeFor, setLang, t } from '../js/i18n.js';
import { STR } from '../js/config.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const read = (file) => readFileSync(resolve(APP, file), 'utf8');
const html = read('index.html');
const uiSource = read('js/ui.js');
const mainSource = read('js/main.js');

const DYNAMIC_KEYS = [
  'stageStateSetup', 'stageStateLocked', 'stageStateUnlocked',
  'vaultTitleSetup', 'vaultTitleLocked', 'vaultTitleUnlocked',
  'vaultDescSetup', 'vaultDescLocked', 'vaultDescUnlocked',
  'badgeSetup', 'badgeLocked', 'badgeUnlocked',
  'authSetupLabel', 'authUnlockLabel', 'passPlaceholderSetup', 'passPlaceholderUnlock', 'confirmPlaceholder',
  'createVault', 'unlockJournal', 'setupHint', 'forgotHint',
  'topLockLock', 'topLockUnlock', 'showPass', 'hidePass',
  'statAes', 'statPbkdf', 'statLocal',
  'saveEntry', 'updateEntry', 'clearEditor', 'cancelEdit',
  'saveStatusLocked', 'saveStatusIdle', 'saveStatusEmpty', 'saveStatusSaved', 'saveStatusUpdated', 'saveStatusCleared',
  'entrySaveError', 'entrySaved', 'entryUpdated', 'entryDeleted',
  'entriesCount', 'entriesCountOne', 'readEntry', 'editEntry', 'deleteEntry',
  'securityUnlockBtn', 'securityLockBtn', 'badgeLocked', 'badgeUnlocked',
  'vaultCreated', 'vaultUnlocked', 'vaultLocked', 'decryptWarn',
  'errPassShort', 'errPassMismatch', 'errWrongPass', 'errCrypto', 'errGeneric'
];

test('i18n: EN and IT dictionaries are aligned and non-empty', () => {
  const keys = dictKeys();
  assert.deepEqual(keys.it, keys.en);
  assert.ok(keys.en.length >= 160, `keys ${keys.en.length}`);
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
    for (const m of src.matchAll(/\bt\("([^"]+)"/g)) used.add(m[1]);
  }
  for (const key of DYNAMIC_KEYS) used.add(key);
  const missing = [...used].filter((key) => !enSet.has(key) || !itSet.has(key));
  assert.deepEqual(missing, [], `missing translation keys: ${missing.join(', ')}`);
  for (const m of html.matchAll(/data-i18n(?:-aria|-title|-placeholder)?="([^"]+)"/g)) {
    assert.ok(enSet.has(m[1]), `HTML key missing: ${m[1]}`);
  }
  assert.ok(used.size >= 150, `used keys ${used.size}`);
  // User content must never be interpolated with HTML.
  assert.doesNotMatch(uiSource, /innerHTML\s*=\s*[^`'"]*\$\{/);
});

test('i18n: interpolation, fallback, normalization and locale', () => {
  assert.equal(t('title', null, 'en'), 'Silent Journal 3D');
  assert.equal(t('charCount', { n: 5 }, 'en'), '5 characters');
  assert.equal(t('charCount', { n: 5 }, 'it'), '5 caratteri');
  assert.equal(t('entriesCount', { n: 3 }, 'en'), '3 entries');
  assert.equal(t('entriesCountOne', { n: 1 }, 'it'), '1 voce');
  assert.equal(t('decryptWarn', { n: 2 }, 'en'), '2 entries could not be decrypted and were skipped.');
  assert.equal(t('deleteText', { title: 'Note' }, 'it'), '“Note” verrà rimossa definitivamente da questo dispositivo. L’operazione non si può annullare.');
  assert.equal(t('missingKey'), 'missingKey');
  assert.equal(t('cancel', null, 'xx'), 'Cancel');
  assert.equal(t('cancel', undefined, 'it'), 'Annulla');
  assert.equal(t('title', null, 'fr'), 'Silent Journal 3D');
  assert.equal(localeFor('it'), 'it-IT');
  assert.equal(localeFor('en'), 'en-GB');
  assert.equal(localeFor('fr'), 'en-GB');
  assert.equal(localeFor('it-IT'), 'it-IT');
  initLang('en-US');
  assert.equal(getLang(), 'en');
  initLang('it-IT');
  assert.equal(getLang(), 'it');
  initLang('de');
  assert.equal(getLang(), 'en');
  initLang('en');
  assert.deepEqual(Object.keys(STR.en).sort(), dictKeys().en);
});

test('i18n: setLang persists pf.lang/site_lang and updates static nodes', () => {
  const store = new Map();
  const prevStorage = globalThis.localStorage;
  const prevDocument = globalThis.document;
  const attrs = new Map();
  const nodes = [
    { dataset: { i18n: 'title' }, textContent: '' },
    { dataset: { i18nAria: 'stageAria' }, setAttribute: (k, v) => attrs.set(k, v) },
    { dataset: { i18nTitle: 'resetView' }, title: '' },
    { dataset: { i18nPlaceholder: 'titlePlaceholder' }, placeholder: '' }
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
    assert.equal(nodes[0].textContent, 'Silent Journal 3D');
    assert.equal(attrs.get('aria-label'), 'Interactive 3D encrypted journal vault');
    assert.equal(nodes[2].title, 'Reset view');
    assert.equal(nodes[3].placeholder, 'Give this entry a title…');
    setLang('it');
    assert.equal(store.get('pf.lang'), 'it');
    assert.equal(attrs.get('aria-label'), 'Caveau diario cifrato 3D interattivo');
    assert.equal(nodes[2].title, 'Reimposta vista');
    assert.equal(nodes[3].placeholder, 'Dai un titolo a questa voce…');
    applyStatic(null);
    applyStatic({});
    setLang('zz');
    assert.equal(getLang(), 'en');
    assert.equal(store.get('pf.lang'), 'en');
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
    initLang('en');
  }
});

test('i18n: detect reads pf.lang/site_lang/lang then navigator', () => {
  const prevStorage = globalThis.localStorage;
  const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  try {
    globalThis.localStorage = { getItem: (k) => (k === 'pf.lang' ? 'it' : null) };
    assert.equal(detect(), 'it');
    globalThis.localStorage = { getItem: (k) => (k === 'site_lang' ? 'it' : null) };
    assert.equal(detect(), 'it');
    globalThis.localStorage = { getItem: (k) => (k === 'lang' ? 'it' : null) };
    assert.equal(detect(), 'it');
    globalThis.localStorage = { getItem: (k) => (k === 'pf.lang' ? 'fr' : null) };
    Object.defineProperty(globalThis, 'navigator', { value: { language: 'it-CH' }, configurable: true });
    assert.equal(detect(), 'it');
    globalThis.localStorage = { getItem: () => null };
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
