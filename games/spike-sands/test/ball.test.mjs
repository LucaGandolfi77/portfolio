import test from 'node:test';
import assert from 'node:assert/strict';
import { createBall, stepBall, predict, aim, apexOf, inCourt, R, COURT } from '../js/ball.js';

const run = (b, T = 8) => { const ev = []; for (let t = 0; t < T && !b.landed; t += 1 / 60) ev.push(...stepBall(b, 1 / 60)); return ev; };

test('a dropped ball falls and lands on the sand, drag slows it below free fall', () => {
  const b = createBall([1, 3, 2]); let t = 0;
  while (!b.landed) { stepBall(b, 1 / 60); t += 1 / 60; }
  assert.ok(Math.abs(b.p[1] - R) < 1e-9 && b.p[0] === 1 && b.p[2] === 2);
  const free = Math.sqrt(2 * (3 - R) / 9.81); assert.ok(t >= free - 0.02 && t < free + 0.1, `t=${t}`);
});
test('predict() matches the real simulation', () => {
  const b = createBall([0, 1, 5], [0.5, 7, -6]); const p = predict(b);
  const ev = run(b); const land = ev.find((e) => e.type === 'land');
  assert.ok(Math.hypot(p.p[0] - land.p[0], p.p[2] - land.p[2]) < 0.06, JSON.stringify([p.p, land.p]));
});
test('aim() hits the target point at the asked apex despite drag', () => {
  for (const [from, to, apex] of [[[0, 2.7, -3], [2, 0.66, 4], 4.2], [[1, 1.9, 1.5], [-2, 1.9, 1.0], 5], [[0, 0.7, 5], [1.2, 1.9, 1.8], 4.6]]) {
    const { v, t } = aim(from, to, apex); const b = createBall(from, v); const top = apexOf(createBall(from, v));
    const p = predict(b, to[1], { court: { hw: 99, hl: 99, net: -99 } });
    assert.ok(Math.hypot(p.p[0] - to[0], p.p[2] - to[2]) < 0.05, `target ${to} got ${p.p}`);
    assert.ok(Math.abs(top - apex) < 0.1, `apex ${apex} got ${top}`); assert.ok(Math.abs(p.t - t) < 0.02);
  }
});
test('the net: a low ball hits the mesh and drops back, a ball on the tape pops over (cord), a high ball goes over', () => {
  let b = createBall([0, 1.8, 2], [0, 0, -9]); let ev = run(b);
  assert.equal(ev[0].type, 'net'); assert.ok(b.p[2] > 0, 'falls back on its side');
  b = createBall([0, COURT.net + 0.06, 0.6], [0, 0, -8]); ev = run(b);
  assert.equal(ev[0].type, 'cord'); assert.ok(b.p[2] < 0, 'rolls over');
  b = createBall([0, 3.5, 2], [0, 1, -8]); ev = run(b);
  assert.equal(ev[0].type, 'over'); assert.ok(b.p[2] < 0);
});
test('the antennas and the space outside them', () => {
  let b = createBall([4.02, 2.6, 1], [0, 0, -8]); let ev = run(b); assert.equal(ev[0].type, 'antenna'); assert.ok(b.p[2] > 0);
  b = createBall([5.5, 3, 1], [0, 1, -8]); ev = run(b); assert.equal(ev[0].type, 'outside');
});
test('in/out: the line is in', () => {
  assert.ok(inCourt(4.05, 3, 1)); assert.ok(!inCourt(4.3, 3, 1)); assert.ok(inCourt(0, 8.05, 1)); assert.ok(!inCourt(0, 8.4, 1));
  assert.ok(!inCourt(0, -2, 1)); assert.ok(inCourt(0, -2, -1));
});
