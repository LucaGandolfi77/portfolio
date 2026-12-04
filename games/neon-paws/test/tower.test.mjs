import test from 'node:test';
import assert from 'node:assert/strict';
import { readGLB, triangles } from './glb.mjs';
import { nodesFromGLB, buildLevel } from '../js/level-data.js';
import { fanOn, fanWarn, nextOn, nextOff, fanHit, fanSpeed, crossTime, WARN } from '../js/fans.js';
import { createCat, step, offerJump } from '../js/move.js';

const M = new URL('../models/', import.meta.url).pathname;
const tower = () => buildLevel(nodesFromGLB(readGLB(M + 'level-tower.glb').json));
const FAN = { period: 5, on: 2.6, phase: 0, x: 2.4, y: 4, z: 6.5, hx: 0.5, hz: 1.5, h: 1.4 };

test('a fan spins for `on` seconds of every period, warns just before, and the breaker stops it for good', () => {
  assert.equal(fanOn(FAN, 0), true); assert.equal(fanOn(FAN, 2.5), true); assert.equal(fanOn(FAN, 2.7), false); assert.equal(fanOn(FAN, 5.1), true);
  assert.equal(fanWarn(FAN, 1), 0, 'no warning while spinning'); assert.equal(fanWarn(FAN, 2.7), 0); assert.ok(fanWarn(FAN, 4.8) > 0.5 && fanWarn(FAN, 4.99) < 1.0001);
  assert.ok(Math.abs(nextOn(FAN, 3) - 2) < 1e-9); assert.ok(Math.abs(nextOff(FAN, 1) - 1.6) < 1e-9); assert.equal(nextOff(FAN, 3), 0); assert.equal(nextOn(FAN, 1), 0);
  assert.equal(fanOn(FAN, 0, true), false); assert.equal(fanWarn(FAN, 4.8, true), 0);
  assert.equal(fanOn({ ...FAN, phase: 2.6 }, 0), false, 'phase shifts the cycle'); assert.equal(fanOn(FAN, -0.2), false, 'negative clocks are fine');
  assert.ok(fanSpeed(FAN, 1) > fanSpeed(FAN, 4.8) && fanSpeed(FAN, 3) === 0);
});

test('the hit volume is the gate: only while spinning, only at blade height', () => {
  const at = (x, y, z) => ({ x, y, z });
  assert.equal(fanHit(FAN, at(2.4, 4, 6.5), 1), true); assert.equal(fanHit(FAN, at(2.4, 4, 6.5), 3), false, 'quiet');
  assert.equal(fanHit(FAN, at(1.0, 4, 6.5), 1), false, 'in front of the gate'); assert.equal(fanHit(FAN, at(2.4, 4, 4.0), 1), false);
  assert.equal(fanHit(FAN, at(2.4, 9, 6.5), 1), false, 'a different tier'); assert.equal(fanHit(FAN, at(2.4, 4, 6.5), 1, true), false, 'breaker off');
});

test('the tower level: gates, memories, breaker, hatch, finale spots and budgets', () => {
  const g = readGLB(M + 'level-tower.glb'), L = tower(); assert.ok(triangles(g.json) < 60000 && g.size < 2 * 1024 * 1024);
  assert.equal(L.fans.length, 3); for (const f of L.fans) { assert.ok(f.period - f.on >= crossTime(f, 3.0) + 0.9, `${f.id}: quiet window ${f.period - f.on} vs crossing ${crossTime(f, 3.0).toFixed(2)}`); assert.ok(f.on > WARN); }
  assert.deepEqual(L.memories.map((m) => m.id).sort(), ['mem10', 'mem11', 'mem12', 'mem9']);
  for (const id of ['breaker', 'hatch']) assert.ok(L.interacts.some((i) => i.id === id && i.what === id), id);
  assert.deepEqual(L.finale.map((f) => f.id).sort(), ['bolt', 'mabel', 'oda', 'pim', 'rook']); assert.ok(L.focus.hatch && L.focus.hatch.y > 20);
  assert.ok(L.triggers.some((t) => t.id === 'tower_top')); for (const id of ['back_fan1', 'back_fan2', 'back_fan3', 'nap5', 'nap6', 'start']) assert.ok(L.checkpoints.some((c) => c.id === id), id);
  const names = g.json.nodes.map((n) => n.name); assert.equal(new Set(names).size, names.length);
  for (const n of g.json.nodes) if (n.extras?.kind === 'solid') assert.ok(!n.rotation && !n.scale, n.name);
});

