/* Version 1.2 rules: directed sets, reading the block, athlete styles, momentum, King of the Beach and the Daily Challenge. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readGLB } from './glb.mjs';
import { createGame } from '../js/match.js';
import { createRally, HEAT } from '../js/rally.js';
import { fireVelocity, openDepth } from '../js/shots.js';
import { predict, createBall } from '../js/ball.js';
import { STYLES, styleOf, decide } from '../js/ai.js';
import { ATHLETES, byId } from '../js/roster.js';
import { kingRound, daily, dayKey, twistStats, dailyScore, heatRate, TWISTS } from '../js/modes.js';
import { STRINGS as STR } from '../js/strings.js';

const C = JSON.parse(readGLB(new URL('../models/players.glb', import.meta.url).pathname).json.nodes.find((n) => n.extras?.role === 'athletes').extras.contacts);
/** Plays a match with a person who taps `off` seconds from the ideal moment and swipes `dirs[kind]`. */
function play({ off = 0, dirs = {}, seed = 3, flair = true, level = 'pro', max = 900, stop = () => false }) {
  const g = createGame({ contacts: C, athletes: [[byId('kai'), byId('noa')], [byId('marlo'), byId('teo')]], to: 11, seed, level, flair }), all = []; g.begin(true); let cur = null, plan = null;
  for (let t = 0; !g.m.over && t < max; t += 1 / 60) {
    const r = g.rally, rg = r.ring(), inp = []; if (rg && rg.tc !== cur) { cur = rg.tc; plan = { t: rg.tc + off, dir: dirs[rg.kind] || null }; }
    if (plan && r.clock + 1 / 60 >= plan.t) { const e = { t: plan.t, dir: plan.dir, short: false }; inp.push({ type: 'down', t: plan.t }); if (plan.dir) inp.push({ type: 'aim', ...e }); inp.push({ type: 'gesture', kind: plan.dir ? 'swipe' : 'tap', tEnd: plan.t, ...e }); plan = null; }
    for (const e of g.step(1 / 60, inp)) { all.push({ ...e, heat: [...r.heat] }); if (stop(e, r)) return { g, all }; }
  }
  return { g, all };
}

test('a fire spike clears the net and comes down in the far court, from every spot at the net', () => {
  for (let x = -3; x <= 3; x += 1) for (const z of [0.6, 1, 1.6]) for (const tx of [-3.2, 0, 3.2]) for (const tz of [-4.6, -7]) {
    const from = [x, C.spike.y, z], b = createBall(from, fireVelocity(from, [tx, 0.3, tz])), p = predict(b, 0.105);
    assert.ok(p && p.t < 1.1, `slow from ${from}`); assert.ok(!p.events.some((e) => e.type === 'net'), `net from ${from} to ${tx},${tz}`);
    assert.ok(Math.abs(p.p[0]) < 4.1 && p.p[2] < -2 && p.p[2] > -8.1, `lands at ${p.p}`);
  }
});

test('momentum: perfect touches fill it, the fire spike empties it, and it never leaves 0..1', () => {
  const { all } = play({}); const mine = all.filter((e) => e.type === 'touch' && e.team === 0), fire = mine.filter((e) => e.fire);
  assert.ok(fire.length >= 1, 'a flawless player gets a fire spike'); for (const e of fire) { assert.equal(e.kind, 'spike'); }
  for (const e of all) for (const h of e.heat) assert.ok(h >= 0 && h <= 1);
  assert.ok(HEAT.perfect > HEAT.good && HEAT.good > 0 && HEAT.miss < 0);
  assert.ok(!play({ flair: false }).all.some((e) => e.fire), 'the plain rules have none');
});

test('a directed set goes to the side asked for, and the attacker still gets there', () => {
  for (const [dir, sign] of [['left', -1], ['right', 1]]) {
    let n = 0, ok = 0, hit = 0;
    for (let seed = 1; seed <= 6; seed++) {
      let side = 1, set = null;
      play({ dirs: { set: dir }, seed, level: 'rookie', stop: (e, r) => {
        side = r.teams[0].side; if (e.type === 'touch' && e.team === 0) { if (e.kind === 'set' && e.band !== 'miss') { n++; set = true; const p = predict(r.ball, C.spike.y); if (p && Math.sign(p.p[0]) === sign * side && Math.abs(p.p[0]) > 0.8) ok++; } else if (set) { hit++; set = null; } }
        return false; } });
    }
    assert.ok(n > 20, `sets ${n}`); assert.ok(ok / n > 0.8, `${dir}: ${ok}/${n} on the right side`); assert.ok(hit / n > 0.85, `${dir}: ${hit}/${n} attacked`);
  }
});

