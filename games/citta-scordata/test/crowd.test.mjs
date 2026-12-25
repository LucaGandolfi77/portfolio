import { test } from 'node:test'; import assert from 'node:assert/strict';
import { buildCity } from '../src/data/city.js'; import { World } from '../src/sim/world.js'; import { hit } from '../src/sim/machine.js'; import { survey } from '../src/sim/crowd.js'; import { newGame, run } from './_play.mjs';
const L = buildCity(), W = new World(L); W.buildNav();
const game = (o = {}, ending) => { const s = newGame(L, W, o); s.quests.begin(); while (s.dialog) s.quests.next(); for (let i = 1; i < (ending ? 11 : 5); i++) s.quests.state['m' + i] = { i: 99, done: true }; if (ending) { s.quests.ending = ending; const d = JSON.parse(JSON.stringify(s.quests.pack())); const b = newGame(L, W, o); b.quests.load(d); return b; } return s; };
const put = (s, x, z) => Object.assign(s.player, { x, z, y: 0, state: 'ground', vy: 0 }), clear = (s) => { for (const m of s.machines) m.gone = true; }, about = (s) => s.crowd.list.filter((q) => q.st !== 'in');
const PLACES = [[-12, -30], [20, 110], [160, 10], [120, 110], [0, 60]], calm = (s) => { s.god = true; clear(s); s.clock = 12 / 24 * 1500; };

test('doors: every quarter has some, and the street has fires, seats and stalls', () => { const P = survey(L, W), n = {}; for (const d of P.doors) n[d.d] = (n[d.d] || 0) + 1; for (const k of ['canal', 'mercati', 'butte', 'opera']) assert.ok(n[k] >= 15, `${k} ${n[k]}`); assert.ok(P.fires.length >= 5, 'fires ' + P.fires.length); assert.ok(P.jobs.length >= 25, 'jobs ' + P.jobs.length); });

test('people change nothing in the hunt: same dice, same machines, same Colombe', () => {
  const mark = (crowd) => { const s = game({ crowd }); put(s, 20, 110); let h = ''; for (let i = 0; i < 2400; i++) { s.step({ mz: i % 300 < 150 ? 1 : 0, mx: i % 700 < 90 ? 1 : 0, yaw: i / 400, dodge: i % 260 === 0, listen: i % 500 === 9, fire: i % 120 > 60 }); if (i % 200 === 0) h += JSON.stringify([s.player.x, s.player.z, s.player.hp, s.rng.s, s.machines.map((m) => [m.x, m.z, m.state, m.gauge])]); } if (crowd !== false) assert.ok(s.crowd.id > 0, 'there was a crowd'); return h; };
  assert.equal(mark(undefined), mark(false));
});

test('nobody in the street before the first mission is done, nor underground', () => { const s = newGame(L, W); s.quests.begin(); while (s.dialog) s.quests.next(); put(s, 20, 110); run(s, 1200); assert.equal(s.crowd.list.length, 0); const b = game(); b.quests.warp('organo_exit'); put(b, 150, 290); run(b, 600); assert.equal(about(b).length, 0); });

test('errands: they come out of doors, do things, go back, and never stand in a wall or in the water', () => {
  let ms = 0, steps = 0; const did = new Set(); for (const [x, z] of PLACES) { const s = game(); calm(s); put(s, x, z); const seen = new Map(); let most = 0; for (let i = 0; i < 60 * 70; i++) { if (i % 30 === 0) calm(s); s.step({}); const t = performance.now(); ms += performance.now() - t; steps++;
    if (i % 10 === 0) for (const q of about(s)) { most = Math.max(most, about(s).length); did.add(q.st === 'do' ? q.clip : q.st); assert.ok(W.water(q.x, q.z) === -Infinity || q.y > -0.5, `in the water ${q.x} ${q.z}`); if (!['home', 'exit', 'peek'].includes(q.st) && !(q.st === 'do' || q.i === q.path?.length - 1)) { const t2 = { x: q.x, y: q.y + 0.1, z: q.z }; W.resolve(t2, 0.2, 1.5); assert.ok(Math.hypot(t2.x - q.x, t2.z - q.z) < 0.3, `in a wall at ${q.x.toFixed(1)} ${q.z.toFixed(1)} ${q.st}`); }
      const o = seen.get(q.id); if (o && i - o.i === 10) assert.ok(Math.hypot(o.x - q.x, o.z - q.z) < 1.2, `jumped ${q.st}`); if (!o && i > 60) assert.ok(['exit', 'peek'].includes(q.st), 'out of nowhere: ' + q.st); seen.set(q.id, { x: q.x, z: q.z, i }); } }
    assert.ok(most >= 2, `${x},${z}: ${most}`); assert.ok(seen.size >= 3, `${x},${z}: only ${seen.size} people`); }
  for (const k of ['sit', 'labour', 'walk', 'return']) assert.ok(did.has(k), k + ' never seen: ' + [...did]);
});

