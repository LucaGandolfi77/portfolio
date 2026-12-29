import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { Sim, FAUNA } from '../src/sim/sim.js'; import { Bot } from './bot.mjs'; import * as W from '../src/sim/world.js'; import * as Save from '../src/sim/save.js';
import { QUESTS, SPOTS, QSCENES, OPTIONS, BELL_AT, MAIN, SIDE, CHAPTER1 } from '../src/data/quests.js'; import { PEOPLE } from '../src/data/people.js'; import { ARCS, STEPS } from '../src/data/story.js'; import { MATERIALS, OBJECTS } from '../src/data/items.js'; import { SPECIES } from '../src/data/species.js';
const F = [0, 1, 2].map((l) => W.flood(W.nearestOpen(...W.PLACES.casa, l), l)), OLD = JSON.parse(fs.readFileSync(new URL('./fixtures/saves-0.1.json', import.meta.url)));
const pair = (o, w) => assert.ok(o && o.it && o.en, w);
test('every mission is well formed and written in both languages', () => {
  assert.ok(MAIN.length >= 4 && SIDE.length >= 12); assert.ok(CHAPTER1.length > 3);
  const scene = (k, w) => { assert.ok(QSCENES[k], `${w}: scene ${k}`); for (const [who, it, en] of QSCENES[k]) { assert.ok(who === 'tu' || PEOPLE[who], `${k} ${who}`); assert.ok(it && en, k); } };
  for (const [id, Q] of Object.entries(QUESTS)) {
    pair(Q, id); pair(Q.about, id); assert.ok(PEOPLE[Q.who], id); if (Q.sub) assert.ok(QUESTS[Q.sub] && !QUESTS[Q.sub].sub && (Q.from || 0) < QUESTS[Q.sub].stages.length, id); else scene(Q.start, id); if (Q.need?.quest) assert.ok(QUESTS[Q.need.quest], id);
    for (const g of Q.stages) { if (g.t !== 'choose') pair(g.do, `${id} ${g.t}`); if (g.scene) scene(g.scene, id); for (const k of Object.values(g.scenes || {})) scene(k, id); for (const w of g.who || []) assert.ok(PEOPLE[w], id); for (const k of g.list || []) assert.ok(SPOTS[k], `${id} ${k}`); for (const m of Object.keys(g.bring || {})) assert.ok(MATERIALS[m], `${id} ${m}`); for (const k of g.must || []) assert.ok(SPECIES[k], k); if (g.k) assert.ok(OBJECTS[g.k], g.k); }
  }
  for (const [k, S] of Object.entries(SPOTS)) { pair(S, k); if (S.scene) scene(S.scene, k); } for (const k of Object.keys(BELL_AT)) pair(OPTIONS[k], k);
});
test('a resident whose small job is not done says what is missing', () => {
  for (const [w, a] of Object.entries(ARCS)) if (a.spot) {
    assert.ok(a.todo?.[0] && a.todo?.[1], w); const s = new Sim(3); s.s.step = STEPS.indexOf('bottiglie'); s.s.arcs[w] = 1; Object.assign(s.s.inv, a.bring); s.drain(); s.talk(w); assert.ok(s.drain().some((e) => e.type === 'say' && e.todo && e.who === w), w); assert.equal(s.s.arcs[w], 1);
  }
});
test('every marked spot can be reached and used at the waters it asks for', () => {
  for (const [k, S] of Object.entries(SPOTS)) for (const l of S.levels || [0, 1, 2]) assert.ok(F[l].some((v, c) => v && Math.hypot(W.cellX(c) - S.x, W.cellZ(c) - S.z) < 1.6), `${k} at ${l}`);
  for (const d of W.DOCKS) for (const l of [0, 1, 2]) assert.ok(F[l].some((v, c) => v && Math.hypot(W.cellX(c) - d.x, W.cellZ(c) - d.z) < 1.6), `${d.id} at ${l}`);
});
for (const [seed, end] of [[1, 'piazza'], [2, 'faro'], [3, 'borgo']]) test(`all missions can be finished (seed ${seed}, bell: ${end})`, () => {
  const s = new Sim(seed), b = new Bot(s).story().all(end); assert.deepEqual(Object.keys(QUESTS).filter((k) => !s.questDone(k)), []); assert.equal(s.s.flags.campana, end);
  for (const f of ['vela', 'posta', 'faro']) assert.ok(s.s.flags[f], f); assert.equal(s.offered().length, 0); assert.ok(s.s.day < 45, `day ${s.s.day}`); assert.ok(JSON.stringify(s.save()).length < 50000);
  assert.ok(b.scenes.length > 30);
});
test('a mission saved half way goes on from the same stage', () => {
  const s = new Sim(4), b = new Bot(s).story(); for (let k = 0; k < 12 && !s.s.q.quinta; k++) b.talk(QUESTS.quinta.who); b.talk('ide'); assert.equal(s.s.q.quinta.st, 1); assert.ok(b.spot('soglia'));
  const c = new Sim(4, s.save()); assert.deepEqual(c.s.q, s.s.q); assert.ok(c.spotDone('soglia')); assert.ok(!c.spotDone('torre')); new Bot(c).quest('quinta'); assert.ok(c.questDone('quinta'));
});
test('saves of the first version open, keep everything and can be played to the end', () => {
  for (const [name, d] of Object.entries(OLD)) {
    assert.ok(!(d.v >= 2)); const st = { m: new Map([[Save.KEY, JSON.stringify(d)]]), getItem(k) { return this.m.get(k) ?? null; }, setItem(k, v) { this.m.set(k, v); } }, m = Save.read(st); assert.ok(m, name);
    const s = new Sim(6, m); assert.equal(s.step, STEPS[d.step]); assert.deepEqual(s.s.placed, d.placed); assert.deepEqual(s.s.journal, d.journal); assert.deepEqual(s.s.bottles, d.bottles); assert.equal(s.s.day, d.day);
    const p = s.s.player; if (!p.in) assert.ok(W.passable(W.cellOf(p.x, p.z), s.s.level), `${name}: standing inside something`);
    const b = new Bot(s); if (name === 'vasco') { assert.equal(s.s.arcs.vasco, 1); const a = ARCS.vasco; for (const [k, n] of Object.entries(a.bring || {})) assert.ok(b.gather(k, n)); if (a.level && !a.level.includes(s.s.level)) b.turn(a.level[0]); assert.ok(b.talk('vasco')); assert.equal(s.s.arcs.vasco, 2, 'the new small job is not asked of who had already begun'); }
    if (name === 'isola') { b.turn(2); b.talk('nives'); assert.equal(s.step, 'patto'); }
    if (name === 'dopo') { assert.ok(s.offered().length); b.quest('quinta'); }
  }
});
test('the mail boat goes only where the keeper has already been', () => {
  const s = new Sim(2), b = new Bot(s).story(); s.s.docks = ['paese']; const d = W.DOCKS[0]; assert.ok(b.go(d.x, d.z)); assert.ok(!s.sail('faro')); b.quest('posta'); assert.ok(s.s.docks.length > 1);
  const to = W.DOCKS.find((q) => s.s.docks.includes(q.id) && q.id !== 'paese'); b.go(d.x, d.z); assert.ok(s.sail(to.id)); b.run(6); assert.ok(Math.hypot(s.s.player.x - to.x, s.s.player.z - to.z) < 5);
});
test('animals never crowd the lagoon', () => { const s = new Sim(3); for (let i = 0; i < 40; i++) { s.s.level = i % 3; s.s.phase = i % 4; s.populate(); assert.ok(s.fauna.length <= FAUNA); } });

