import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  dayLabel,
  dayKey,
  dictKeys,
  formatDate,
  formatNumber,
  formatTime,
  getLang,
  gregorianToJalali,
  initLang,
  isRtl,
  t,
  toPersianDigits
} from '../js/i18n.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const read = file => readFileSync(resolve(APP, file), 'utf8');

test('i18n: dizionari EN/IT/FA completi e interpolazione', () => {
  const keys = dictKeys();
  assert.deepEqual(keys.it, keys.en);
  assert.deepEqual(keys.fa, keys.en);
  assert.ok(keys.en.includes('title'));
  assert.ok(keys.en.includes('e2eeTitle'));
  assert.ok(keys.en.includes('rtcTitle'));

  initLang('en');
  assert.equal(getLang(), 'en');
  assert.equal(isRtl(), false);
  assert.equal(t('title'), 'Payamazadi');
  assert.equal(t('roomCreated', { code: 'ABCD' }), 'Room ABCD ready. Share the code or open another tab on this device.');
  assert.equal(t('missingKey'), 'missingKey');

  initLang('it');
  assert.equal(t('roomInvalid'), 'Inserisci un codice stanza di 4–8 lettere o numeri.');
  assert.equal(isRtl(), false);

  initLang('fa');
  assert.equal(getLang(), 'fa');
  assert.equal(isRtl(), true);
  assert.equal(t('title'), 'پیام‌آزادی');
  assert.equal(t('members', { n: 2 }), '2 همتا');

  initLang('xx');
  assert.equal(getLang(), 'en');
  initLang('en');
});

test('i18n: chiavi statiche in index.html e app.js presenti in tutti i dizionari', () => {
  const html = read('index.html');
  const app = read('js/app.js');
  const keys = new Set(dictKeys().en);
  for (const m of html.matchAll(/data-i18n(?:-placeholder|-aria|-title)?="([^"]+)"/g)) {
    assert.ok(keys.has(m[1]), `chiave HTML mancante: ${m[1]}`);
  }
  for (const m of app.matchAll(/\bt\('([a-zA-Z0-9_]+)'/g)) {
    assert.ok(keys.has(m[1]), `chiave app.js mancante: ${m[1]}`);
  }
});

test('calendario Jalali: date note e formattazione persiana', () => {
  assert.deepEqual(gregorianToJalali(2026, 3, 21), { jy: 1405, jm: 1, jd: 1 });
  assert.deepEqual(gregorianToJalali(2024, 3, 20), { jy: 1403, jm: 1, jd: 1 });
  assert.deepEqual(gregorianToJalali(2025, 3, 21), { jy: 1404, jm: 1, jd: 1 });
  assert.deepEqual(gregorianToJalali(2026, 12, 29), { jy: 1405, jm: 10, jd: 8 });
  assert.equal(toPersianDigits('0123456789'), '۰۱۲۳۴۵۶۷۸۹');
  assert.equal(formatNumber(42, 'fa'), '۴۲');
  assert.equal(formatNumber(42, 'en'), '42');
  const ts = new Date(2026, 11, 29, 9, 5).getTime();
  assert.equal(formatTime(ts, 'fa'), '۰۹:۰۵');
  assert.equal(formatDate(new Date(2026, 2, 21), 'fa'), '۱ فروردین ۱۴۰۵');
  assert.equal(formatDate(new Date(2026, 2, 21), 'fa', { short: true }), '۰۱/۰۱/۱۴۰۵');
  assert.match(formatDate(new Date(2026, 2, 21), 'en'), /21 Mar 2026/);
  assert.equal(dayLabel(ts, 'en', ts), 'Today');
  assert.equal(dayLabel(ts - 86400000, 'en', ts), 'Yesterday');
  assert.equal(dayKey(ts), '2026-12-29');
  initLang('fa');
  assert.equal(dayLabel(ts, 'fa', ts), 'امروز');
  initLang('en');
});