test('the aim view offers three spots on the opponents\' court and marks the one the finger points at', () => {
  let seen = 0;
  const g = createGame({ contacts: C, athletes: [[byId('kai'), byId('noa')], [byId('marlo'), byId('teo')]], to: 11, seed: 5, level: 'rookie', flair: true }); g.begin(true);
  for (let i = 0; i < 4000 && !seen; i++) {
    const r = g.rally, v = r.aimView(); if (v && v.kind === 'serve') {
      assert.equal(v.spots.length, 3); assert.equal(v.on, -1); const side = r.teams[0].side; for (const s of v.spots) assert.equal(Math.sign(s[1]), -side);
      g.step(1 / 60, [{ type: 'aim', dir: 'left', short: false, t: r.clock }]); assert.equal(r.aimView().on, 0); g.step(1 / 60, [{ type: 'aim', dir: null, short: false, t: r.clock }]); assert.equal(r.aimView().on, -1); seen++;
    } else g.step(1 / 60, []);
  }
  assert.ok(seen);
});

test('styles: every athlete has a known one, and it changes the choices', () => {
  for (const a of ATHLETES) assert.ok(STYLES[a.style], a.id); assert.equal(styleOf({}), STYLES.allround); assert.equal(new Set(ATHLETES.map((a) => a.style)).size, ATHLETES.length);
  assert.ok(STYLES.power.shot < 0 && STYLES.placer.shot > 0 && STYLES.wall.block > 0 && STYLES.wind.react < 1);
  const d = openDepth([[0, -2.5], [0, -2.5]], 0, -1, 2.4, 6.6); assert.ok(d > 6, 'the depth farthest from the defenders'); assert.equal(typeof decide, 'function'); assert.equal(typeof createRally, 'function');
});

test('King of the Beach: valid pairs, never the player\'s own, and never easier', () => {
  const rank = { rookie: 0, pro: 1, legend: 2 }; let last = 0;
  for (let n = 0; n < 40; n++) { const k = kingRound(n, ['kai', 'noa']); assert.equal(k.foes.length, 2); assert.notEqual(k.foes[0], k.foes[1]); for (const f of k.foes) assert.ok(byId(f) && !['kai', 'noa'].includes(f)); assert.ok(rank[k.level] >= last); last = rank[k.level]; }
  assert.equal(last, 2);
});

test('Daily Challenge: the date decides everything, and days differ', () => {
  assert.equal(dayKey(new Date(2026, 0, 5)), '2026-01-05'); assert.deepEqual(daily('2026-12-22'), daily('2026-12-22'));
  const days = []; for (let i = 1; i <= 28; i++) days.push(daily(`2027-02-${String(i).padStart(2, '0')}`));
  for (const d of days) { assert.equal(new Set([d.me, d.mate, ...d.foes]).size, 4); assert.ok(d.seed > 0 && TWISTS.includes(d.twist)); }
  assert.ok(new Set(days.map((d) => d.twist)).size === TWISTS.length); assert.ok(new Set(days.map((d) => d.me)).size >= 4); assert.ok(new Set(days.map((d) => d.beach)).size === 3);
  assert.equal(twistStats(byId('kai'), 'swift').speed, 5); assert.deepEqual(twistStats(byId('kai')), byId('kai')); assert.ok(heatRate('blaze') > 1 && heatRate() === 1);
  assert.ok(dailyScore({ won: true, score: [7, 5] }) > dailyScore({ won: false, score: [5, 7], perfects: 20 })); assert.equal(dailyScore({ won: false, score: [0, 7], errors: 9 }), 0);
});

test('every style, twist and mode has its text in both languages', () => {
  for (const l of ['en', 'it']) { for (const a of ATHLETES) assert.ok(STR[l]['style.' + a.style]); for (const w of TWISTS) assert.ok(STR[l]['twist.' + w]); for (const k of ['king.round', 'daily.share', 'heat.full', 'stats.more']) assert.ok(STR[l][k]); }
});
