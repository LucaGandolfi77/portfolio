import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBall, step, predictPlane, solveShot, R, NET_H } from '../js/physics.js';

const run = (b, env, secs) => { const ev = []; for (let i = 0; i < secs * 120; i++) ev.push(...step(b, env)); return ev; };

test('gravity: a dropped ball bounces lower each time and settles', () => {
  const b = makeBall({ x: 0, y: 2, z: 0 }, { x: 0, y: 0, z: 0 });
  const ev = run(b, {}, 4);
  const bounces = ev.filter((e) => e.type === 'bounce').length;
  assert.ok(bounces >= 3, 'several bounces');
  assert.ok(b.y < 0.5);
});
test('topspin dips, backspin floats, compared with no spin', () => {
  const land = (top) => { const b = makeBall({ x: 0, y: 1, z: 0 }, { x: 0, y: 4, z: -20 }, top); while (b.bounces === 0) step(b); return -b.z; };
  const [t, n, s] = [land(200), land(0), land(-200)];
  assert.ok(t < n && n < s, `topspin ${t.toFixed(1)} < flat ${n.toFixed(1)} < slice ${s.toFixed(1)}`);
});
test('surfaces: clay is slower than hard, grass is faster', () => {
  const after = (surface) => { const b = makeBall({ x: 0, y: 0.7, z: 0 }, { x: 0, y: -1, z: -22 }, 60); const env = { surface }; while (b.bounces === 0) step(b, env); return Math.abs(b.vz); };
  assert.ok(after('clay') < after('hard') && after('hard') < after('grass'));
});
test('topspin kicks up higher than slice after the bounce', () => {
  const peak = (top) => { const b = makeBall({ x: 0, y: 1.2, z: 0 }, { x: 0, y: 0, z: -18 }, top); while (b.bounces === 0) step(b); let m = 0; for (let i = 0; i < 90; i++) { step(b); m = Math.max(m, b.y); } return m; };
  assert.ok(peak(180) > peak(-180));
});
test('net: a low ball is stopped, a high ball passes', () => {
  const low = makeBall({ x: 0, y: 0.5, z: 5 }, { x: 0, y: 1, z: -15 });
  assert.ok(run(low, { net: true }, 1).some((e) => e.type === 'net'));
  assert.ok(low.z > -1);
  const high = makeBall({ x: 0, y: 1.6, z: 5 }, { x: 0, y: 1, z: -15 });
  assert.ok(!run(high, { net: true }, 1).some((e) => e.type === 'net'));
  assert.ok(high.z < -1 && NET_H < 1);
});
test('wall: emits one event with speed and reflects', () => {
  const b = makeBall({ x: 1, y: 1.5, z: 0 }, { x: 0, y: 2, z: -20 });
  const ev = run(b, { wallZ: -6 }, 1).filter((e) => e.type === 'wall');
  assert.equal(ev.length, 1);
  assert.ok(ev[0].speed > 15 && b.vz > 0);
});
test('predictPlane finds the crossing time, height and bounce count', () => {
  const b = makeBall({ x: 0, y: 2, z: -6 }, { x: 1, y: 0, z: 17 });
  const c = predictPlane(b, 7, { surface: 'hard' });
  assert.ok(c && c.bounces === 1 && c.t > 0.5 && c.t < 1.6, JSON.stringify(c && { t: c.t, b: c.bounces }));
  assert.ok(Math.abs(c.z - 7) < 1e-9);
  assert.equal(predictPlane(makeBall({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }), 50), null);
});
test('solveShot (plane): hits the requested wall point within 5 cm, for speeds, spins and targets', () => {
  for (const speed of [16, 19, 22]) for (const top of [-110, 0, 150]) for (const [tx, ty] of [[-3, 1.4], [0, 2.3], [3, 3.6]]) {
    const from = { x: 1, y: 1, z: 7 }, to = { x: tx, y: ty, z: -6 };
    const s = solveShot(from, to, { speed, top });
    assert.ok(s.ok, `solved ${speed}/${top}/${tx},${ty}`);
    const b = makeBall(from, s.v, top);
    const c = predictPlane(b, -6, {});
    assert.ok(Math.abs(c.y - ty) < 0.05, `height ${c.y.toFixed(3)} vs ${ty}`);
    assert.ok(Math.abs(c.x - tx) < 0.15, `x ${c.x.toFixed(2)} vs ${tx}`);
  }
});
test('solveShot (floor): lands where asked', () => {
  const from = { x: 0, y: 2, z: -6 }, to = { x: 2, z: 3 };
  const s = solveShot(from, to, { speed: 14, top: 90, goal: 'floor' });
  assert.ok(s.ok);
  const b = makeBall(from, s.v, 90); while (b.bounces === 0) step(b);
  assert.ok(Math.hypot(b.x - 2, b.z - 3) < 0.25, `${b.x.toFixed(2)},${b.z.toFixed(2)}`);
});
test('solveShot reports ok=false when the ball cannot get there', () => {
  assert.equal(solveShot({ x: 0, y: 1, z: 7 }, { x: 0, y: 2, z: -40 }, { speed: 8 }).ok, false);
});
test('ball radius sanity', () => { assert.ok(R > 0.03 && R < 0.04); });