test('fear and relief: they run in when a machine comes, look out, and come to see when it is stopped', () => {
  const s = game(); calm(s); put(s, 20, 110); run(s, 900); const q = about(s).find((o) => ['walk', 'do'].includes(o.st)); assert.ok(q, 'somebody about'); Object.assign(s.player, { x: q.x + 12, z: q.z }); s.crowd.last = null;
  const m = s.spawn({ kind: 'lampionaia', id: 't', x: q.x + 5, y: q.y, z: q.z, yaw: 0, lamps: [[q.x + 5, q.z]] }); m.state = 'fight'; const hold = () => { m.x = m.x; m.state = 'fight'; }; let ran = false; for (let i = 0; i < 1500 && q.st !== 'in'; i++) { hold(); s.step({}); ran ||= q.st === 'flee'; } assert.ok(ran, 'ran'); assert.equal(q.st, 'in'); assert.ok(!about(s).some((o) => o.st === 'do' && Math.hypot(o.x - m.x, o.z - m.z) < 8));
  Object.assign(s.player, { x: m.x + 2, z: m.z }); s.drain(); s.dismantle(m); let near = 0; for (let i = 0; i < 60 * 20; i++) { s.step({}); near = Math.max(near, about(s).filter((o) => o.clip === 'cheer' && Math.hypot(o.x - m.x, o.z - m.z) < 7).length); } assert.ok(s.drain().some((e) => e.t === 'folk' && e.k === 'relief')); assert.ok(near >= 2, 'came to see: ' + near); run(s, 60 * 40); assert.ok(s.crowd.list.length <= s.crowd.max + 4);
});

test('after the endings: fires, a file, and company for the machines', () => {
  const F = survey(L, W).fires[0]; let s = game({}, 'silenzio'); s.god = true; put(s, F.x + 6, F.z); run(s, 60 * 50); assert.ok(about(s).filter((q) => q.clip === 'warm').length >= 3, 'round the fire: ' + about(s).map((q) => q.st + q.clip));
  s = game({}, 'la'); s.god = true; put(s, 20, 110); let file = 0, still = 0; for (let i = 0; i < 60 * 80; i++) { s.step({}); const A = about(s); file = Math.max(file, A.filter((q) => q.st === 'visit').length); if (s.unison > 0.2 && s.unison < 2 && A.length) { still++; assert.ok(A.every((q) => ['home', 'exit', 'think'].includes(q.st) || q.clip === 'stand' && q.speed === 0), JSON.stringify(A.map((q) => [q.st, q.clip, q.speed, !!q.fear]))); } } assert.ok(file >= 3, 'file ' + file); assert.ok(still, 'they stop with the machines');
  s = game({}, 'accordo'); s.god = true; let by = null; for (const [x, z] of PLACES) { put(s, x, z); for (let i = 0; i < 60 * 40 && !by; i++) { s.step({}); by = about(s).find((q) => q.st === 'do' && q.goal.m); } if (by) break; } assert.ok(by, 'beside a machine'); const m = by.goal.m; hit(s, m, Object.keys(m.parts)[0], 1, { from: s.player }); run(s, 60); assert.ok(['fright', 'flee', 'home', 'in'].includes(by.st), by.st);
});

test('a crowd costs little', () => { const s = game({}, 'accordo'); s.god = true; s.crowd.max = 12; put(s, 20, 110); run(s, 600); const C = s.crowd, o = C.step.bind(C); let ms = 0, worst = 0; C.step = (dt) => { const t = performance.now(); o(dt); const d = performance.now() - t; ms += d; worst = Math.max(worst, d); }; run(s, 3000); if (process.env.SHOW) console.log('crowd step', (ms / 3000).toFixed(4), 'ms, worst', worst.toFixed(2), 'people', about(s).length); assert.ok(ms / 3000 < 0.4); });
