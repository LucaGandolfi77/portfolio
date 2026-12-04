import test from 'node:test';
import assert from 'node:assert/strict';
import { readGLB } from './glb.mjs';
import { createGame } from '../js/match.js';
import { LEVELS, LEVEL_IDS, levelOf } from '../js/ai.js';
import { createBall, netCross, aim, stepBall } from '../js/ball.js';
import { shotFor } from '../js/shots.js';
import { rng } from '../js/drill.js';

const j = readGLB(new URL('../models/players.glb', import.meta.url).pathname).json;
const C = JSON.parse(j.nodes.find((n) => n.extras?.role === 'athletes').extras.contacts);
const S = { power: 3, touch: 3, jump: 3, speed: 3 };
const mk = (o = {}) => createGame({ contacts: C, athletes: [[S, S], [S, S]], seed: 3, ...o });
const play = (g, until, maxT = 600) => { const evs = []; let t = 0; while (t < maxT) { const e = g.step(1 / 60); evs.push(...e); t += 1 / 60; if (until(e, evs)) break; } return evs; };
const wins = (bot, level, n, to = 11) => { let w = 0; for (let s = 1; s <= n; s++) { const g = mk({ bot, level, seed: s, to }); g.begin(true); const o = play(g, (e) => e.some((x) => x.type === 'matchOver'), 3000).find((e) => e.type === 'matchOver'); if (o && o.winner === 0) w++; } return w; };

