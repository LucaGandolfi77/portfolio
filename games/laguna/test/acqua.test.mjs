// The water can be changed whenever the player likes, from anywhere, and that opens no way to farm things.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { Sim, STILL, NODES } from '../src/sim/sim.js'; import * as W from '../src/sim/world.js'; import { migrate } from '../src/sim/save.js';
import { STEPS } from '../src/data/story.js';
const F = JSON.parse(fs.readFileSync(new URL('./fixtures/saves-0.3.json', import.meta.url))), load = (k) => { const d = migrate(structuredClone(F[k])); return new Sim(d.seed, d); };
const run = (s, t) => { for (let i = 0; i < t * 10; i++) s.tick(0.1); };

test('before the first turn the water stays; the first turn is by hand', () => {
  const s = new Sim(3); assert.equal(s.canCall(), false); assert.equal(s.turn(0), false);
  s.s.step = STEPS.indexOf('ruota'); assert.equal(s.turn(0), false, 'from the pier'); [s.s.player.x, s.s.player.z] = W.PLACES.ruota; assert.equal(s.turn(2), false, 'Ide asked for low'); assert.equal(s.turn(0), true); assert.equal(s.step, 'relitto');
});
test('then as often as you like, from anywhere, indoors too, always on open ground', () => {
  const s = load('storia'); let n = 0;
  for (const [x, z] of [[0, 2], [30, 26], [-40, 20], [0, 40]]) { const c = W.nearestOpen(x, z, s.s.level); s.s.player.x = W.cellX(c); s.s.player.z = W.cellZ(c); for (const l of [0, 2, 1, 0, 1, 2]) { if (l === s.s.level) continue; assert.equal(s.turn(l), true); n++; assert.ok(W.passable(W.cellOf(s.s.player.x, s.s.player.z), l)); run(s, 0.3); } }
  s.s.player.in = true; assert.equal(s.turn(s.s.level ? 0 : 1), true); assert.ok(n > 18);
});
test('changing the water forgets a route worked out for the old one', () => { const s = load('storia'); s.turn(1); assert.ok(s.walkTo(0, 0)); s.turn(2); assert.equal(s.path, null); assert.equal(s.goal, null); });
test('a wish wants the water to rest: running through the levels earns one knot at most, and not at once', () => {
  const s = load('storia'); s.s.phase = 1; s.s.t = 0; s.s.wishes = [0, 1, 2, 3].map((p) => ({ who: ['ide', 'vasco', 'bruna', 'olmo'][p], level: 0, met: false })); s.turn(2); const k = s.s.knots;
  for (let i = 0; i < 6; i++) { s.turn(0); run(s, 1); s.turn(2); run(s, 1); } assert.equal(s.s.knots, k); s.turn(0); run(s, STILL + 1); assert.equal(s.s.knots, k + 1); for (let i = 0; i < 4; i++) { s.turn(1); s.turn(0); run(s, STILL + 1); } assert.equal(s.s.knots, k + 1);
});
test('the tide gives back what was gathered only at the next bell', () => {
  const s = load('storia'), n = NODES.find((q) => q.type === 'legno'); s.s.t = 0; s.turn(0); s.s.taken[n.id] = 1; for (let i = 0; i < 5; i++) { s.turn(2); s.turn(0); } assert.ok(s.s.taken[n.id]); s.wait(); assert.ok(!s.s.taken[n.id]);
});
test('after the ending the choice lasts until the player goes back to the Pact', () => {
  const s = load('finita'); s.backToPact(); run(s, 3); assert.equal(s.s.level, s.s.pact[s.s.phase]); const l = (s.s.level + 1) % 3; s.turn(l); for (let i = 0; i < 9; i++) { s.wait(); run(s, 3); assert.equal(s.s.level, l); } s.backToPact(); run(s, 3); assert.equal(s.s.level, s.s.pact[s.s.phase]);
});
