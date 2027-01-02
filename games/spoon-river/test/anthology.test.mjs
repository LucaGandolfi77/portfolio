import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BENCHES,
  DISTRICTS,
  DISTRICT_BY_ID,
  LANDMARKS,
  MONUMENTS,
  MONUMENT_BY_ID,
  MONUMENT_BY_INDEX,
  THREADS,
} from '../src/data/anthology.js';
import { SHADES, SPIRIT_POOL, spiritOf, WOMEN } from '../src/data/spirits.js';
import { buildColliders, resolveMovement, SPAWN_POS, terrainHeight } from '../src/world/layout.js';

test('complete anthology has all 246 entries in book order with valid clues and districts', () => {
  assert.equal(MONUMENTS.length, 246);
  assert.equal(DISTRICTS.length, 6);
  assert.ok(LANDMARKS.length >= 12);
  assert.equal(BENCHES.length, 8);
  assert.equal(MONUMENT_BY_INDEX[1].id, 'the-hill');
  assert.equal(MONUMENT_BY_INDEX[2].id, 'hod-putt');
  assert.equal(MONUMENT_BY_INDEX[245].id, 'the-spooniad');
  assert.equal(MONUMENT_BY_INDEX[246].id, 'epilogue');

  const seen = new Set();
  for (let i = 0; i < MONUMENTS.length; i++) {
    const m = MONUMENTS[i];
    assert.equal(m.index, i + 1);
    assert.ok(!seen.has(m.id), `duplicate id ${m.id}`);
    seen.add(m.id);
    assert.ok(DISTRICT_BY_ID[m.district], `unknown district ${m.district} on ${m.id}`);
    assert.ok(m.name.length > 0 && m.poem.length > 40, `poem missing or short on ${m.id}`);
    assert.ok(m.stoneInscription.length > 5, `stone inscription missing on ${m.id}`);
    assert.ok(Array.isArray(m.clues) && m.clues.length === 3, `missing 3 spatial clues on ${m.id}`);
    for (const cid of m.connections) {
      assert.ok(MONUMENT_BY_ID[cid], `broken connection ${cid} from ${m.id}`);
      assert.notEqual(cid, m.id, `self connection on ${m.id}`);
    }
  }
});

test('narrative threads reference valid monuments', () => {
  assert.ok(THREADS.length >= 7);
  for (const th of THREADS) {
    assert.ok(th.members.length >= 2);
    for (const id of th.members) {
      assert.ok(MONUMENT_BY_ID[id], `unknown thread member ${id}`);
    }
  }
});

test('all 246 monuments are well spaced and spawn position is unobstructed', () => {
  for (let i = 0; i < MONUMENTS.length; i++) {
    for (let j = i + 1; j < MONUMENTS.length; j++) {
      const a = MONUMENTS[i], b = MONUMENTS[j];
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(d >= 2.8, `monuments ${a.id} and ${b.id} overlap (${d.toFixed(2)}m)`);
    }
  }
  const cols = buildColliders();
  const res = resolveMovement(SPAWN_POS.x, SPAWN_POS.z, cols);
  assert.ok(Math.hypot(res.x - SPAWN_POS.x, res.z - SPAWN_POS.z) < 0.05);
  assert.ok(Number.isFinite(terrainHeight(SPAWN_POS.x, SPAWN_POS.z)));
});

test('every grave has a spirit of its own kind and the lists name real residents', () => {
  for (const id of [...WOMEN, ...SHADES]) assert.ok(MONUMENT_BY_ID[id], `unknown resident ${id}`);
  for (const id of WOMEN) assert.ok(!SHADES.has(id), `${id} is listed twice`);
  for (const m of MONUMENTS) assert.ok(SPIRIT_POOL.includes(spiritOf(m.id)));
  assert.equal(spiritOf('anne-rutledge'), 'spirit_woman');
  assert.equal(spiritOf('benjamin-pantier'), 'spirit_man');
  assert.equal(spiritOf('the-unknown'), 'spirit');
});
