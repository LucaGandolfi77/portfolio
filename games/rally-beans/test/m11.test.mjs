import test from 'node:test';
import assert from 'node:assert/strict';
import { MatchGame } from '../js/match.js';
import { POWER_IDS, POWERUPS, hotFactor, rollPowerup, gravityFor, GRAVITIES, MODES, speedFactor, windowFactor, isGhost } from '../js/party.js';
import { say, setLang } from '../js/strings.js';

const lcg = (seed) => { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };
const ev = (tPeak, o = {}) => ({ tPeak, power: 1, spin: 'topspin', kind: 'drive', ...o });

/** Two humans: each side swings at the contact time (±noise) with the given skill. */
function play(g, { seed = 1, noise = 40, skip = { p: 0, o: 0 }, maxMs = 900000 } = {}) {
  const r = lcg(seed); let t = 1000; const done = []; g.start(t); const log = { reasons: {}, hits: { p: 0, o: 0 } };
  for (; t < 1000 + maxMs; t += 8) {
    for (const e of g.update(t)) { if (e.type === 'point') log.reasons[e.reason] = (log.reasons[e.reason] || 0) + 1; if (e.type === 'match') done.push(e); }
    if (done.length) break;
    const p = g.plan;
    if (p && !p.__done && t >= p.tc + (r() - 0.5) * 2 * noise) { p.__done = true; if (r() >= skip[p.who]) { const res = g.swing(ev(p.tc + (r() - 0.5) * 2 * noise), t, p.who); if (res.type === 'hit') log.hits[p.who]++; } }
  }
  return { match: done[0], log, t };
}

test('versus: the far player can serve and return, and two humans finish a match', () => {
  const g = new MatchGame({ versus: true, games: 1, rng: lcg(7), names: ['Ana', 'Ben'] });
  const { match, log } = play(g, { seed: 3, noise: 150, skip: { p: 0.2, o: 0.2 } });
  assert.ok(match, 'the match finished'); assert.ok(log.hits.p > 3 && log.hits.o > 3, JSON.stringify(log.hits));
  assert.deepEqual(match.board.names, ['Ana', 'Ben']);
});
test('versus: if the far player never swings, the near player wins; if only the near player never swings, the far one does', () => {
  const a = play(new MatchGame({ versus: true, games: 1, rng: lcg(2) }), { seed: 4, skip: { p: 0, o: 1 } });
  assert.equal(a.match.winner, 0);
  const b = play(new MatchGame({ versus: true, games: 1, rng: lcg(2) }), { seed: 4, skip: { p: 1, o: 0 } });
  assert.equal(b.match.winner, 1);
});
test('versus: swings for the wrong side are ignored, and without versus the far side cannot be played', () => {
  const g = new MatchGame({ versus: true, games: 1, rng: lcg(1) }); g.start(0);
  for (let t = 0; t < 4000 && !g.plan; t += 8) g.update(t);
  assert.ok(g.plan); const wrong = g.plan.who === 'p' ? 'o' : 'p';
  assert.equal(g.swing(ev(g.plan.tc), g.plan.tc, wrong).type, 'ignored');
  const h = new MatchGame({ games: 1, rng: lcg(1) }); h.start(0); for (let t = 0; t < 4000; t += 8) h.update(t);
  assert.equal(h.swing(ev(1), 1, 'o').type, 'ignored');
});
test('the far player hits towards the near side, and left and right are mirrored for them', () => {
  const g = new MatchGame({ versus: true, games: 3, rng: lcg(5) }); g.start(0); let t = 0;
  // let P1 serve (first server), then make P2 return and inspect the ball direction
  for (; t < 20000; t += 8) { g.update(t); const p = g.plan; if (p && p.who === 'p' && !p.__d) { p.__d = 1; g.swing(ev(p.tc), t, 'p'); } if (g.plan && g.plan.who === 'o') break; }
  assert.ok(g.plan && g.plan.who === 'o'); const p = g.plan;
  for (; t < p.tc; t += 8) g.update(t);
  g.swing(ev(p.tc), t, 'o'); assert.ok(g.ball.vz > 0, 'towards the player (+z)'); assert.equal(g.hitter, 'o');
});
test('hot ball makes balls faster as the rally grows, and the factor is capped', () => {
  assert.equal(hotFactor(0), 1); assert.ok(hotFactor(5) > hotFactor(2)); assert.equal(hotFactor(99), 1.6);
  const speeds = (party) => { const g = new MatchGame({ versus: true, games: 1, rng: lcg(9), party }); const out = []; g.start(0); let t = 0; for (; t < 60000 && out.length < 8; t += 8) { g.update(t); const p = g.plan; if (p && !p.__d && t >= p.tc) { p.__d = 1; const r = g.swing(ev(p.tc), t, p.who); if (r.type === 'hit') out.push(r.kmh); } } return out; };
  const plain = speeds(null), hot = speeds(MODES.hot);
  assert.ok(hot.length >= 6 && plain.length >= 6); assert.ok(hot.at(-1) > plain.at(-1), `${hot} vs ${plain}`);
});
test('power-ups: the table is consistent and a rally can carry one', () => {
  assert.deepEqual(POWER_IDS.sort(), ['ghost', 'slow', 'turbo', 'wide']);
  assert.ok(speedFactor('slow') < 1 && speedFactor('turbo') > 1 && speedFactor(null) === 1); assert.ok(windowFactor('wide') > 1 && windowFactor('slow') === 1); assert.ok(isGhost('ghost') && !isGhost('wide'));
  assert.equal(rollPowerup(() => 0.99), null); assert.ok(POWER_IDS.includes(rollPowerup(() => 0.1)));
  const g = new MatchGame({ versus: true, games: 1, rng: lcg(3), party: { powerups: true } }); const seen = new Set();
  for (let k = 0; k < 20; k++) { g.power = null; g.start(0); g.phase = 'dead'; g.next = 0; g.update(10); if (g.power) seen.add(g.power); g.phase = 'idle'; }
  assert.ok(seen.size >= 2, [...seen].join());
});
test('wide power-up widens the windows, ghost hides the ball after the bounce', () => {
  const g = new MatchGame({ versus: true, games: 1, wide: 1 }); g.power = 'wide';
  assert.ok(g._win().ok > g.win.ok && g._win().earlyIgnore === g.win.earlyIgnore); g.power = null; assert.equal(g._win(), g.win);
  g.power = 'ghost'; g.ball = { x: 0, y: 1, z: 0 }; g.phase = 'flight'; g.bounces = 0; assert.ok(g.view.ball); g.bounces = 1; assert.equal(g.view.ball, null);
});
test('gravity surprise changes the physics environment between points', () => {
  const g = new MatchGame({ versus: true, games: 3, rng: lcg(11), party: MODES.gravity }); const seen = new Set();
  for (let k = 0; k < 30; k++) { g._point(k % 2, 'out', 0); seen.add(g.env.gravity); g.phase = 'idle'; g.score.over = false; }
  assert.ok(seen.size >= 3, [...seen].join()); for (const v of seen) assert.ok(GRAVITIES.includes(v));
  assert.ok(GRAVITIES.includes(gravityFor(() => 0.3)));
});
test('announcements for power-ups and gravity are translated', () => {
  setLang('it', false); assert.equal(say('Power-up: slow'), 'Potenziamento: Rallentatore'); assert.equal(say('Gravity: 4'), 'Gravità: 4');
  setLang('en', false); assert.equal(say('Power-up: wide'), 'Power-up: Big racket'); assert.equal(say('Gravity: 13'), 'Gravity: 13');
});
