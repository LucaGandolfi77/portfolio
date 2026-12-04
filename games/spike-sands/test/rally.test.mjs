import test from 'node:test';
import assert from 'node:assert/strict';
import { readGLB } from './glb.mjs';
import { shotFor, openSide, SETTER_Z, clearApex } from '../js/shots.js';
import { aim, createBall, predict, stepBall } from '../js/ball.js';
import { createGame } from '../js/match.js';
import { createRally } from '../js/rally.js';
import { rng } from '../js/drill.js';
import { decide, LEVELS } from '../js/ai.js';

const j = readGLB(new URL('../models/players.glb', import.meta.url).pathname).json;
const C = JSON.parse(j.nodes.find((n) => n.extras?.role === 'athletes').extras.contacts);
const S = { power: 3, touch: 3, jump: 3, speed: 3 };
const land = (from, to, apex) => { const b = createBall(from, aim(from, to, apex).v); const ev = []; for (let t = 0; t < 6 && !b.landed; t += 1 / 120) ev.push(...stepBall(b, 1 / 120)); return { ev, p: b.p }; };

test('shots: a perfect serve lands in the far court, a perfect spike goes where the swipe says, and both clear the net', () => {
  for (const side of [1, -1]) for (const dir of ['left', 'right', null]) {
    for (const [kind, from] of [['serve', [0, 2.1, side * 9.4]], ['spike', [0, 2.74, side * 0.9]]]) {
      const r = rng(5), s = shotFor({ kind, band: 'perfect', dir, from, side, stats: S, rand: r }), l = land(from, s.to, s.apex);
      assert.ok(!l.ev.some((e) => e.type === 'net' || e.type === 'antenna'), `${kind} ${dir} side ${side}: ${l.ev.map((e) => e.type)}`);
      assert.ok(Math.sign(l.p[2]) === -side && Math.abs(l.p[2]) < 8.2 && Math.abs(l.p[0]) < 4.2, `${kind} ${dir}: landed ${l.p}`);
      if (dir === 'left') assert.ok(l.p[0] < -1.5); if (dir === 'right') assert.ok(l.p[0] > 1.5);
    }
  }
});
test('shots: weaker bands spread the ball more and a dig goes towards the setter on its own side', () => {
  const sp = (band) => { const xs = []; for (let i = 0; i < 60; i++) xs.push(shotFor({ kind: 'dig', band, from: [0, 0.66, 4], side: 1, stats: S, rand: rng(i + 1), aimAt: [0, 1.9, SETTER_Z] }).to); return Math.max(...xs.map((p) => Math.hypot(p[0], p[2] - SETTER_Z))); };
  assert.ok(sp('perfect') < sp('good') && sp('good') < sp('weak') && sp('weak') < sp('miss')); assert.ok(sp('perfect') < 0.16);
  for (let i = 0; i < 40; i++) assert.ok(shotFor({ kind: 'dig', band: 'miss', from: [0, 0.66, 4], side: 1, stats: S, rand: rng(i + 9), aimAt: [0, 1.9, SETTER_Z] }).to[2] >= 0.6, 'a dig never goes to the other side');
});
test('shots: an attack picks the depth farthest from the defenders and openSide() reads the open court', () => {
  const foes = [[-1.6, -4.2], [1.6, -4.2]], to = shotFor({ kind: 'spike', band: 'perfect', dir: 'left', from: [0, 2.74, 0.9], side: 1, stats: S, rand: rng(3), foes }).to;
  assert.ok(Math.hypot(to[0] + 1.6, to[2] + 4.2) > 2.2, `target ${to}`);
  assert.equal(openSide([[-3, -4], [-1, -4]], 1), 'right'); assert.equal(openSide([[1, -4], [3, -4]], 1), 'left');
});
test('AI: seeded decisions, bands follow the level weights, a read overrides the direction', () => {
  assert.deepEqual(decide('base', 'attack', rng(4)), decide('base', 'attack', rng(4)));
  const r = rng(1), n = {}; for (let i = 0; i < 4000; i++) { const b = decide('base', 'x', r).band; n[b] = (n[b] || 0) + 1; }
  for (const [b, w] of LEVELS.base.weights) assert.ok(Math.abs(n[b] / 4000 - w) < 0.03, b);
  assert.equal(decide('base', 'x', rng(1), 'perfect').band, 'perfect');
  let read = 0; for (let i = 0; i < 400; i++) if (decide('base', 'attack', rng(i + 1), null, 'left').dir === 'left') read++; assert.ok(read > 300);
});

const mk = (extra = {}) => createGame({ contacts: C, athletes: [[S, S], [S, S]], seed: 3, ...extra });
const play = (g, until, maxT = 600) => { const evs = []; let t = 0; while (t < maxT) { const e = g.step(1 / 60); evs.push(...e); t += 1 / 60; if (until(e, evs)) break; } return evs; };

