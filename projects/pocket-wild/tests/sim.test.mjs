// The rules of the game, played without a browser.   node --test tests/sim.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { Sim, DT, newState } from '../src/sim/sim.js';
import { World, HOME, HALF } from '../src/sim/world.js';
import { SPECIES, SP, ELEMENTS } from '../src/data/species.js';
import { ITEMS, BUILDINGS, GEAR } from '../src/data/items.js';
import { PLACES, LUMI, REGIONS, ISLETS } from '../src/data/regions.js';
import { QUESTS } from '../src/data/quests.js';
import { SCENES, PAGES } from '../src/data/story.js';
import { OUTLINES } from '../src/data/outlines.js';
import { ATLAS } from '../src/data/atlas.js';
import { TEXT } from '../src/app/i18n.js';
import { valid } from '../src/app/save.js';

const root = new URL('../', import.meta.url), W = new World(7);
const game = (o) => { const s = new Sim(newState(o), W); s.outlines = OUTLINES; return s; };
const run = (s, sec, input = () => ({})) => { for (let i = 0; i < sec / DT; i++) s.step(DT, input(i * DT)); };
const put = (s, x, z) => { s.P.x = x; s.P.z = z; s.P.y = s.ground(x, z) + 0.05; };
const still = (s) => { s.spawnWild = s.cast = () => {}; };
const near = (s, f) => { const dx = f.x - s.P.x, dz = f.z - s.P.z, d = Math.hypot(dx, dz) || 1; return { mx: dx / d, mz: dz / d, d }; };
const trace = (s, off = 0) => { const d = s.draw; for (let i = 0; i <= d.n && s.draw?.phase === 'trace'; i++) { const q = d.at(i); s.step(DT, { pen: [[q[0] + off, q[1] + off]] }); } };

test('same seed, same input: same world', () => {
  const play = () => { const s = game(); run(s, 40, (t) => ({ mx: Math.sin(t), mz: -1, attack: t % 1 < 0.1 })); return JSON.stringify([s.save(), s.mobs.map((m) => [m.sp, m.x, m.z])]); };
  assert.equal(play(), play());
});

test('data is complete: names in two languages, models, icons and outlines', () => {
  assert.equal(SPECIES.length, 20);
  const two = (n, w) => assert.ok(Array.isArray(n) && n.length === 2 && n[0] && n[1], w);
  for (const s of SPECIES) {
    two(s.name, s.id); assert.ok(ELEMENTS[s.el], s.id + ' element'); assert.ok(OUTLINES[s.id]?.length > 8, s.id + ' outline'); assert.ok(ATLAS.ids.includes(s.id), s.id + ' icon');
    assert.ok(existsSync(new URL(`models/${s.id}.glb`, root)), s.id + ' model'); assert.ok(Object.keys(s.jobs || {}).length || s.ride || s.field, s.id + ' is useful');
  }
  for (const [k, i] of [...Object.entries(ITEMS), ...Object.entries(BUILDINGS), ...Object.entries(GEAR)]) { two(i.name, k); assert.ok(ATLAS.ids.includes(k), k + ' icon'); }
  for (const q of QUESTS) { two(q.text, q.id); if (q.after) assert.ok(SCENES[q.after], 'scene ' + q.after); }
  for (const [k, l] of Object.entries(SCENES)) for (const [, it, en] of l) assert.ok(it && en, k);
  assert.equal(PAGES.length, 24);
  for (const [k, v] of Object.entries(TEXT)) two(v, k);
});

test('every key place stands on dry, reachable ground', () => {
  for (const [k, p] of [...Object.entries(PLACES), ...LUMI.map((l) => [l.id, l])]) { assert.ok(Math.abs(p.x) < HALF && Math.abs(p.z) < HALF, k); assert.ok(W.sample(p.x, p.z) > 0.2, k + ' is under water'); }
  for (const p of ISLETS) assert.ok(W.sample(p.x, p.z) > 1 && W.finds.some((f) => f.x === p.x), 'islet');
  assert.equal(W.finds.filter((f) => f.kind === 'pagina').length, 24);
});

