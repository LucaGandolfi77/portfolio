import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/minigames.js';

test('rng is deterministic and in [0,1)', () => { const a = M.rng(5), b = M.rng(5); for (let i = 0; i < 50; i++) { const x = a(); assert.equal(x, b()); assert.ok(x >= 0 && x < 1); } assert.notEqual(M.rng(1)(), M.rng(2)()); });

test('fireflies: tapping them wins, doing nothing loses on time, a miss changes nothing', () => {
  let g = M.createFireflies(3); assert.equal(g.flies.length, M.FIREFLIES.count); assert.equal(M.tapFireflies(g, -500, -500), false); assert.equal(g.caught, 0);
  for (let i = 0; i < 6; i++) { M.stepFireflies(g, 0.05); const f = g.flies[0]; assert.ok(M.tapFireflies(g, f.x, f.y)); } M.stepFireflies(g, 0.05); assert.equal(g.caught, 6);
  g = M.createFireflies(3); for (let i = 0; i < 2000 && !g.over; i++) M.stepFireflies(g, 0.05); assert.ok(g.over && !g.won); assert.equal(M.tapFireflies(g, 1, 1), false);
  g = M.createFireflies(4); for (let i = 0; i < 10; i++) M.tapFireflies(g, g.flies[0].x, g.flies[0].y); assert.ok(g.over && g.won);
  g = M.createFireflies(7); for (let i = 0; i < 600; i++) { M.stepFireflies(g, 0.05); for (const f of g.flies) assert.ok(f.x >= 19 && f.x <= M.W - 19 && f.y >= 19 && f.y <= M.H - 59); if (g.over) break; }
});

test('fishing: following the fish wins; letting go loses on time; the net stays inside the water', () => {
  let g = M.createFishing(2); for (let i = 0; i < 4000 && !g.over; i++) { M.stepFishing(g, 0.02, g.pos < g.fish); assert.ok(g.pos >= 0 && g.pos <= 1 && g.progress >= 0 && g.progress <= 1); } assert.ok(g.over && g.won);
  g = M.createFishing(2); for (let i = 0; i < 4000 && !g.over; i++) M.stepFishing(g, 0.02, false); assert.ok(g.over && !g.won); assert.equal(g.t, 0);
  g = M.createFishing(9); for (let i = 0; i < 200; i++) M.stepFishing(g, 0.02, true); assert.ok(g.pos <= 1 - M.FISHING.zone / 2 + 1e-9);
});

test('piano: listen, repeat, grow; a wrong note repeats the tune and never ends the game; five rounds win', () => {
  const g = M.createPiano(4); let heard = []; let guard = 0;
  const play = () => { guard = 0; heard = []; while (g.phase === 'show' && guard++ < 4000) { const was = g.lit; M.stepPiano(g, 0.02); if (g.lit !== null && g.lit !== was) heard.push(g.lit); else if (g.lit !== null && was === null) heard.push(g.lit); } return heard.slice(); };
  assert.equal(M.pressPiano(g, 0), 'free');                                  // pressing while it listens only plays the note
  let tune = play(); assert.equal(tune.length, M.PIANO.start); assert.deepEqual(tune, g.seq);
  const wrong = (g.seq[0] + 1) % 8; assert.equal(M.pressPiano(g, wrong), 'wrong'); assert.equal(g.phase, 'show'); assert.ok(!g.over && g.mistakes === 1);
  let rounds = 0; for (let r = 0; r < 5; r++) { tune = play(); assert.equal(tune.length, M.PIANO.start + r); let res; for (const k of tune) res = M.pressPiano(g, k); rounds++; assert.equal(res, r === 4 ? 'won' : 'round'); }
  assert.ok(g.over && g.won); assert.equal(rounds, 5); assert.equal(M.pressPiano(g, 1), 'free');
  assert.equal(M.NOTES.length, 8);
});

test('yarn: a tap pushes the ball away, friction slows it, the basket wins, time loses', () => {
  const g = M.createYarn(6), b = g.ball; b.x = 300; b.y = 200; assert.equal(M.tapYarn(g, 300 + 20, 200), true); assert.ok(b.vx < 0); assert.equal(M.tapYarn(g, 0, 0), false);
  const v0 = Math.hypot(b.vx, b.vy); M.stepYarn(g, 0.1); assert.ok(Math.hypot(b.vx, b.vy) < v0);
  const k = M.YARN.basket; b.x = k.x - 5; b.y = k.y; b.vx = 20; b.vy = 0; M.stepYarn(g, 0.016); assert.ok(g.over && g.won);
  const h = M.createYarn(6); for (let i = 0; i < 4000 && !h.over; i++) M.stepYarn(h, 0.02); assert.ok(h.over && !h.won);
  const w = M.createYarn(1); w.ball.x = 5; w.ball.vx = -900; M.stepYarn(w, 0.05); assert.ok(w.ball.x >= M.YARN.r && w.ball.vx > 0);
  // a patient player can do it: push toward the basket from the opposite side until it rolls in
  const p = M.createYarn(8); let t = 0; while (!p.over && t < 33) { const bb = p.ball, dx = k.x - bb.x, dy = k.y - bb.y, d = Math.hypot(dx, dy) || 1; if (Math.hypot(bb.vx, bb.vy) < 40) M.tapYarn(p, bb.x - (dx / d) * 24, bb.y - (dy / d) * 24); M.stepYarn(p, 0.02); t += 0.02; } assert.ok(p.over && p.won);
});

test('create() picks the right game and falls back', () => { for (const id of M.GAME_IDS) assert.equal(M.create(id, 1).id, id); assert.equal(M.create('nope', 1).id, 'fireflies'); });
