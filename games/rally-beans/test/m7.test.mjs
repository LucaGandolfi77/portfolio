import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { S, setLang, getLang, say, oppName, oppBlurb } from '../js/strings.js';
import { OPPONENT_ORDER } from '../js/ai.js';
import { STAGES } from '../js/tour.js';
import { RULES, COURT_IDS } from '../js/daily.js';

const shape = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? shape(v, p + k + '.') : [p + k]));

test('Italian has every English key (nothing falls back to English by accident) and the same function arity', () => {
  setLang('en', false); const en = S; setLang('it', false); const it = S;
  const nz = (a) => a.filter((k) => !k.startsWith('say')).sort();      // `say` holds the engine-text translations (Italian only: English is the engine text itself)
  assert.deepEqual(nz(shape(it)), nz(shape(en)));
  const fn = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'function' ? [[p + k, v.length]] : v && typeof v === 'object' && !Array.isArray(v) ? fn(v, p + k + '.') : []));
  assert.deepEqual(fn(it), fn(en));
  setLang('en', false);
});
test('opponents, tour stages, courts and daily rules all have display text in both languages', () => {
  for (const l of ['en', 'it']) {
    setLang(l, false);
    for (const id of OPPONENT_ORDER) { assert.ok(oppName(id) && oppName(id) !== id, `${l} ${id}`); assert.ok(oppBlurb(id).length > 8); }
    for (const st of STAGES) assert.ok(S.stage[st.id], st.id);
    for (const c of COURT_IDS) { assert.ok(S.courts[c]); assert.ok(S.courtChip[c]); }
    for (const r of RULES) assert.equal(S.rules[r.id].length, 2);
  }
  setLang('en', false);
});
test('announcements from the match engine are translated, including the ones with a name or a number', () => {
  setLang('it', false);
  assert.equal(say('Ace!'), 'Ace!'); assert.equal(say('Deuce'), 'Parità'); assert.equal(say('Double fault'), 'Doppio fallo');
  assert.equal(say('Advantage Turbo Tito'), 'Vantaggio Turbo Tito'); assert.equal(say('First to 3 games'), 'Il primo a 3 game'); assert.equal(say('Turbo Tito serves'), 'Turbo Tito serve');
  assert.equal(say('something unknown'), 'something unknown');
  setLang('en', false); assert.equal(say('Deuce'), 'Deuce'); assert.equal(getLang(), 'en');
});
test('every announcement the engine can emit is known to the translator', () => {
  const src = readFileSync(new URL('../js/match.js', import.meta.url), 'utf8');
  const texts = [...src.matchAll(/_say\(([^;]*?), '(?:info|good|bad)'\)/g)].flatMap((m) => [...m[1].matchAll(/'([^'$]+)'/g)].map((x) => x[1]));
  setLang('it', false);
  const miss = [...new Set(texts)].filter((t) => /^[A-Z]/.test(t) && !/^[a-z]/.test(t) && say(t) === t && !['Ace!', 'Tiebreak!', 'Net!', 'Out!'].includes(t) && t.length > 3 && !t.endsWith(' '));
  setLang('en', false);
  assert.deepEqual(miss, []);
});
test('catalog entry, manifest and offline list agree with the version of the game', () => {
  const v = JSON.parse(readFileSync(new URL('../version.json', import.meta.url), 'utf8')).version;
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(sw, new RegExp(`__VERSIONED_APP_VERSION = "${v}"`));
  const cat = JSON.parse(readFileSync(new URL('../../../data/catalog.json', import.meta.url), 'utf8'));
  const e = (cat.items || cat).find((x) => x.id === 'rally-beans'); assert.ok(e, 'registered in data/catalog.json'); assert.equal(e.version, v);
  for (const f of ['progress.js', 'tour.js', 'daily.js', 'training.js', 'strings.js', 'court-beach.glb', 'court-moon.glb', 'court-neon.glb', 'court-chalet.glb', 'court-clay.glb']) assert.ok(sw.includes(f), `${f} is not in the offline list`);
});
