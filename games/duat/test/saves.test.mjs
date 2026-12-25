/* Saves: the ones written by 0.1.0 become twelve-hour saves and are never touched; damaged ones do not crash. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadGame, saveGame, clearGame, memoryStorage, newState, SAVE_KEY, OLD_SAVE_KEY, SECRETS_KEY, loadSecrets } from '../src/sim/save.js';
import { buildZones } from '../src/world/index.js';
import { newJourney } from './bot.mjs';

const OLD = JSON.parse(fs.readFileSync(new URL('./fixtures/saves-0.1.0.json', import.meta.url), 'utf8'));
const { zones, brazierZone } = buildZones();

for (const [id, f] of Object.entries(OLD)) test(`a 0.1.0 save continues: ${id}`, () => {
  const raw = JSON.stringify(f.save), st = memoryStorage({ [OLD_SAVE_KEY]: raw, [SECRETS_KEY]: JSON.stringify(f.secrets || {}) }), s = loadGame(st);
  assert.ok(s); assert.equal(s.v, 2); assert.ok(zones[s.zone]); assert.equal(brazierZone[s.brazier], s.zone, 'you wake beside your brazier');
  assert.deepEqual(s.stats, f.save.stats); assert.equal(s.heart, f.save.heart);
  assert.equal(s.ka, f.save.ka + (f.save.drop?.ka || 0), 'nothing earned is lost');
  for (const k of ['amulets', 'weapons', 'altars', 'spells']) for (const v of f.save[k]) assert.ok(s[k].includes(v), `${k}: ${v}`);
  assert.equal(st.getItem(OLD_SAVE_KEY), raw, 'the old save is left alone');
  assert.deepEqual(loadSecrets(st).endings, f.secrets?.endings || []);
  const J = newJourney({ zone: s.zone, state: s }); for (let i = 0; i < 120; i++) J.step({ mx: 0, mz: 1, guard: false, aim: 0, free: true }, 1 / 60);
  assert.ok(J.p.hp > 0);
  saveGame(st, J.state); assert.equal(loadGame(st).zone, J.state.zone); clearGame(st); assert.equal(loadGame(st), null); assert.equal(st.getItem(`${OLD_SAVE_KEY}.kept`), raw);
});

test('damaged saves are repaired or refused, never thrown', () => {
  for (const bad of ['', '{', 'null', '[]', '{"v":2}', '{"v":2,"stats":7,"flags":[],"names":"x","heart":"y","drop":{"zone":3}}', '{"v":9}']) {
    const s = loadGame(memoryStorage({ [SAVE_KEY]: bad })); if (s) for (const k of Object.keys(newState())) assert.equal(Array.isArray(s[k]), Array.isArray(newState()[k]), k);
  }
  assert.equal(loadGame({ getItem() { throw new Error('private'); } }), null);
});
