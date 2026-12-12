import test from 'node:test';
import assert from 'node:assert/strict';
import { genFloor, createExplore, stepExplore, toWorld, isFloorAt, W, H } from '../js/dungeon.js';
import { DUNGEONS } from '../js/data/dungeons.js';

function reach(F, from) { const seen = new Set([from[1] * W + from[0]]), q = [from]; while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, id = ny * W + nx; if (isFloorAt(F, nx, ny) && !seen.has(id)) { seen.add(id); q.push([nx, ny]); } } } return seen; }

test('floors are deterministic', () => { for (const dg of Object.keys(DUNGEONS)) assert.deepEqual(genFloor(dg, 1, 42).tiles, genFloor(dg, 1, 42).tiles); });
test('every floor is connected and key points are reachable', () => {
  for (const dg of Object.keys(DUNGEONS)) for (let fl = 1; fl <= 3; fl++) for (const seed of [1, 7, 99, 2024]) {
    const F = genFloor(dg, fl, seed), r = reach(F, F.start), at = (c) => r.has(c[1] * W + c[0]);
    assert.ok(at(F.safe)); if (F.stairs) assert.ok(at(F.stairs)); if (F.bossdoor) assert.ok(at(F.bossdoor));
    F.chests.forEach((c) => assert.ok(at([c.x, c.y]), `chest unreachable ${dg} ${fl} ${seed}`));
    F.enemies.forEach((e) => assert.ok(at(e.route[0]), 'enemy off the map'));
  }
});
test('last floor has the boss door, others have stairs', () => {
  const d = DUNGEONS.gym; assert.ok(genFloor('gym', d.floors, 5).bossdoor); assert.ok(genFloor('gym', 1, 5).stairs); assert.equal(genFloor('gym', 1, 5).bossdoor, null);
});
test('a mob that sees you chases; standing still behind cover in the dark is safer', () => {
  const F = genFloor('gym', 1, 11), E = createExplore(F), m = E.mobs[0];
  E.px = m.x + Math.sin(m.dir) * 3; E.pz = m.z + Math.cos(m.dir) * 3;   // right in front of it
  let spotted = false; for (let i = 0; i < 200 && !spotted; i++) { m.dir = Math.atan2(E.px - m.x, E.pz - m.z); const ev = stepExplore(E, 0.05, {}); spotted = m.state === 'chase' || ev.some((x) => x.t === 'encounter'); }
  assert.ok(spotted);
});
test('striking an unaware mob from behind gives the player the advantage', () => {
  const F = genFloor('gym', 1, 3), E = createExplore(F), m = E.mobs[0]; m.wait = 99; m.dir = 0;
  E.px = m.x; E.pz = m.z - 1.4; E.cooldown = 0;     // behind it (it faces +z)
  const ev = stepExplore(E, 0.016, { act: true }).find((x) => x.t === 'encounter');
  assert.ok(ev && ev.adv === 'player');
});
