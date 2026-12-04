import test from 'node:test';
import assert from 'node:assert/strict';
import { STRINGS, t, setLang, detectLang } from '../js/strings.js';
test('EN and IT have the same keys and no empty text', () => {
  assert.deepEqual(Object.keys(STRINGS.en).sort(), Object.keys(STRINGS.it).sort());
  for (const l of ['en', 'it']) for (const [k, v] of Object.entries(STRINGS[l])) assert.ok(String(v).length > 0, `${l}.${k}`);
});
test('t() follows the language and falls back to the key', () => {
  setLang('it'); assert.equal(t('play'), 'Gioca'); setLang('en'); assert.equal(t('play'), 'Play'); assert.equal(t('nope'), 'nope');
  assert.equal(detectLang({ language: 'it-IT' }), 'it'); assert.equal(detectLang({ language: 'fr' }), 'en');
});