/* ---- per-court physics (M6): gravity, wind, more surfaces ---- */
import { solveLanding, envOf, SURFACES } from '../js/physics.js';
test('lower gravity keeps the ball in the air longer and carries it further', () => {
  const air = (gravity) => { const b = makeBall({ x: 0, y: 1, z: 0 }, { x: 0, y: 6, z: -15 }); while (b.bounces === 0) step(b, { gravity }); return { t: b.t, d: -b.z }; };
  const earth = air(9.81), moon = air(4);
  assert.ok(moon.t > earth.t * 1.4 && moon.d > earth.d * 1.4, `${earth.t.toFixed(2)}s/${earth.d.toFixed(1)}m vs ${moon.t.toFixed(2)}s/${moon.d.toFixed(1)}m`);
});
test('wind pushes the ball sideways', () => {
  const land = (wind) => { const b = makeBall({ x: 0, y: 1, z: 12 }, { x: 0, y: 4, z: -22 }, 100); while (b.bounces === 0) step(b, { wind }); return b.x; };
  assert.ok(Math.abs(land(undefined)) < 0.01);
  assert.ok(land({ x: 2, z: 0 }) > 0.5, 'blown to the right'); assert.ok(land({ x: -2, z: 0 }) < -0.5);
});
test('solveLanding compensates the wind and the gravity of the court', () => {
  for (const env of [{ surface: 'sand', wind: { x: 1.6, z: 0 } }, { surface: 'hard', wind: { x: -1.2, z: 0.5 } }, { surface: 'hard', gravity: 4 }, { surface: 'snow', gravity: 9.81 }]) {
    const from = { x: 1, y: 1, z: 12.6 }, to = { x: -2, z: -7 };
    const s = solveLanding(from, to, { speed: 24, top: 120, env });
    assert.ok(s.ok, JSON.stringify(env));
    const b = makeBall(from, s.v, 120); while (b.bounces === 0) step(b, { ...env, net: false });
    assert.ok(Math.hypot(b.x - to.x, b.z - to.z) < 0.45, `${JSON.stringify(env)}: landed ${b.x.toFixed(2)}, ${b.z.toFixed(2)}`);
  }
});
test('surfaces: sand is dead and grippy, snow lets the ball slide on', () => {
  const after = (surface) => { const b = makeBall({ x: 0, y: 0.7, z: 0 }, { x: 0, y: -1, z: -22 }, 60); while (b.bounces === 0) step(b, { surface }); return { vz: Math.abs(b.vz), vy: b.vy }; };
  const [sand, hard, snow] = [after('sand'), after('hard'), after('snow')];
  assert.ok(sand.vz < hard.vz && hard.vz < snow.vz, `${sand.vz.toFixed(1)} < ${hard.vz.toFixed(1)} < ${snow.vz.toFixed(1)}`);
  assert.ok(sand.vy < hard.vy, 'sand bounces lower');
  assert.deepEqual(Object.keys(SURFACES).sort(), ['clay', 'grass', 'hard', 'sand', 'snow']);
  assert.deepEqual(envOf('clay'), { surface: 'clay' }); assert.deepEqual(envOf(undefined), {});
});