test('few requests at a time, and never a long road with nothing on it', async () => {
  const { measure, LIMITS } = await import('../scripts/pace.mjs');
  const { b } = measure(2), L = b.legs.map((q) => q.s).sort((a, c) => a - c);
  assert.ok(L.at(-1) <= LIMITS.empty, `longest ${L.at(-1)}`); assert.ok(L[L.length >> 1] <= LIMITS.typical); assert.ok(b.walked / (b.time + b.read) <= LIMITS.walking);
  assert.ok(b.top.sum <= LIMITS.open, JSON.stringify(b.top)); assert.ok(b.topOffers.offers <= LIMITS.offers); assert.equal(b.sim.offered().length, 0);
});
test('somebody who says yes to everybody is not buried in promises', () => {
  const s = new Sim(6); new Bot(s).story(); for (let day = 0; day < 12; day++) { for (let i = 0; i < 4; i++) s.wait(); for (const who of ['ide', 'bruna', 'olmo', 'mirta', 'ettore', 'vasco', 'nives', 'dora', 'zeno', 'tosca']) if (s.questWith(who)?.[1] === 'offer') s.talkQuest(who); }
  assert.ok(s.busy() <= 4, `${s.busy()}`); assert.ok(s.active().filter((k) => !QUESTS[k].sub).length + s.s.errands.length <= 6 + 1);
});
