import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRINGS, t, setLang, detectLang } from '../js/strings.js';
test('EN and IT have the same keys and no empty text', () => {
  assert.deepEqual(Object.keys(STRINGS.en).sort(), Object.keys(STRINGS.it).sort());
  for (const l of ['en', 'it']) for (const [k, v] of Object.entries(STRINGS[l])) assert.ok(String(v).length > 0, `${l}.${k}`);
});
test('t() follows the language, fills {vars} and falls back to the key', () => {
  setLang('it'); assert.equal(t('back'), 'Indietro'); assert.equal(t('drill.result', { score: 9, streak: 3 }), '9 punti · serie migliore 3');
  setLang('en'); assert.equal(t('back'), 'Back'); assert.equal(t('nope'), 'nope');
  assert.equal(detectLang({ language: 'it-IT' }), 'it'); assert.equal(detectLang({ language: 'fr' }), 'en');
});
test('every data-i18n key used by the page exists', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const [, k] of html.matchAll(/data-i18n(?:-aria)?="([^"]+)"/g)) assert.ok(STRINGS.en[k], k);
});
