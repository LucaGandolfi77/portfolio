import test from 'node:test';
import assert from 'node:assert/strict';
import { readGLB } from './glb.mjs';
import { nodesFromGLB, buildLevel } from '../js/level-data.js';
import { MITE, rng, createSwarm, stepSwarm, blocked, lit, createUv, fireUv, stepUv, uvCharge, createRust, stepRust } from '../js/mites.js';
import { createCat, step, offerJump, headingOf } from '../js/move.js';

const M = new URL('../models/', import.meta.url).pathname;
const under = () => buildLevel(nodesFromGLB(readGLB(M + 'level-undercroft.glb').json));
const world = (extra = {}) => ({ boxes: [], bounds: { minx: -20, maxx: 20, minz: -20, maxz: 20 }, lamps: [], lane: [], uv: null, ...extra });
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`);

test('rng is deterministic and in [0,1)', () => {
  const a = rng(5), b = rng(5); for (let i = 0; i < 20; i++) { const x = a(); assert.equal(x, b()); assert.ok(x >= 0 && x < 1); }
});

test('a swarm is built per group, with the requested count and a seed that fixes the layout', () => {
  const spawns = [{ group: 'a', n: 4, x: 0, z: 0 }, { group: 'b', n: 3, x: 5, z: 5, mode: 'idle' }];
  assert.equal(createSwarm({ spawns, group: 'a' }).mites.length, 4);
  const b = createSwarm({ spawns, group: 'b' }); assert.equal(b.mites.length, 3); assert.equal(b.mode, 'idle');
  assert.deepEqual(createSwarm({ spawns, group: 'a', seed: 3 }).mites.map((m) => m.x), createSwarm({ spawns, group: 'a', seed: 3 }).mites.map((m) => m.x));
});

test('hunting mites close in on the cat, but the cat at a trot outruns them', () => {
  const sw = createSwarm({ spawns: [{ group: 'g', n: 6, x: 0, z: 8 }] }), cat = createCat(0, 0);
  for (let i = 0; i < 60; i++) stepSwarm(sw, cat, 1 / 60, world());
  const d0 = Math.min(...sw.mites.map((m) => Math.hypot(m.x - cat.x, m.z - cat.z)));
  for (let i = 0; i < 120; i++) { cat.z -= 3 / 60; stepSwarm(sw, cat, 1 / 60, world()); }
  const d1 = Math.min(...sw.mites.map((m) => Math.hypot(m.x - cat.x, m.z - cat.z)));
  assert.ok(d1 > d0 - 0.2, `${d0} -> ${d1}`);
  const still = createCat(0, 0), s2 = createSwarm({ spawns: [{ group: 'g', n: 6, x: 0, z: 6 }] }); let c = 0;
  for (let i = 0; i < 400; i++) c += stepSwarm(s2, still, 1 / 60, world()).contacts;
  assert.ok(c > 0, 'a cat that stands still is reached');
});

test('mites keep apart, stay inside the bounds and cannot cross walls or crates (but pass low pipes)', () => {
  const sw = createSwarm({ spawns: [{ group: 'g', n: 12, x: 0, z: 4 }] }), cat = createCat(0, -6);
  const wall = { minx: -6, maxx: 6, minz: -0.5, maxz: 0.5, top: 3 };
  for (let i = 0; i < 600; i++) stepSwarm(sw, cat, 1 / 60, world({ boxes: [wall] }));
  for (const m of sw.mites) assert.ok(m.z > 0.5 - 1e-6 || m.x < -6 || m.x > 6, `${m.x},${m.z} crossed the wall`);
  const low = createSwarm({ spawns: [{ group: 'g', n: 4, x: 0, z: 4 }] });
  for (let i = 0; i < 600; i++) stepSwarm(low, cat, 1 / 60, world({ boxes: [{ minx: -6, maxx: 6, minz: -0.5, maxz: 0.5, top: 0.3 }] }));
  assert.ok(low.mites.some((m) => m.z < 0), 'a 0.3 m pipe does not stop them');
  const edge = createSwarm({ spawns: [{ group: 'g', n: 4, x: 19, z: 19 }] });
  for (let i = 0; i < 300; i++) stepSwarm(edge, createCat(30, 30), 1 / 60, world());
  for (const m of edge.mites) assert.ok(m.x <= 19.85 && m.z <= 19.85);
});

test('mites steer along the lane when the cat is behind a wall, and a straight sight line is detected', () => {
  const wall = { minx: -3, maxx: 3, minz: -0.5, maxz: 0.5, top: 3 };
  assert.equal(blocked([wall], 0, 3, 0, -3), true); assert.equal(blocked([wall], 5, 3, 5, -3), false); assert.equal(blocked([wall], 0, 3, 0, 1), false);
  const lane = [{ x: 0, z: 4 }, { x: 5, z: 2 }, { x: 5, z: -2 }, { x: 0, z: -4 }];
  const sw = createSwarm({ spawns: [{ group: 'g', n: 3, x: 0, z: 3 }] }), cat = createCat(0, -3);
  for (let i = 0; i < 900; i++) stepSwarm(sw, cat, 1 / 60, world({ boxes: [wall], lane }));
  assert.ok(sw.mites.some((m) => m.z < 0), 'they find their way round');
});

test('UV lamps keep mites out and the UV burst scatters them, then recharges', () => {
  const lamp = { x: 0, z: 0, r: 3 }, sw = createSwarm({ spawns: [{ group: 'g', n: 8, x: 0, z: 7 }] }), cat = createCat(0, 0);
  for (let i = 0; i < 600; i++) stepSwarm(sw, cat, 1 / 60, world({ lamps: [lamp] }));
  for (const m of sw.mites) assert.ok(Math.hypot(m.x, m.z) >= 3 - 1e-6, 'nobody inside the light');
  assert.equal(lit([lamp], 0, 2), true); assert.equal(lit([lamp], 0, 4), false);
  const s2 = createSwarm({ spawns: [{ group: 'g', n: 8, x: 0, z: 1.2 }] }), uv = createUv(); const c2 = createCat(0, 0);
  for (let i = 0; i < 20; i++) stepSwarm(s2, c2, 1 / 60, world());
  assert.ok(fireUv(uv, c2)); assert.equal(fireUv(uv, c2), false, 'on cooldown');
  for (let i = 0; i < 60; i++) { stepUv(uv, 1 / 60); stepSwarm(s2, c2, 1 / 60, world({ uv })); }
  assert.ok(s2.mites.every((m) => Math.hypot(m.x - c2.x, m.z - c2.z) > 1.6), 'scattered');
  for (let i = 0; i < 400; i++) stepUv(uv, 1 / 60); near(uvCharge(uv), 1, 1e-6); assert.ok(fireUv(uv, c2));
});

test('rust fills on contact, drains in light and catches the cat when full', () => {
  const r = createRust(); stepRust(r, 1.0, 2); assert.ok(r.v > 0.5 && !r.caught);
  stepRust(r, 0.5, 0, false); const after = r.v; stepRust(r, 0.2, 0, true); assert.ok(r.v < after - 0.1);
  const c = createRust(); for (let i = 0; i < 60; i++) stepRust(c, 0.05, 3); assert.ok(c.caught && c.v === 1);
  const sw = createSwarm({ spawns: [{ group: 'g', n: 3, x: 0, z: 0 }] }), up = createCat(0, 0, 0.7);
  for (let i = 0; i < 30; i++) assert.equal(stepSwarm(sw, up, 1 / 60, world()).contacts, 0, 'a cat on a crate cannot be bitten');
});

test('swarm modes: idle mites never bite and shy away; off mites stand still', () => {
  const sw = createSwarm({ spawns: [{ group: 'g', n: 4, x: 0.5, z: 0.5, mode: 'idle' }] }), cat = createCat(0, 0);
  let c = 0; for (let i = 0; i < 300; i++) c += stepSwarm(sw, cat, 1 / 60, world()).contacts; assert.equal(c, 0);
  const off = createSwarm({ spawns: [{ group: 'g', n: 3, x: 3, z: 3 }] }); off.mode = 'off'; const xs = off.mites.map((m) => m.x);
  for (let i = 0; i < 60; i++) stepSwarm(off, cat, 1 / 60, world()); assert.deepEqual(off.mites.map((m) => m.x), xs);
});

// ---------------------------------------------------------------- the real level: is the chase fair?
test('the undercroft level carries its mites, lamps, lane, gate, valve, triggers and memories', () => {
  const L = under();
  assert.ok(L.spawn.z > 10); assert.deepEqual(L.triggers.map((t) => t.id).sort(), ['chase1', 'chase2', 'exit']);
  assert.deepEqual([...new Set(L.mites.map((m) => m.group))].sort(), ['chase1', 'chase2', 'hall']);
  assert.ok(L.mites.filter((m) => m.group === 'chase1').reduce((a, m) => a + m.n, 0) >= 12 && L.mites.filter((m) => m.group === 'chase2').reduce((a, m) => a + m.n, 0) >= 20);
  assert.equal(L.uvlamps.length, 3); assert.ok(L.lane.length >= 6 && L.lane.every((p, i, a) => !i || a[i - 1].i < p.i));
  assert.ok(L.gates.gate1 && !L.boxes.some((b) => b.door === 'gate1'), 'the floodgate starts open');
  assert.ok(L.interacts.some((i) => i.id === 'valve1' && i.what === 'valve')); assert.deepEqual(L.memories.map((m) => m.id).sort(), ['mem5', 'mem6', 'mem7', 'mem8']);
  assert.ok(L.checkpoints.some((c) => c.what === 'nap'));
});

/** A bot that plays the level with the real physics: walks waypoints at a trot, jumps when blocked, fires the UV when mites are close. */
function play(L, { start, path, swarmGroup, ticks = 60 * 40, useUv = true, idleAt = null, until = null }) {
  const cat = createCat(start[0], start[1]); const sw = createSwarm({ spawns: L.mites, group: swarmGroup, seed: 11 }), uv = createUv(), rust = createRust();
  const boxes = L.boxes.slice(), W = { boxes, bounds: L.bounds }; let wp = 0, peak = 0, minNear = Infinity, caught = false, t = 0, closedAt = null;
  const env = () => ({ boxes, bounds: L.bounds, lamps: L.uvlamps, lane: L.lane, uv });
  for (; t < ticks; t++) {
    const dt = 1 / 60; let mx = 0, mz = 0, jump = false;
    const goal = path[wp];
    if (goal && !(idleAt !== null && t >= idleAt)) {
      const dx = goal[0] - cat.x, dz = goal[1] - cat.z, d = Math.hypot(dx, dz);
      if (d < 0.35 && (goal[2] === undefined || Math.abs(cat.y - goal[2]) < 0.25)) { wp++; if (goal.close) { closedAt = t; boxes.push(L.gates.gate1); sw.mode = 'off'; } }
      else { mx = dx / d; mz = dz / d; }
      if (cat.blocked && cat.grounded && offerJump(cat, boxes)) jump = true;
      if (!cat.grounded || cat.jump) { /* in the air */ }
    }
    step(cat, { mx, mz, jump }, dt, W);
    stepUv(uv, dt); const res = stepSwarm(sw, cat, dt, env());
    if (useUv && res.nearest < 2.6 && uv.cd <= 0) fireUv(uv, cat);
    minNear = Math.min(minNear, res.nearest); stepRust(rust, dt, res.contacts, lit(L.uvlamps, cat.x, cat.z)); peak = Math.max(peak, rust.v);
    if (rust.caught) { caught = true; break; }
    if (until && until(cat, wp)) break;
    if (wp >= path.length) break;
  }
  return { cat, peak, minNear, caught, t: t / 60, wp, closedAt };
}
const CLOSE = Object.assign([-2.0, -14.2], { close: true });

test('fair chase 1: a cat that runs the pipe run, jumps the pipes and turns the valve is never caught', () => {
  const L = under(); assert.ok(L.gates.gate1);
  const r = play(L, { start: [0, -0.5], swarmGroup: 'chase1', path: [[0, -3], [0, -6], [0, -9.5], [0, -12], [-2, -13.6], CLOSE] });
  console.log('c1', r.minNear.toFixed(2), r.t.toFixed(1)); assert.equal(r.caught, false); assert.ok(r.closedAt !== null, 'reached the valve'); assert.ok(r.peak < 0.5, `rust peaked at ${r.peak.toFixed(2)}`);
});

test('chase 1 is a real chase: a cat that dawdles in the corridor is caught', () => {
  const L = under();
  const r = play(L, { start: [0, -0.5], swarmGroup: 'chase1', path: [[0, -3], [0, -6], [0, -9.5], [0, -12], CLOSE], idleAt: 60, useUv: false });
  assert.equal(r.caught, true);
});

test('fair chase 2: from the pit entrance to the exit platform with the UV burst, never caught', () => {
  const L = under(); let uvUsed = 0;
  const r = play(L, { start: [0, -17], swarmGroup: 'chase2', path: [[0, -22], [0, -27.4], [0, -29.2, 0.7], [0, -30.4, 1.4], [0, -32.4, 2.1]] });
  console.log('c2', r.minNear.toFixed(2), r.t.toFixed(1)); assert.equal(r.caught, false); assert.ok(r.cat.y > 2, `ended at y=${r.cat.y}`); assert.ok(r.peak < 0.6, `rust peaked at ${r.peak.toFixed(2)}`);
});

test('chase 2 without moving or using the UV light catches the cat', () => {
  const L = under();
  const r = play(L, { start: [0, -19], swarmGroup: 'chase2', path: [[0, -33]], idleAt: 0, useUv: false, ticks: 60 * 30 });
  assert.equal(r.caught, true);
});

test('the memory perches of the undercroft can be reached with the real jump rules', () => {
  const L = under(), boxes = L.boxes;
  for (const m of L.memories) {
    const under_ = boxes.filter((b) => m.x >= b.minx && m.x <= b.maxx && m.z >= b.minz && m.z <= b.maxz && b.top <= m.y + 0.05 && b.top >= m.y - 0.05);
    assert.ok(under_.length, `${m.id} stands on a box top`);
    const top = under_[0].top; assert.ok(top <= 1.5, `${m.id} within one jump of the floor`);
  }
});
