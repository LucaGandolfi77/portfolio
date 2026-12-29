import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { dictKeys, getLang, initLang, t } from '../js/i18n.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const read = (file) => readFileSync(resolve(APP, file), 'utf8');

test('i18n: dizionari EN/IT completi, interpolazione e fallback', () => {
  const keys = dictKeys();
  assert.deepEqual(keys.it, keys.en, 'le chiavi IT devono combaciare con EN');
  for (const key of [
    'title', 'markBtn', 'countdownNow', 'ringMeta', 'allSlotsDone',
    'slotDone', 'slotNow', 'slotMissed', 'slotUpcoming',
    'statusOk', 'statusEarly', 'statusLate',
    'day0', 'day6', 'weekday0', 'weekday6',
    'settingsSaved', 'backupInvalid', 'backupEmpty', 'setNotifyDenied'
  ]) {
    assert.ok(keys.en.includes(key), `chiave EN mancante: ${key}`);
  }

  initLang('en');
  assert.equal(getLang(), 'en');
  assert.equal(t('title'), 'IQOS Timer');
  assert.equal(t('markBtn'), 'I smoked now');
  assert.equal(t('ringMeta', { n: 3, tol: 10 }), 'Slot 3 · ±10 min');
  assert.equal(t('slotLabel', { n: 2, time: '08:48', state: 'done' }), 'Slot 2 · 08:48 · done');
  assert.equal(t('missingKey'), 'missingKey');

  initLang('it');
  assert.equal(getLang(), 'it');
  assert.equal(t('markBtn'), 'Ho fumato ora');
  assert.equal(t('ringMeta', { n: 3, tol: 10 }), 'Slot 3 · ±10 min');
  assert.equal(t('slotLabel', { n: 2, time: '08:48', state: 'fatto' }), 'Slot 2 · 08:48 · fatto');
  assert.equal(t('registeredLate'), 'Registrato in ritardo');
  assert.equal(t('allSlotsDone'), 'Tutti gli slot di oggi sono già stati registrati.');

  initLang('xx');
  assert.equal(getLang(), 'en');
  assert.equal(t('markBtn'), 'I smoked now');
  initLang('en');
});

test('i18n: tutte le chiavi statiche di index.html e app.js esistono in EN e IT', () => {
  const html = read('index.html');
  const app = read('js/app.js');
  const keys = new Set(dictKeys().en);

  for (const match of html.matchAll(/data-i18n(?:-placeholder|-aria|-title)?="([^"]+)"/g)) {
    assert.ok(keys.has(match[1]), `chiave HTML mancante: ${match[1]}`);
  }
  for (const match of app.matchAll(/\bt\('([a-zA-Z0-9_]+)'/g)) {
    assert.ok(keys.has(match[1]), `chiave app.js mancante: ${match[1]}`);
  }
  // Chiavi composte dinamicamente nell'app.
  for (const key of [
    'slotDone', 'slotNow', 'slotMissed', 'slotUpcoming',
    'statusOk', 'statusEarly', 'statusLate',
    'weekday0', 'weekday1', 'weekday2', 'weekday3', 'weekday4', 'weekday5', 'weekday6',
    'day0', 'day1', 'day2', 'day3', 'day4', 'day5', 'day6',
    'countdownFormat', 'countdownFormatShort', 'stateWaiting', 'stateUrgent', 'stateDue'
  ]) {
    assert.ok(keys.has(key), `chiave dinamica mancante: ${key}`);
  }
  for (const key of ['ringMeta', 'slotRange', 'slotLabel', 'historyRowAria', 'editLead', 'weekAvg', 'weekAvgLabel', 'weekBarAria']) {
    for (const code of ['en', 'it']) {
      initLang(code);
      const rendered = t(key, { n: 1, tol: 10, start: '08:00', end: '00:00', slot: '10:00', time: '10:00', day: 'Monday', state: 'done', status: 'ok' });
      assert.ok(rendered.length > 0 && !rendered.includes('{'), `${key} non interpolato in ${code}`);
    }
  }
  initLang('en');
});