test('first minutes: wood, lamp, berries, drawing, a friend', () => {
  const s = game();
  put(s, HOME.x - 22, HOME.z - 9);
  for (let t = 0; t < 60 && (s.S.inv.legno || 0) < 6; t += DT) { const n = s.nodeNear(); if (n) s.P.yaw = Math.atan2(n.x - s.P.x, n.z - s.P.z); s.step(DT, n ? { attack: 1 } : { mx: Math.sin(t / 3), mz: Math.cos(t / 3) }); }
  assert.ok(s.S.inv.legno >= 6, 'wood from trees');
  assert.ok(s.lightUp());
  run(s, 2);
  const m = s.mobs.find((q) => q.first);
  assert.ok(m, 'the first creature waits nearby');
  still(s); s.S.inv.bacca = 5;
  for (let i = 0; i < 4 && m.calm < 1; i++) { put(s, m.x + 1.4, m.z); s.step(DT, { act: 1 }); run(s, 3); }
  assert.ok(m.calm >= 1, 'berries win its trust');
  put(s, m.x + 1.4, m.z); s.startDraw(m); trace(s); run(s, 6);
  assert.equal(s.S.crew.length, 1); assert.equal(s.S.crew[0].sp, 'truciolo');
});

test('a careless drawing tears the page, cancelling keeps it', () => {
  const s = game(); still(s); s.S.inv.foglio = 2;
  const m = s.mob({ sp: 'galliseme', lvl: 2, x: s.P.x + 2, z: s.P.z }); m.calm = 1;
  s.startDraw(m); s.step(DT, { cancel: 1 }); assert.equal(s.S.inv.foglio, 2);
  s.startDraw(m); run(s, 20); assert.equal(s.S.inv.foglio, 1); assert.equal(s.S.crew.length, 0);
});

test('a well timed dodge doubles the next hit', () => {
  const s = game(); still(s); const m = s.mob({ sp: 'galliseme', lvl: 5, x: s.P.x, z: s.P.z + 1.4, stained: true });
  s.step(DT, { dodge: 1, mx: 1 }); s.hurtPlayer(20, m); assert.equal(s.P.hp, 100); assert.ok(s.P.edge > 0); assert.equal(s.n('perfect'), 1);
});

test('the base produces by itself, and creatures stay well', () => {
  const s = game(); still(s);
  s.S.inv = { legno: 200, pietra: 200, fibra: 200, bacca: 80, asse: 40, argilla: 50 }; s.S.base.lamp = 2;
  for (const t of ['ceppaia', 'cava', 'orto', 'cucina']) s.S.tech[t] = 1;
  const b = s.base;
  for (const a of [['cassa', 4, 0], ['ciotola', -4, 1], ['ceppaia', 7, 5], ['orto', -7, 6], ['banco', 0, -7], ['cuccia', -6, -5], ['cuccia', -9, -5]]) assert.ok(b.build(...a), a[0]);
  assert.ok(!b.build('banco', 0, -7), 'buildings do not overlap');
  for (const sp of ['forbicervo', 'innaffante', 'martellepre', 'galliseme']) b.send(s.newCrew(sp, 3));
  const before = s.S.inv.legno; put(s, 40, 60); run(s, 420);
  assert.ok(s.S.inv.legno > before, 'wood is chopped and carried home'); assert.ok(s.n('jobs') > 10); assert.ok(s.n('reaped') >= 1, 'field reaped');
  for (const c of s.S.crew) assert.ok(c.mood > 30, c.sp + ' mood ' + c.mood);
});

test('every White Night ends', () => {
  const s = game(); still(s); s.S.base.lamp = 2; s.S.base.hp = s.base.lampHp; s.S.base.nextRaid = 1; s.S.time = 720 * 3 + 720 * 0.785; s.P.lvl = 6;
  let warned = false, end = null;
  for (let t = 0; t < 300 && end === null; t += DT) { const f = s.raid && s.nearestFoe(s.P.x, s.P.z, 60), v = f && near(s, f); s.step(DT, f ? (v.d > f.r + 1.2 ? v : { attack: 1 }) : {}); for (const e of s.drain()) { if (e.t === 'raidwarn') warned = true; if (e.t === 'raidend') end = e.won; } }
  assert.ok(warned); assert.notEqual(end, null); assert.ok(s.S.base.nextRaid > s.day);
});

