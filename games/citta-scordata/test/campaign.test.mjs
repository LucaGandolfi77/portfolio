import { test } from 'node:test'; import assert from 'node:assert/strict';
import { buildCity } from '../src/data/city.js'; import { World } from '../src/sim/world.js'; import { Sim } from '../src/sim/sim.js'; import { Quests } from '../src/sim/quests.js';
import { MAIN, SIDE, QUESTS, SKILLS, CONTRACTS, NPCS, UPGRADES } from '../src/data/quests.js'; import { DIALOGUE, BARKS } from '../src/data/story.js'; import { TEXT } from '../src/data/text.js'; import { MACHINES } from '../src/data/machines.js';
import { newGame, finish } from './_play.mjs';
const layout = buildCity(), world = new World(layout); world.buildNav();

test('the whole story can be walked through, saved after every mission and loaded back', () => {
  let sim = newGame(layout, world); sim.quests.begin();
  for (const id of MAIN) { finish(sim, id); const d = JSON.parse(JSON.stringify(sim.quests.pack())); sim = newGame(layout, world); sim.quests.load(d); assert.ok(sim.quests.done(id), id); assert.deepEqual(JSON.parse(JSON.stringify(sim.quests.pack())).state, d.state); }
  assert.equal(sim.quests.ending, 'la'); assert.ok(sim.quests.level >= 5, `level ${sim.quests.level}`);
  for (const id of SIDE) { sim.quests.start(id); finish(sim, id); }
  assert.ok(SIDE.every((q) => sim.quests.done(q))); assert.ok(sim.quests.outfits.size >= 3);
});
test('side missions are offered by somebody who can be found', () => { const sim = newGame(layout, world); for (const q of MAIN) sim.quests.state[q] = { i: 99, done: true }; for (const q of SIDE) { assert.equal(sim.quests.offer(QUESTS[q].giver) !== undefined, true, q); assert.ok(sim.quests.npc(QUESTS[q].giver)); } });
test('every word exists in both languages', () => {
  const miss = []; const two = (k, e) => { if (!e || e.length < 2 || !e[0] || !e[1]) miss.push(k); };
  for (const id in QUESTS) { two(`q.${id}`, TEXT[`q.${id}`]); QUESTS[id].steps.forEach((s, i) => { if (!['say'].includes(s.k)) two(`q.${id}.${i}`, TEXT[`q.${id}.${i}`]); for (const d of [s.d, ...(s.each || [])]) if (d && !DIALOGUE[d]) miss.push(d); if (s.bark) two(s.bark, BARKS[s.bark]); if (s.tip) two('tip.' + s.tip, TEXT['tip.' + s.tip]); if (s.label) two('act.' + s.label, TEXT['act.' + s.label]); }); if (QUESTS[id].giver && !DIALOGUE[id + '.start']) miss.push(id + '.start'); }
  for (const who in NPCS) if (!DIALOGUE['idle.' + who]) miss.push('idle.' + who); for (const k in DIALOGUE) for (const l of DIALOGUE[k]) if (l[0] !== 'choice') two(k, [l[1], l[2]]);
  for (const b in SKILLS) for (const [s] of SKILLS[b]) { two('sk.' + s, TEXT['sk.' + s]); two('sk.' + s + '.d', TEXT['sk.' + s + '.d']); } for (const k in UPGRADES) two('up.' + k, TEXT['up.' + k]); for (const k in MACHINES) { two('m.' + k, TEXT['m.' + k]); two('m.' + k + '.d', TEXT['m.' + k + '.d']); for (const p in MACHINES[k].parts) two(`p.${p}`, TEXT[`p.${p}`]); }
  for (const c in CONTRACTS) two('how.' + CONTRACTS[c].how, TEXT['how.' + CONTRACTS[c].how]); for (const [k, e] of Object.entries(TEXT)) two(k, e); assert.deepEqual(miss, []);
});
test('experience, skills, upgrades and trade', () => {
  const sim = newGame(layout, world), Q = sim.quests; Q.gainXp(400); assert.ok(Q.points >= 2); assert.ok(!Q.learn('ear2')); assert.ok(Q.learn('ear1')); assert.ok(Q.learn('ear2')); assert.ok(sim.stat.listenT > 10);
  sim.bag.valvola = 2; sim.bag.ottone = 8; assert.ok(Q.upgrade('cannetta')); assert.ok(sim.stat.part > 1.1); assert.equal(sim.bag.ottone, 0); sim.coins = 0; assert.ok(!Q.buy('vetro')); sim.bag.ferro = 20; assert.ok(Q.sell('ferro', 20)); assert.ok(Q.buy('vetro'));
});
test('contracts count only the right kind of end, and pay', () => { const sim = newGame(layout, world), Q = sim.quests; Q.take('c1'); const c = sim.coins; for (const how of ['burst', 'clean', 'clean', 'clean']) Q.heard('finish', { kind: 'lavandaia', how }); assert.ok(Q.contracts.c1.done); assert.ok(sim.coins > c); });
test('machines come back to work, but not under her nose', () => { const sim = newGame(layout, world); const n = sim.machines.length; const m = sim.machines.find((q) => q.id === 'lamp1'); m.gone = true; sim.step({}); assert.equal(sim.machines.length, n - 1); sim.quests.dead[0].t = 0; Object.assign(sim.player, { x: 150, z: 150 }); for (let i = 0; i < 130; i++) sim.step({}); assert.equal(sim.machines.length, n); });
test('a broken save is refused', () => { const sim = newGame(layout, world); assert.throws(() => sim.quests.load({})); assert.throws(() => sim.quests.load({ v: 99 })); });
void Sim; void Quests;