test('one rally played by bots: serve, receive, set, attack in order, three touches at most per side, and it ends in a point', () => {
  const g = mk({ bot: 'perfect' }); g.begin(true);
  const evs = play(g, (e) => e.some((x) => x.type === 'point')), touches = evs.filter((e) => e.type === 'touch');
  assert.equal(touches[0].kind, 'serve'); assert.equal(touches[1].kind, 'dig'); assert.equal(touches[2].kind, 'set'); assert.ok(['spike', 'shot'].includes(touches[3].kind));
  let run = 0, prev = -1, lastP = -1; for (const t of touches) { run = t.team === prev ? run + 1 : 1; assert.ok(run <= 3); if (run > 1) assert.notEqual(t.player, lastP, 'no double hit'); prev = t.team; lastP = t.player; }
  assert.ok(evs.some((e) => e.type === 'anim' && e.clip === 'serve_float')); assert.equal(evs.filter((e) => e.type === 'point').length, 1);
});
test('the same seed gives the same match; another seed does not', () => {
  const sig = (seed) => { const g = mk({ seed, human: [false, false] }); g.begin(true); return play(g, (e) => e.some((x) => x.type === 'point'), 300).filter((e) => e.type === 'touch').map((e) => `${e.team}${e.kind}${e.band}${e.p.map((x) => x.toFixed(2))}`).join('|'); };
  assert.equal(sig(11), sig(11)); assert.notEqual(sig(11), sig(12));
});
test('a whole one-set match ends 21 with two points ahead; sides change every 7 points; a short set ends at 11', () => {
  const g = mk({ bot: 'perfect', seed: 2 }); g.begin(true);
  const evs = play(g, (e) => e.some((x) => x.type === 'matchOver'), 4000), over = evs.find((e) => e.type === 'matchOver');
  assert.ok(over && over.winner === 0); const [a, b] = over.score; assert.ok(a >= 21 && a - b >= 2);
  const scores = evs.filter((e) => e.type === 'score'); assert.equal(scores.length, a + b);
  const switches = evs.filter((e) => e.type === 'sideSwitch'); assert.equal(switches.length, Math.floor((a + b - 1) / 7) + (((a + b) % 7 === 0) ? 1 : 0) - (((a + b) % 7 === 0) ? 1 : 0), 'a change every 7 points');
  const s = mk({ bot: 'perfect', seed: 4, to: 11 }); s.begin(true); const e2 = play(s, (e) => e.some((x) => x.type === 'matchOver'), 3000).find((e) => e.type === 'matchOver'); assert.ok(e2.score[0] >= 11);
});
test('fairness: perfect timing beats the base AI, "miss" timing loses, and a weak player does not win', () => {
  const run = (bot, n) => { let w = 0; for (let s = 1; s <= n; s++) { const g = mk({ bot, seed: s, to: 11 }); g.begin(true); const o = play(g, (e) => e.some((x) => x.type === 'matchOver'), 3000).find((e) => e.type === 'matchOver'); if (o && o.winner === 0) w++; } return w; };
  assert.ok(run('perfect', 6) >= 5); assert.equal(run('miss', 4), 0); assert.ok(run('weak', 6) <= 1);
});
test('a human who never taps loses the rally: the touch resolves as a miss', () => {
  const g = mk({ human: [true, false] }); g.begin(true); const evs = play(g, (e) => e.some((x) => x.type === 'point'), 200);
  assert.ok(evs.some((e) => e.type === 'point')); const p = evs.find((e) => e.type === 'point'); assert.ok(p.winner === 1 || p.reason !== 'in');
});
test('a human tap near the contact time is judged: perfect timing gives a perfect touch, an early tap is ignored', () => {
  const g = mk({ human: [true, false] }); g.begin(true); g.rally.start({ serving: 0, server: 0, snap: true });
  let t = 0; while (!g.rally.plan && t < 10) { g.step(1 / 60); t += 1 / 60; }
  const pl = g.rally.plan; assert.equal(pl.kind, 'serve'); assert.equal(g.rally.ring(), null, 'no ring before the toss');
  while (g.rally.clock <= pl.clipAt) g.step(1 / 60); assert.ok(g.rally.ring() && g.rally.ring().tc === pl.tc, 'the ring appears with the toss');
  const clock = () => g.rally.clock;
  g.step(1 / 60, [{ type: 'down', t: clock() }, { type: 'gesture', kind: 'tap', dir: null, short: false, t: clock(), tEnd: clock() }]);     // far too early
  assert.equal(pl.gesture, null);
  const evs = []; while (clock() < pl.tc - 1 / 60) evs.push(...g.step(1 / 60));
  evs.push(...g.step(1 / 60, [{ type: 'down', t: pl.tc }, { type: 'gesture', kind: 'swipe', dir: 'right', short: false, t: pl.tc - 0.1, tEnd: pl.tc }]));
  while (!evs.some((e) => e.type === 'touch') && clock() < pl.tc + 1) evs.push(...g.step(1 / 60));
  const touch = evs.find((e) => e.type === 'touch'); assert.equal(touch.kind, 'serve'); assert.equal(touch.band, 'perfect');
  const after = predict(g.rally.ball, 0.3); assert.ok(after && after.p[0] > 0.5, `the swipe sent the serve to the right: ${after && after.p}`);
});
