/* Whole nights, played by the automatic player from the first shore to each of the five endings. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { playNight } from './night.mjs';

const NIGHTS = {
  rowers: { seed: 1, mood: 'kind', finale: 'rowers', ulyses: true },
  aaru: { seed: 6, mood: 'kind', finale: 'enter', names: false },
  devoured: { seed: 5, mood: 'cruel', finale: 'accept', names: false },
  unweighed: { seed: 3, mood: 'cruel', finale: 'defy' },
  secret: { seed: 4, mood: 'cruel', finale: 'secret', scarab: true, names: false, sides: false },
};
const only = process.env.ENDING;
for (const [id, o] of Object.entries(NIGHTS)) if (!only || only === id) test(`a whole night, ending: ${id}`, () => {
  const r = playNight(o);
  assert.deepEqual(r.fails, []);
  assert.equal(r.seen.length, 12, r.seen.join());
  assert.equal(r.outcome, id);
  if (id === 'rowers') { assert.equal(r.J.state.names.length, 8); assert.ok(r.J.state.bosses.includes('ulyses')); assert.equal(r.J.state.bosses.length, 6); assert.ok(r.J.state.amulets.includes('shore_knot')); }
});
