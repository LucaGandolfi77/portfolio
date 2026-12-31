import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { dictKeys, getLang, initLang, localeFor, t } from '../js/i18n.js';
import { PROFILES } from '../js/profiles.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const read = (file) => readFileSync(resolve(APP, file), 'utf8');

test('i18n: dizionari EN/IT completi, interpolazione e locale', () => {
  const keys = dictKeys();
  assert.deepEqual(keys.it, keys.en, 'le chiavi IT devono combaciare con EN');

  initLang('en');
  assert.equal(getLang(), 'en');
  assert.equal(localeFor(), 'en-US');
  assert.equal(t('title'), 'WebLinux');
  assert.equal(t('bootButton', { name: 'Linux 6.8' }), 'Boot Linux 6.8');
  assert.equal(t('ramHint', { min: 128, max: 512 }), 'Allowed range 128–512 MB');
  assert.equal(t('loadingTitle', { name: 'KolibriOS' }), 'Preparing KolibriOS');
  assert.equal(t('customFileSelected', { name: 'alpine.iso' }), 'File: alpine.iso');
  assert.equal(t('errorConfig', { message: 'boom' }), 'Could not start the emulator: boom');
  assert.equal(t('missingKey'), 'missingKey');

  initLang('it');
  assert.equal(getLang(), 'it');
  assert.equal(localeFor(), 'it-IT');
  assert.equal(t('bootTitle'), 'Scegli il tuo kernel');
  assert.equal(t('bootButton', { name: 'FreeDOS 7.22' }), 'Avvia FreeDOS 7.22');
  assert.equal(t('ramHint', { min: 32, max: 64 }), 'Intervallo consentito 32–64 MB');
  assert.equal(t('profileDevFeat1'), 'Shell BusyBox + scripting Lua 5.4');
  assert.equal(t('errorConfig', { message: 'boom' }), 'Impossibile avviare l’emulatore: boom');
  assert.equal(t('errorAborted'), 'Avvio annullato.');

  initLang('xx');
  assert.equal(getLang(), 'en');
  assert.equal(localeFor('xx'), 'en-US');
  initLang('it');
});

test('i18n: chiavi statiche, dinamiche e profili presenti in EN e IT', () => {
  const html = read('index.html');
  const app = read('js/app.js');
  const keys = new Set(dictKeys().en);

  for (const match of html.matchAll(/data-i18n(?:-placeholder|-aria|-title)?="([^"]+)"/g)) {
    assert.ok(keys.has(match[1]), `chiave HTML mancante: ${match[1]}`);
  }
  for (const match of app.matchAll(/\bt\('([a-zA-Z0-9_]+)'/g)) {
    assert.ok(keys.has(match[1]), `chiave app.js mancante: ${match[1]}`);
  }
  for (const profile of PROFILES) {
    assert.ok(keys.has(profile.descKey), `descrizione mancante: ${profile.descKey}`);
    assert.ok(keys.has(profile.badge), `badge mancante: ${profile.badge}`);
    if (profile.nameKey) assert.ok(keys.has(profile.nameKey), `nome mancante: ${profile.nameKey}`);
    for (const key of profile.featureKeys) {
      assert.ok(keys.has(key), `feature mancante: ${key}`);
    }
  }
  const dynamic = [
    'displayShortSerial', 'displayShortVga',
    'showVga', 'showTerminal',
    'statusLoading', 'statusBooting', 'statusReady', 'statusError',
    'errorTitle', 'errorDownload', 'errorHash', 'errorNetwork', 'errorConfig',
    'errorUnsupported', 'errorCustomMissing', 'errorCustomBoth', 'errorCustomUrl',
    'errorTooLarge', 'errorTooSmall', 'errorAborted',
    'stageImage', 'stageVerify', 'stageEngine', 'stageBoot', 'stageReady'
  ];
  for (const key of dynamic) assert.ok(keys.has(key), `chiave dinamica mancante: ${key}`);
});
