import { test } from 'node:test'; import assert from 'node:assert/strict';
import { buildCity } from '../src/data/city.js'; import { World } from '../src/sim/world.js'; import { hunt } from './_bot.mjs'; import { QUESTS } from '../src/data/quests.js';
const L = buildCity(), W = new World(L); W.buildNav();
/** The great three, fought for real, where the story puts them and with the company they call. */
function fightBoss(kind, seed, o = {}) { const s = Object.values(QUESTS).flatMap((q) => q.steps).find((q) => q.k === 'boss' && q.kind === kind); return hunt(L, W, { kind, seed, limit: 240, keep: 11, at: { x: s.at.x, y: s.at.y || 0, z: s.at.z - 14, yaw: 0 }, setup: (sim) => { sim.bossFight(kind, { ...s.at, arena: s.arena, adds: s.adds }); sim.ammo.tisana = 4; }, ...o }); }
test('the gentle mode lends the notes to whoever cannot find them', () => { for (const kind of ['melma', 'bordone', 'organo']) for (const seed of [1, 2]) { const r = fightBoss(kind, seed, { difficulty: 'storia', reads: false, limit: 420 }); if (process.env.SHOW) console.log('mashing', kind, r.result, r.t, Math.round(r.dmg)); assert.ok(['clean', 'burst'].includes(r.result), `${kind} ${seed}: ${r.result} ${r.t}`); } });
const N = +(process.env.SEEDS || 4);
for (const kind of ['melma', 'bordone', 'organo']) test(`${kind}: can be beaten by whoever listens, and not in a moment`, () => {
  const run = (o) => Array.from({ length: N }, (_, i) => fightBoss(kind, i + 1, o)), hard = run(), soft = run({ difficulty: 'storia' }), won = (r) => r.filter((q) => q.result === 'clean' || q.result === 'burst'), say = (r) => r.map((q) => `${q.result} ${q.t}s -${Math.round(q.dmg)}`).join(', ');
  if (process.env.SHOW) console.log(kind, '|', say(hard), '|', say(soft));
  assert.ok(won(hard).length >= N * 0.5, say(hard)); assert.equal(won(soft).length, N, say(soft)); for (const q of [...won(hard), ...won(soft)]) assert.ok(q.t > 25, say([q]));
});
