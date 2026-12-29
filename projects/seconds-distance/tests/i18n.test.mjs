import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { dictKeys, getLang, initLang, localeFor, t } from '../js/i18n.js';
import { FUN_IDS, PLANETS } from '../js/time-logic.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const read = (file) => readFileSync(resolve(APP, file), 'utf8');

test('i18n: dizionari EN/IT completi, interpolazione e locale', () => {
  const keys = dictKeys();
  assert.deepEqual(keys.it, keys.en, 'le chiavi IT devono combaciare con EN');

  initLang('en');
  assert.equal(getLang(), 'en');
  assert.equal(localeFor(), 'en-US');
  assert.equal(t('title'), 'Seconds Distance');
  assert.equal(t('liveBtn'), 'Live from now');
  assert.equal(t('whenLive', { end: 'Fri, Jan 1' }), 'Now → Fri, Jan 1');
  assert.equal(t('whenRange', { start: 'A', end: 'B' }), 'A → B');
  assert.equal(t('planetNote', { mars: 'Mars', marsDays: '686.98', pluto: 'Pluto', plutoDays: '90,560' }),
    'One Mars year ≈ 686.98 Earth days (and one Pluto year ≈ 90,560).');
  assert.equal(t('toastNewYear', { year: 2027 }), 'Countdown to 2027');
  assert.equal(t('missingKey'), 'missingKey');

  initLang('it');
  assert.equal(getLang(), 'it');
  assert.equal(localeFor(), 'it-IT');
  assert.equal(t('liveBtn'), 'Live da adesso');
  assert.equal(t('whenLive', { end: 'Ora' }), 'Ora → Ora');
  assert.equal(t('momentsTitle'), 'Due momenti');
  assert.equal(t('presetEndNy'), 'Capodanno');
  assert.equal(t('planet_earth'), 'Terra');
  assert.equal(t('fun_heartbeats'), 'Battiti del cuore');
  assert.equal(t('u_week_many'), 'settimane');
  assert.equal(t('toastSwapped'), 'Momenti invertiti');

  initLang('xx');
  assert.equal(getLang(), 'en');
  assert.equal(localeFor('xx'), 'en-US');
  initLang('en');
});

test('i18n: chiavi statiche di index.html e dinamiche presenti in EN e IT', () => {
  const html = read('index.html');
  const app = read('js/app.js');
  const keys = new Set(dictKeys().en);

  for (const match of html.matchAll(/data-i18n(?:-placeholder|-aria|-title)?="([^"]+)"/g)) {
    assert.ok(keys.has(match[1]), `chiave HTML mancante: ${match[1]}`);
  }
  for (const match of app.matchAll(/\bt\('([a-zA-Z0-9_]+)'/g)) {
    assert.ok(keys.has(match[1]), `chiave app.js mancante: ${match[1]}`);
  }

  const dynamic = [
    'signCountdown', 'signBetween', 'signPassed', 'signPast',
    'brkYears', 'brkMonths', 'brkDays', 'brkHours', 'brkMinutes', 'brkSeconds',
    'abbrY', 'abbrMo', 'abbrD', 'abbrH', 'abbrM', 'abbrS',
    'planetYearShort', 'unitKm'
  ];
  for (const unit of ['second', 'minute', 'hour', 'day', 'week', 'year', 'month']) {
    dynamic.push(`u_${unit}_one`, `u_${unit}_many`);
  }
  for (const planet of PLANETS) dynamic.push(`planet_${planet.id}`);
  for (const fun of FUN_IDS) dynamic.push(`fun_${fun}`);
  for (const key of dynamic) {
    assert.ok(keys.has(key), `chiave dinamica mancante: ${key}`);
  }
});