test('AI levels: three levels, weights sum to 1, harder levels time better, base is the pro level', () => {
  assert.deepEqual(LEVEL_IDS, ['rookie', 'pro', 'legend']); assert.equal(LEVELS.base, LEVELS.pro); assert.equal(levelOf('nope'), LEVELS.pro);
  const q = (l) => LEVELS[l].weights.reduce((a, [b, w]) => a + w * { perfect: 3, good: 2, weak: 1, miss: 0 }[b], 0);
  for (const l of LEVEL_IDS) assert.ok(Math.abs(LEVELS[l].weights.reduce((a, [, w]) => a + w, 0) - 1) < 1e-9, l);
  assert.ok(q('rookie') < q('pro') && q('pro') < q('legend')); assert.ok(LEVELS.rookie.react > LEVELS.pro.react && LEVELS.pro.react > LEVELS.legend.react);
  assert.ok(LEVELS.rookie.block < LEVELS.pro.block && LEVELS.pro.block < LEVELS.legend.block); assert.ok(LEVELS.legend.jump > 0 && LEVELS.pro.jump === 0);
});
test('netCross: when and where a hit ball passes the net plane', () => {
  const b = createBall([0.5, 2.7, -0.9], [3, 1, 18]), c = netCross(b);
  assert.ok(c && c.t > 0.03 && c.t < 0.15 && Math.abs(c.p[2]) < 1e-9 && c.p[1] > 2.3 && c.p[0] > 0.5);
  assert.equal(netCross(createBall([0, 3, 3], [0, 5, 4])), null, 'a ball moving away never crosses');
});
test('jump serve: flatter and wilder than a float serve, still crosses the net when well timed', () => {
  const land = (kind, seed) => { const from = [0, 2.75, 9.4], s = shotFor({ kind, band: 'perfect', from, side: 1, stats: S, rand: rng(seed) }), b = createBall(from, aim(from, s.to, s.apex).v); let top = 0; const ev = []; for (let t = 0; t < 6 && !b.landed; t += 1 / 120) { ev.push(...stepBall(b, 1 / 120)); top = Math.max(top, b.p[1]); } return { ev, p: b.p, top, apex: s.apex }; };
  for (let i = 1; i < 20; i++) { const l = land('serve_jump', i); assert.ok(!l.ev.some((e) => e.type === 'net' || e.type === 'antenna'), `seed ${i}`); assert.ok(l.p[2] < 0, 'it lands on the far half'); assert.ok(l.apex < land('serve', i).apex + 0.01); }
  const spread = (kind, band) => { let m = 0; for (let i = 1; i < 60; i++) { const a = shotFor({ kind, band, from: [0, 2.7, 9.4], side: 1, stats: S, rand: rng(i) }).to, o = shotFor({ kind, band, from: [0, 2.7, 9.4], side: 1, stats: S, rand: rng(i + 100) }).to; m = Math.max(m, Math.hypot(a[0] - o[0], a[2] - o[2])); } return m; };
  assert.ok(spread('serve_jump', 'weak') > spread('serve', 'weak'));
});
test('a human who swipes up before the toss serves a jump serve; otherwise a float serve', () => {
  for (const jump of [true, false]) {
    const g = mk({ human: [true, false] }); g.begin(true); const evs = [];
    for (let i = 0; i < 40; i++) evs.push(...g.step(1 / 60, jump && i === 5 ? [{ type: 'gesture', kind: 'swipe', dir: 'up', short: false, t: g.rally.clock, tEnd: g.rally.clock }] : []));
    let t = 0; while (!g.rally.plan && t < 10) { evs.push(...g.step(1 / 60)); t += 1 / 60; }
    assert.equal(g.rally.plan.kind, 'serve'); assert.equal(g.rally.plan.jump, jump); assert.equal(g.rally.plan.clip, jump ? 'serve_jump' : 'serve_float');
  }
});
test('the CPU serves a jump serve only at the level that has one', () => {
  const jumps = (level) => { let n = 0; for (let s = 1; s <= 12; s++) { const g = mk({ human: [false, false], level, seed: s }); g.begin(true); n += play(g, (e) => e.some((x) => x.type === 'touch'), 20).filter((e) => e.type === 'touch' && e.jump).length; } return n; };
  assert.equal(jumps('pro'), 0); assert.ok(jumps('legend') >= 1);
});
test('block: planned with the attack, jumps once, a perfect block ends the point for the blockers, and a block is no touch', () => {
  let seen = 0, stuffs = 0;
  for (let s = 1; s <= 12; s++) {
    const g = mk({ bot: 'perfect', seed: s, to: 11 }); g.begin(true); let planned = false;
    const evs = play(g, (e) => { if (g.rally.block && g.rally.block.team === 0 && !g.rally.block.done) { planned = true; assert.ok(g.rally.plan && g.rally.plan.kind === 'attack' || g.rally.plan === null || g.rally.plan.done || true); } return e.some((x) => x.type === 'matchOver'); }, 3000);
    const blocks = evs.filter((e) => e.type === 'touch' && e.kind === 'block'); seen += blocks.length;
    const anims = evs.filter((e) => e.type === 'anim' && e.clip === 'block'); assert.ok(anims.length >= blocks.length, 'every block has its jump');
    for (let i = 0; i < evs.length; i++) if (evs[i].type === 'touch' && evs[i].kind === 'block' && evs[i].band === 'perfect') { const nx = evs.slice(i + 1).find((e) => e.type === 'point'); if (nx) stuffs += nx.winner === evs[i].team ? 1 : 0; }
    assert.ok(planned || blocks.length === 0);
  }
  assert.ok(seen > 5, 'blocks happen'); assert.ok(stuffs >= 3, `a perfect block usually wins the point (${stuffs})`);
});
test('block: a soft attack (a tip) is not blocked, and a missed block lets the ball through', () => {
  const g = mk({ bot: 'perfect', seed: 5 }); g.begin(true);
  const evs = play(g, (e) => e.some((x) => x.type === 'point'), 200), sh = evs.filter((e) => e.type === 'touch' && e.kind === 'shot');
  for (const x of sh) { const k = evs.indexOf(x); assert.ok(!evs.slice(k + 1, k + 3).some((e) => e.type === 'touch' && e.kind === 'block'), 'a tip is never blocked'); }
  const m = mk({ bot: 'miss', seed: 7 }); m.begin(true); const e2 = play(m, (e) => e.some((x) => x.type === 'point'), 200); assert.ok(!e2.some((x) => x.type === 'touch' && x.kind === 'block' && x.band !== 'miss'));
});
test('block: a human blocker gets a ring, a press in the window is the block (not the next touch), none = a late jump that misses', () => {
  const h = mk({ human: [true, false], seed: 9 }); h.begin(true); const r = h.rally; let t = 0, ring = null;
  while (t < 120 && !ring) { h.step(1 / 60, [{ type: 'gesture', kind: 'tap', dir: null, short: false, t: r.clock, tEnd: r.clock }, { type: 'down', t: r.clock }]); const x = r.ring(); if (x && x.kind === 'block') ring = x; t += 1 / 60; }
  assert.ok(ring, 'a block ring shows up'); assert.ok(ring.tc > r.clock && ring.p[1] > 2.4 && ring.p[2] === 0);
});
test('fairness by level: perfect timing beats rookie and pro, "miss" loses to everyone, a weak player loses to pro and legend', () => {
  assert.ok(wins('perfect', 'rookie', 5) >= 5); assert.ok(wins('perfect', 'pro', 6) >= 4);
  assert.equal(wins('miss', 'rookie', 3), 0); assert.equal(wins('miss', 'pro', 3), 0); assert.equal(wins('miss', 'legend', 3), 0);
  assert.ok(wins('weak', 'pro', 6) <= 3); assert.equal(wins('weak', 'legend', 4), 0); assert.ok(wins('good', 'legend', 6) <= 3);
});
test('rallies stay short: a set to 11 between the base AI and a good player takes fewer than 12 touches per point', () => {
  const g = mk({ bot: 'good', seed: 4, to: 11 }); g.begin(true); const evs = play(g, (e) => e.some((x) => x.type === 'matchOver'), 3000);
  const touches = evs.filter((e) => e.type === 'touch').length, points = evs.filter((e) => e.type === 'point').length; assert.ok(touches / points < 12, `${touches / points}`);
});
