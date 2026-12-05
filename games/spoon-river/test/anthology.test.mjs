import test from 'node:test';
import assert from 'node:assert/strict';
import { DISTRICTS, DISTRICT_BY_ID, MONUMENTS, MONUMENT_BY_ID, THREADS } from '../src/data/anthology.js';
import { buildColliders, resolveMovement, SPAWN_POS, terrainHeight } from '../src/world/layout.js';

test('anthology has 23 unique monuments with valid districts, poems, and connections', () => {
  assert.equal(MONUMENTS.length, 23);
  const seen = new Set();
  for (const m of MONUMENTS) {
    assert.ok(!seen.has(m.id), `duplicate id ${m.id}`);
    seen.add(m.id);
    assert.ok(DISTRICT_BY_ID[m.district], `unknown district ${m.district} on ${m.id}`);
    assert.ok(m.name.length > 0 && m.poem.length > 100, `poem missing or short on ${m.id}`);
    assert.ok(m.stoneInscription.length > 5, `stone inscription missing on ${m.id}`);
    for (const cid of m.connections) {
      assert.ok(MONUMENT_BY_ID[cid], `broken connection ${cid} from ${m.id}`);
      assert.notEqual(cid, m.id, `self connection on ${m.id}`);
    }
  }
});

test('narrative threads reference valid monuments and cover interconnected voices', () => {
  assert.ok(THREADS.length >= 6);
  for (const th of THREADS) {
    assert.ok(th.members.length >= 2, `thread ${th.id} needs >=2 members`);
    for (const id of th.members) {
      assert.ok(MONUMENT_BY_ID[id], `unknown thread member ${id}`);
    }
  }
  assert.equal(DISTRICTS.length, 4);
});

test('monuments are well spaced and spawn position is unobstructed', () => {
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