test('each region has a boss that appears, keeps to its glade and can be drawn', () => {
  for (const r of REGIONS) {
    const s = game(); s.S.flags.bianco = 1; s.S.gear.cappotto = 3; s.P.lvl = 40; s.P.hp = s.maxHp; s.spawnWild = () => {};
    const a = PLACES['arena_' + r.id]; put(s, a.x, a.z + 12); run(s, 3);
    const m = s.mobs.find((q) => q.boss); assert.ok(m, r.id); assert.equal(m.sp, r.boss);
    s.P.inv = 1e9; run(s, 12, () => ({ mx: 1 })); assert.ok(Math.hypot(m.x - m.hx, m.z - m.hz) < 15.5, r.id + ' left its glade');
    m.hp = 1; s.hurtMob(m, 50, null, 'player'); assert.equal(m.st, 'dazed'); put(s, m.x + 2, m.z); s.S.inv.foglio3 = 9;
    s.startDraw(m); trace(s); run(s, 6);
    if (r.id === 'bianco') assert.ok(s.S.flags.fine, 'the story ends'); else { assert.ok(s.S.bosses[r.id], r.id + ' marked'); assert.ok(s.S.crew.some((c) => c.sp === r.boss)); }
  }
});

test('five lights open the White, and the edge of the island holds', () => {
  const s = game(); still(s); for (const l of LUMI) if (l.id !== 'bianco') { assert.ok(!s.S.flags.bianco); s.relight(l); } assert.ok(s.S.flags.bianco);
  put(s, 0, 150); run(s, 120, () => ({ mz: 1 })); assert.ok(Math.abs(s.P.z) < HALF && Number.isFinite(s.P.y));
});

test('riding, flying and swimming move you as they should', () => {
  for (const [sp, t] of [['forbicervo', 'ground'], ['aquirazza', 'fly'], ['carpabarca', 'swim']]) {
    const s = game(); still(s); s.S.gear = { ...s.S.gear, sella: 1, sellaacqua: 1, imbraco: 1 };
    if (t === 'swim') { let q = null; for (let r = 240; r < 340 && !q; r += 5) for (let a = 0; a < 6.28; a += 0.2) { const x = Math.cos(a) * r, z = Math.sin(a) * r; if (W.sample(x, z) < -2) { q = [x, z]; break; } } assert.ok(q); s.P.x = q[0]; s.P.z = q[1]; s.P.y = -0.6; } else put(s, 20, 70);
    const c = s.newCrew(sp, 9); s.setPlace(c.uid, 'team'); s.summon(c.uid); assert.equal(SP[sp].ride.type, t);
    s.P.st = 'free'; s.ally.x = s.P.x + 0.5; s.ally.z = s.P.z; s.step(DT, { act: 1 }); assert.ok(s.P.mount, sp + ' can be mounted');
    const x = s.P.x, z = s.P.z; run(s, 1.5, () => ({ mx: 0.7, mz: -0.7, jumpHeld: t === 'fly' })); assert.ok(Math.hypot(s.P.x - x, s.P.z - z) > 4, sp + ' moves');
    if (t === 'fly') assert.ok(s.P.y - s.ground(s.P.x, s.P.z) > 3); if (t === 'swim') assert.ok(s.P.y > -1.2);
  }
});

test('saves come back the same and bad files are refused', () => {
  const s = game(); s.S.inv = { legno: 200, pietra: 200, fibra: 100 }; s.S.base.lamp = 1; assert.ok(s.base.build('banco', 0, -7)); s.newCrew('truciolo', 2); run(s, 5);
  const a = s.save(); assert.ok(valid(a)); const b = new Sim(JSON.parse(JSON.stringify(a)), W).save(); assert.deepEqual(b.crew, a.crew); assert.deepEqual(b.inv, a.inv); assert.deepEqual(b.base, a.base); assert.deepEqual(b.player, a.player);
  for (const x of [null, {}, { v: 9 }, { v: 1, player: {} }, { ...a, crew: 1 }]) assert.ok(!valid(x));
});

test('the offline list contains every file of the game, and nothing else', () => {
  const list = [...readFileSync(new URL('sw.js', root), 'utf8').matchAll(/^ {2}'\.\/(.*)',?$/gm)].map((m) => m[1]);
  const walk = (d) => readdirSync(new URL(d, root)).flatMap((f) => (statSync(new URL(d + f, root)).isDirectory() ? walk(d + f + '/') : [d + f]));
  for (const f of ['src/', 'models/', 'styles/', 'vendor/', 'icons/'].flatMap(walk).filter((f) => !/\/\./.test(f))) assert.ok(list.includes(f), f + ' is missing from sw.js');
  for (const f of list) assert.ok(existsSync(new URL(f || 'index.html', root)), f);
});
