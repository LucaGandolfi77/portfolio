// Closeness, visits and the works of the village: the rules, and that games already begun can never lose or skip anything.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { Sim } from '../src/sim/sim.js'; import * as W from '../src/sim/world.js'; import * as Backup from '../src/sim/backup.js'; import { migrate } from '../src/sim/save.js'; import { Bot } from './bot.mjs';
import { BONDS, BOND_SCENES, MEMORY, NEED } from '../src/data/bonds.js'; import { WORKS, WORK_SCENES, WORK_SPOTS } from '../src/data/works.js'; import { FOLK, LINES } from '../src/data/people.js'; import { MATERIALS, OBJECTS } from '../src/data/items.js';
const F = Object.fromEntries(['0.1', '0.2', '0.3', '0.4'].map((v) => [v, JSON.parse(fs.readFileSync(new URL(`./fixtures/saves-${v}.json`, import.meta.url)))])), load = (v, k) => { const d = migrate(structuredClone(F[v][k])); return new Sim(d.seed, d); };
const full = (s) => { for (const m of Object.keys(MATERIALS)) s.s.inv[m] = 99; return s; }, calm = (s) => { s.s.day += s.s.day % 2 ? 0 : 1; s.s.phase = 0; s.s.ev = null; return s; };

test('every resident has two confidences, a present, a keepsake and a visit, in both languages', () => {
  assert.deepEqual(Object.keys(BONDS).sort(), [...FOLK].sort()); const keeps = new Set();
  for (const [w, B] of Object.entries(BONDS)) { assert.equal(B.told.length, 2, w); assert.ok(MATERIALS[B.gift], w); assert.equal(B.thanks.length, 2); for (const m of Object.keys(B.first)) assert.ok(MATERIALS[m], w); const O = OBJECTS[B.keep]; assert.ok(O && !O.cost && !O.by, w); keeps.add(B.keep); }
  assert.equal(keeps.size, FOLK.length); for (const [k, L] of Object.entries({ ...BOND_SCENES, ...WORK_SCENES })) { assert.ok(L.length >= 2, k); for (const [w, it, en] of L) { assert.ok(w === 'tu' || FOLK.includes(w), k); assert.ok(it.trim() && en.trim() && (it !== en || it === '...'), k); } }
  for (const [w, L] of Object.entries(MEMORY)) assert.deepEqual(LINES[w].slice(-L.length), L, `${w}: last, so that old saves keep their numbers`);
});
test('a rich old game opens up a little a day, never all at once, and gives nothing on loading', () => {
  const s = load('0.4', 'finita'), knots = s.s.knots, inv = { ...s.s.inv }; assert.deepEqual([s.s.heart, s.s.bond, s.s.visit], [[], {}, null]); assert.ok(!FOLK.some((w) => s.bondLead(w))); s.tick(0.1); assert.equal(s.s.knots, knots); assert.deepEqual(s.s.inv, inv);
  const heard = {}; let days = 0; for (; days < 40 && FOLK.some((w) => s.bondOf(w).n < 2); days++) { s.sleep(); s.drain(); assert.ok(s.s.heart.length <= 2); for (const w of [...s.s.heart]) { const n = s.bondOf(w).n; assert.ok(s.hearts(w) >= NEED[n]); assert.ok(s.talkBond(w)); assert.equal(s.bondOf(w).n, n + 1); assert.ok(!s.talkBond(w), 'one a day each'); heard[w] = (heard[w] || 0) + 1; } if (days === 8) for (const w of FOLK) s.s.aff[w] = 25; }
  assert.ok(FOLK.every((w) => heard[w] === 2), JSON.stringify(heard)); assert.ok(days >= 15, `${days} days`); for (const B of Object.values(BONDS)) assert.equal(s.s.store[B.keep], 1); s.sleep(); assert.deepEqual(s.s.heart, []);
});
test('a present a day each, of the thing they like, and only from the bag', () => {
  const s = load('0.4', 'finita'); for (const w of FOLK) { const m = BONDS[w].gift; s.s.inv[m] = 0; assert.equal(s.giftFor(w), null); assert.ok(!s.give(w)); s.s.inv[m] = 2; const a = s.s.aff[w] || 0; assert.ok(s.give(w)); assert.equal(s.s.inv[m], 1); assert.equal(s.s.aff[w], a + 2); assert.ok(!s.give(w), 'once a day'); s.s.day++; assert.equal(s.giftFor(w), m); s.s.day--; }
  const young = new Sim(3); young.s.inv.legno = 5; assert.equal(young.giftFor('ettore'), null, 'not before the story knows them');
});
test('a visitor is never somebody who is needed, never on a feast or in the middle of a happening', () => {
  let seen = 0; for (const [v, k] of [['0.2', 'finita'], ['0.3', 'finita'], ['0.4', 'finita'], ['0.4', 'piena']]) { const s = load(v, k); for (let d = 0; d < 24; d++) { for (let p = 0; p < 4; p++) { const w = s.visitNow(); if (w) { seen++; assert.equal(s.s.phase, 2); assert.ok(!s.questWith(w)); assert.ok(!s.feastNow()); assert.ok(!s.eventNow()); assert.ok(s.hearts(w) >= 3); const f = s.folk[w]; assert.ok(!f.hidden && Math.hypot(f.to[0] - W.PLACES.casa[0], f.to[1] - W.PLACES.casa[1]) < 3); } s.wait(); s.drain(); } } } assert.ok(seen > 8, `${seen} visits`);
});
test('the visitor comes to the door at vespers, is let in, and goes home', () => {
  const s = calm(load('0.4', 'finita')), b = new Bot(s); s.s.q = Object.fromEntries(Object.entries(s.s.q)); s.s.visit = { who: 'mirta', day: s.s.day }; s.s.ev = null; s.s.t = 0; s.wait(); s.s.ev = null; s.wait(); assert.equal(s.visitNow(), 'mirta'); assert.ok(b.go(...W.PLACES.casa)); b.run(60, () => !s.folk.mirta.path); const f = s.folk.mirta, n = b.scenes.length;
  assert.ok(Math.hypot(f.x - s.s.player.x, f.z - s.s.player.z) < 2.6); s.drain(); s.talk('mirta'); assert.ok(s.drain().some((e) => e.type === 'visit' && e.state === 'in' && !e.again)); assert.equal(s.visitNow(), null); assert.equal(s.bondOf('mirta').v, 1); s.wait(); b.run(1); assert.ok(f.goHome || f.hidden || Math.hypot(f.to[0] - W.PLACES.casa[0], f.to[1] - W.PLACES.casa[1]) > 5); assert.equal(b.scenes.length, n);
});
test('what they remember is said first, and only when it is true', () => {
  const s = load('0.4', 'finita'); assert.equal(s.s.flags.campana, 'piazza'); const i = s.pickLine('bruna'); assert.ok(LINES.bruna[i].c?.mem, LINES.bruna[i].it); for (let k = 0; k < 60; k++) { const L = LINES.ettore[s.pickLine('ettore')]; assert.ok(L.c?.bell !== 'faro' && L.c?.work !== 'posta'); }
  s.s.works.done.posta = 3; assert.equal(LINES.ettore[s.pickLine('ettore')].c?.work, 'posta'); const y = new Sim(4); for (const w of FOLK) for (let k = 0; k < 12; k++) assert.ok(!LINES[w][y.pickLine(w)].c?.mem);
});
test('the works stand where nothing of the player can be, can be reached at any water, and cost what exists', () => {
  const start = W.cellOf(...W.PLACES.ruota), fl = [0, 1, 2].map((l) => W.flood(start, l)); assert.equal(Object.values(WORKS).filter((w) => w.last).length, 1);
  for (const [k, w] of Object.entries(WORKS)) { assert.ok(FOLK.includes(w.who), k); for (const [m, n] of Object.entries(w.cost)) assert.ok(MATERIALS[m] && n > 0, k); assert.ok(w.about.it && w.about.en && w.it && w.en); assert.ok(WORK_SPOTS[`lav_${k}`]); for (const l of [0, 1, 2]) { const c = W.nearestOpen(...w.at, l); assert.ok(fl[l][c], `${k} at ${l}`); assert.ok(Math.hypot(W.cellX(c) - w.at[0], W.cellZ(c) - w.at[1]) < 1.5, k); } }
});
test('the richest bag still takes ten nights, one work at a time, the last one last', () => {
  const s = full(load('0.4', 'finita')), order = Object.keys(WORKS).filter((k) => !WORKS[k].last), last = Object.keys(WORKS).find((k) => WORKS[k].last), day0 = s.s.day; assert.ok(!s.chooseWork(last));
  for (const k of [...order, last]) { assert.ok(s.chooseWork(k), k); const before = s.s.knots; assert.ok(`lav_${k}` in s.spotsOpen()); s.useSpot(`lav_${k}`); assert.equal(s.s.works.night, k); assert.ok(!s.workDone(k)); for (const q of Object.keys(WORKS)) assert.ok(!s.chooseWork(q), 'while it dries nothing else begins'); s.sleep(); full(s); assert.ok(s.workDone(k)); assert.ok(s.s.knots >= before + 3); assert.ok(s.workThanks(WORKS[k].who)); assert.ok(s.talkWork(WORKS[k].who)); assert.ok(!s.talkWork(WORKS[k].who)); }
  assert.equal(s.worksLeft().length, 0); assert.ok(s.s.day - day0 >= 10); assert.equal(s.workTarget(), null); assert.ok(!Object.keys(s.spotsOpen()).some((q) => q.startsWith('lav_')));
});
test('materials can be brought a few at a time, and stay where they were brought', () => {
  const s = load('0.4', 'finita'); for (const m of Object.keys(MATERIALS)) s.s.inv[m] = 0; s.chooseWork('pozzo'); assert.ok(!('lav_pozzo' in s.spotsOpen()), 'nothing to give, nothing in the way'); s.s.inv.legno = 4; s.useWork('pozzo'); assert.equal(s.s.inv.legno, 0); assert.equal(s.workNeeds('pozzo').legno, 2); s.chooseWork('molo'); s.s.inv.legno = 9; s.useWork('molo'); assert.equal(s.s.inv.legno, 5); s.chooseWork('pozzo'); assert.equal(s.workNeeds('pozzo').legno, 2); s.useWork('pozzo'); assert.equal(s.s.inv.legno, 3); assert.equal(s.workNeeds('pozzo').legno, undefined);
});
test('nothing of this before the ending', () => { const s = full(load('0.4', 'storia')); assert.ok(!s.worksOpen()); for (const k of Object.keys(WORKS)) assert.ok(!s.chooseWork(k)); for (let i = 0; i < 12; i++) { s.wait(); assert.equal(s.visitNow(), null); } });
test('a copy of the game brings all of it along, and mends what is broken', () => {
  const s = full(load('0.4', 'finita')); s.sleep(); s.talkBond(s.s.heart[0]); s.give('ide'); s.chooseWork('nave'); s.s.inv.rete = 1; s.useWork('nave'); s.s.works.done.pozzo = 30; s.s.works.said = ['pozzo']; s.s.visit = { who: 'olmo', day: 33 }; const d = s.save(), r = Backup.open(Backup.pack(d)).save; for (const k of ['bond', 'heart', 'visit', 'works']) assert.deepEqual(r[k], d[k], k);
  const bad = structuredClone(d); bad.bond = { ide: { n: 9 }, boh: { n: 1 } }; bad.heart = ['x', 'ide', 'ide', 'olmo', 'mirta']; bad.visit = { who: 'nessuno' }; bad.works = { on: 'pozzo', night: 'molo', given: { molo: { oro: 5, vetro: 99 }, pozzo: { legno: 1 } }, done: { pozzo: 3, boh: 1 }, said: ['molo', 'pozzo'] }; const m = Backup.open(Backup.pack(bad)).save;
  assert.deepEqual(m.bond, { ide: { n: 2, gift: 0, v: 0 } }); assert.deepEqual(m.heart, ['ide', 'olmo']); assert.equal(m.visit, null); assert.deepEqual(m.works, { on: null, night: 'molo', given: { molo: { vetro: 6 } }, done: { pozzo: 3 }, said: ['pozzo'] });
});
test('a player really does it: gathers, brings, sleeps, says hello', () => {
  const s = load('0.4', 'finita'), b = new Bot(s); s.chooseWork('posta'); for (const [m, n] of Object.entries(WORKS.posta.cost)) assert.ok(b.gather(m, n), m); for (let k = 0; k < 4 && s.s.works.on; k++) b.use('spot', 'lav_posta', ...WORKS.posta.at); assert.equal(s.s.works.night, 'posta'); s.sleep(); assert.ok(s.workDone('posta')); for (let k = 0; k < 12 && !b.scenes.includes('w_posta'); k++) b.talk('ettore'); assert.ok(b.scenes.includes('w_posta'));
});
test('all ten works can be finished by hand, by somebody who also stops to talk', () => {
  const s = load('0.4', 'finita'), b = new Bot(s), day = s.s.day, order = Object.keys(WORKS), days = [];
  for (const k of order) {
    assert.ok(s.chooseWork(k), k); for (let n = 0; n < 12 && s.s.works.on; n++) { for (const m of Object.keys(s.workNeeds(k))) b.gather(m, s.workNeeds(k)[m]); b.use('spot', `lav_${k}`, ...WORKS[k].at); }
    assert.equal(s.s.works.night, k, k); for (const w of [...s.s.heart]) if (s.bondLead(w)) b.talk(w); if (s.s.phase < 2) b.wait(); if (s.visitNow()) b.talk(s.visitNow()); s.sleep(); b.run(0.2); assert.ok(s.workDone(k), k); days.push(s.s.day);
    for (let n = 0; n < 14 && !s.s.works.said.includes(k); n++) b.talk(WORKS[k].who); assert.ok(s.s.works.said.includes(k), `${k}: thanks`);
  }
  const told = FOLK.reduce((a, w) => a + s.bondOf(w).n, 0); assert.ok(told >= 8, `confidences ${told}`); assert.equal(s.worksLeft().length, 0);
  console.log(`# ten works: ${s.s.day - day} days, ${Math.round(b.time / 60)} minutes of play, ${told} confidences, ${s.s.log.visits || 0} visits`);
});