// ---------------------------------------------------------------- climb the real tower with the real cat physics
const pt = (k, u) => [[-8 + u, 6.5], [6.5, 8 - u], [8 - u, -6.5], [-6.5, -8 + u]][k];
function route() {
  const w = [[-4.4, 3.8, 0]];
  for (let k = 0; k < 4; k++) {
    const H = 4 * k;
    for (let i = 1; i <= 4; i++) w.push([...pt(k, 3 + 1.2 * (i - 0.5)), H + i]);
    const back = [...pt(k, 8.6), H + 4]; if (k < 3) back.gate = k; w.push(back);
    w.push([...pt(k, 11.9), H + 4]); w.push([...pt(k, 14.5), H + 4]);
  }
  w.push([-6.5, 2.2, 16]); return w;
}
/** wait=true: stand at each gate until the blades are quiet long enough. wait=false: run into the gate the moment the fan is spinning. */
function climb(L, { wait = true, ticks = 60 * 240 } = {}) {
  const cat = createCat(0, 2.5), W = { boxes: L.boxes, bounds: L.bounds }, path = route(); let wp = 0, t = 0, hits = 0, held = 0;
  for (let i = 0; i < ticks && wp < path.length; i++, t += 1 / 60) {
    const goal = path[wp]; let mx = 0, mz = 0, jump = false;
    const dx = goal[0] - cat.x, dz = goal[1] - cat.z, d = Math.hypot(dx, dz);
    if (d < 0.3 && (goal[2] === undefined || Math.abs(cat.y - goal[2]) < 0.3)) {
      if (goal.gate !== undefined) {
        const fan = L.fans[goal.gate], ok = wait ? !fanOn(fan, t) && nextOn(fan, t) >= crossTime(fan, 3.0) + 0.4 : fanOn(fan, t);
        if (!ok) { held += 1 / 60; step(cat, { mx: 0, mz: 0, jump: false }, 1 / 60, W); continue; }
      }
      wp++; continue;
    }
    mx = dx / d; mz = dz / d; if (cat.blocked && cat.grounded && offerJump(cat, L.boxes)) jump = true;
    step(cat, { mx, mz, jump }, 1 / 60, W);
    for (const f of L.fans) if (fanHit(f, cat, t)) hits++;
  }
  return { cat, hits, t, wp, held, n: path.length };
}

test('the whole tower can be climbed by walking and the contextual jump, and a patient cat is never touched by a blade', () => {
  const L = tower(), r = climb(L);
  assert.equal(r.wp, r.n, `stopped at waypoint ${r.wp}/${r.n} at (${r.cat.x.toFixed(1)}, ${r.cat.y.toFixed(1)}, ${r.cat.z.toFixed(1)})`);
  assert.equal(r.hits, 0); assert.ok(r.cat.y > 15.9, `ended at y=${r.cat.y}`); assert.ok(r.t < 120, `took ${r.t.toFixed(0)} s`);
});

test('a cat that charges a spinning gate is hit', () => {
  const r = climb(tower(), { wait: false }); assert.ok(r.hits > 0, 'the blades catch a cat that does not wait');
});

test('every memory in the tower stands on a box top within one jump', () => {
  const L = tower();
  for (const m of L.memories) { const b = L.boxes.filter((b) => m.x >= b.minx && m.x <= b.maxx && m.z >= b.minz && m.z <= b.maxz && Math.abs(b.top - m.y) < 0.06); assert.ok(b.length, `${m.id} on a box`); }
});
