import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { dictKeys, initLang, getLang, t } from '../js/i18n.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const read = (file) => readFileSync(resolve(APP, file), 'utf8');

test('i18n: dizionari EN/IT completi e interpolazione', () => {
  const keys = dictKeys();
  assert.deepEqual(keys.it, keys.en, 'le chiavi IT devono combaciare con EN');
  assert.ok(keys.en.includes('title'));
  assert.ok(keys.en.includes('exportTitle'));
  assert.ok(keys.en.includes('deleteTrackConfirm'));

  initLang('en');
  assert.equal(getLang(), 'en');
  assert.equal(t('title'), 'Audio Editor');
  assert.equal(t('statusSummary', { tracks: 2, clips: 3, duration: '00:02.000' }), '2 tracks · 3 clips · 00:02.000');
  assert.equal(t('deleteTrackConfirm', { name: 'Voce' }), 'Delete track "Voce" and its clips?');
  assert.equal(t('missingKey'), 'missingKey');

  initLang('it');
  assert.equal(getLang(), 'it');
  assert.equal(t('exportTitle'), 'Esporta audio');
  assert.equal(t('statusSummary', { tracks: 1, clips: 1, duration: '00:01.000' }), '1 tracce · 1 clip · 00:01.000');
  initLang('xx');
  assert.equal(getLang(), 'en');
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
  // Nessun testo italiano hardcoded nei messaggi dinamici principali
  assert.match(app, /t\('importedOne'\)/);
  assert.match(app, /t\('exportFailed'/);
});
