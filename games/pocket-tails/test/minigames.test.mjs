import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/minigames.js';
import { weatherAt, sky, dayPhase, WEATHERS } from '../js/weather.js';

test('frisbee: a good throw is caught and the game ends after 10 throws', () => {
  const g = M.frisbeeNew();
  let guard = 0;
  while (!g.done && guard++ < 20000) {
    if (g.phase === 'ready') M.frisbeeThrow(g, 0.6, ((g.throws % 5) - 2) * 0.12);
    M.frisbeeStep(g, 1 / 60);
  }
  assert.ok(g.done, 'terminates'); assert.equal(g.throws, M.FRISBEE.throws);
  assert.ok(g.caught >= 5, 'the dog catches most reasonable throws: ' + g.caught);
  assert.ok(g.score >= g.caught);
});
test('frisbee: cannot throw while the disc is in play', () => {
  const g = M.frisbeeNew(); assert.ok(M.frisbeeThrow(g, 1, 0)); assert.equal(M.frisbeeThrow(g, 1, 0), false);
});
test('frisbee: the disc never leaves the field', () => {
  const g = M.frisbeeNew(); M.frisbeeThrow(g, 1, 1.3, 1);
  for (let i = 0; i < 600; i++) { M.frisbeeStep(g, 1 / 60); if (g.disc) { assert.ok(Math.abs(g.disc.x) <= M.FRISBEE.field.x + 1e-6); assert.ok(g.disc.z >= M.FRISBEE.field.zMin - 1e-6); } }
});
test('laser: a dot that keeps still gets pounced on; a fast dot does not', () => {
  const g = M.laserNew();
  for (let i = 0; i < 60 * 30; i++) { if (i % 90 === 0) M.laserSetDot(g, Math.sin(i) * 1.2, Math.cos(i) * 1.2 - 0.2); M.laserStep(g, 1 / 60); }
  assert.ok(g.score >= 3, 'score ' + g.score);
  const h = M.laserNew();
  for (let i = 0; i < 60 * 30; i++) { M.laserSetDot(h, Math.sin(i * 0.2) * 1.4, Math.cos(i * 0.31) * 1.4); M.laserStep(h, 1 / 60); }
  assert.ok(h.score < g.score);
  while (!h.done) M.laserStep(h, 1); assert.ok(h.done);
});
test('track: both kinds are generated deterministically and end', () => {
  for (const kind of ['agility', 'walk']) {
    const a = M.trackNew(kind, 7), b = M.trackNew(kind, 7);
    assert.deepEqual(a.items, b.items); assert.ok(a.items.length > 10);
    let guard = 0; while (!a.done && guard++ < 5000) M.trackStep(a, 1 / 30);
    assert.ok(a.done && a.z >= M.TRACK.length - 0.01 || a.hits >= 3);
  }
});
test('track: jumping clears hurdles, standing still hits them', () => {
  const g = M.trackNew('agility', 3); const h = g.items.find((i) => i.type === 'hurdle');
  g.lane = h.lane; g.laneX = M.TRACK.lanes[h.lane];
  let jumped = false;
  while (!g.done && g.z < h.z + 2) { if (!jumped && h.z - g.z < 2.6) { M.trackJump(g); jumped = true; } M.trackStep(g, 1 / 60); }
  assert.equal(g.hits, 0); assert.ok(h.done);
  const k = M.trackNew('agility', 3); const h2 = k.items.find((i) => i.type === 'hurdle');
  k.lane = h2.lane; k.laneX = M.TRACK.lanes[h2.lane];
  while (!k.done && k.z < h2.z + 2) M.trackStep(k, 1 / 60);
  assert.equal(k.hits, 1);
});
test('track: coins are collected in the lane and friends can be greeted', () => {
  const g = M.trackNew('walk', 11);
  let c0 = 0; g.lane = 1; g.laneX = 0;
  while (!g.done) { const f = g.items.find((i) => i.type === 'friend' && !i.greeted && i.z - g.z < 3 && i.z > g.z); if (f) M.trackGreet(g); const target = g.items.find((i) => (i.type === 'coin' || i.type === 'bone') && !i.done && i.z > g.z); if (target) g.lane = target.lane; M.trackStep(g, 1 / 30); }
  assert.ok(g.score > 8, 'score ' + g.score); assert.ok(g.friends >= 1);
});
test('hide and seek: five rounds, fewer taps score more', () => {
  const g = M.hideNew(5);
  let guard = 0;
  while (!g.done && guard++ < 100) { M.hideTap(g, g.spot); M.hideNext(g); }
  assert.ok(g.done); assert.equal(g.score, 15);
  const h = M.hideNew(5); const wrong = (h.spot + 1) % 5; M.hideTap(h, wrong); M.hideTap(h, h.spot); assert.equal(h.score, 2);
});
test('weather is deterministic and valid; the sky has a night and a day', () => {
  const d = new Date(2026, 6, 4, 10); assert.deepEqual(weatherAt(d), weatherAt(d));
  const kinds = new Set(); for (let i = 0; i < 400; i++) kinds.add(weatherAt(new Date(2026, 0, 1 + i, (i * 7) % 24)).kind);
  for (const k of kinds) assert.ok(WEATHERS.includes(k));
  assert.ok(kinds.size >= 4);
  assert.equal(weatherAt(new Date(2026, 6, 1, 12)).kind === 'snow', false);
  assert.ok(sky(2).night && !sky(13).night); assert.equal(dayPhase(14), 'day'); assert.equal(dayPhase(23), 'night');
  assert.ok(sky(13).sunI > sky(2).sunI);
});
