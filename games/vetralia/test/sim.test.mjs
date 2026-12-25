import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, step, shielded, lineOf, tracePath, NO_INPUT } from '../js/sim.js';
import { commands, decide } from '../js/ai.js';
import { RULES, SPRING, STEP, HEROES, HERO_IDS, LEVEL_IDS, LINES } from '../js/config.js';
import { ROWS, W, BASES, SPAWNS, GEAR_SPOTS, findPath, collide, walkable, blocksWalk, clearLine } from '../js/map.js';
import { sanitize, DEFAULTS } from '../js/store.js';
import { TEXT } from '../js/i18n.js';

/** Partita con solo il giocatore in campo e niente ingranaggi. */
function solo(hero = 'ottavia') {
  const m = createMatch({ seed: 5, hero });
  for (const u of m.units.slice(1)) { u.alive = false; u.respawn = 1e9; }
  m.gears.length = 0; m.eject = 1e9; m.left = 1e9;
  return m;
}
const run = (m, secs, input) => { for (let t = 0; t < secs; t += STEP) step(m, STEP, [{ ...NO_INPUT, ...input }]); };
const wake = (m, id, x, z) => Object.assign(m.units[id], { alive: true, respawn: 0, safe: 0, x, z });

test('mappa: specchiata, chiusa e tutta raggiungibile', () => {
  for (const r of ROWS) { assert.equal(r.length, W); assert.equal([...r].reverse().join(''), r); assert.ok(r[0] === '#'); }
  assert.deepEqual([BASES.length, SPAWNS[0].length, SPAWNS[1].length], [2, 3, 3]);
  for (const p of [...GEAR_SPOTS, ...SPAWNS[1], BASES[1]]) assert.ok(findPath(SPAWNS[0][0].x, SPAWNS[0][0].z, p.x, p.z).length, JSON.stringify(p));
});

test('percorsi: niente muri attraversati e strade equivalenti per le due squadre', () => {
  const a = findPath(-14, 0, 6, 5), b = findPath(14, 0, -6, 5);
  for (const p of a) assert.ok(walkable(p.x, p.z));
  assert.deepEqual(b.map((p) => [-p.x + 0, p.z]), a.map((p) => [p.x + 0, p.z]));
});

test('molla: correre la scarica, la chiave la ricarica solo da fermi', () => {
  const m = solo(), u = m.units[0];
  run(m, 3, { mx: 1 }); const tired = u.spring;
  assert.ok(tired < 95);
  const x = u.x; run(m, 1, { wind: true, mx: 1 });
  assert.ok(u.spring > tired || u.spring === SPRING.max);
  assert.ok(Math.abs(u.x - x) < 0.4, 'girando la chiave non si cammina');
});

test('molla: senza carica non si spara e si cammina piano', () => {
  const m = solo(), u = m.units[0]; u.spring = 0;
  step(m, STEP, [{ ...NO_INPUT, mx: 1, tap: true }]);
  assert.equal(m.shots.length, 0); assert.ok(m.events.some((e) => e.type === 'empty'));
  run(m, 0.5, { mz: 1 });
  assert.ok(Math.hypot(u.vx, u.vz) < u.def.speed * 0.6);
});

test('un colpo subito inceppa la chiave per un attimo', () => {
  const m = solo(); const u = m.units[0]; Object.assign(u, { x: -4, z: -7, spring: 10, safe: 0 }); wake(m, 5, -1, -7);
  m.shots.push({ by: m.units[5], x: -3.4, z: -7, dx: -1, dz: 0, speed: 16, left: 3, damage: 5, r: 0.15 });
  run(m, 0.1, { wind: true });
  assert.ok(u.jam > 0 && u.winding < 0.1);
});

for (const hero of HERO_IDS) test(`${hero}: il colpo costa molla e ferisce un bersaglio a tiro`, () => {
  const m = solo(hero), u = m.units[0]; Object.assign(u, { x: -4, z: -7 }); wake(m, 4, 0, -7); const o = m.units[4], hp = o.hp;
  step(m, STEP, [{ ...NO_INPUT, tap: true }]);
  assert.ok(u.spring <= SPRING.max - HEROES[hero].attack.cost + 1);
  run(m, 1.2, {});
  assert.ok(o.hp < hp); assert.ok(u.charge > 0);
});

test('i muri fermano i dardi ma non le ampolle', () => {
  const shoot = (hero) => { const m = solo(hero); Object.assign(m.units[0], { x: -13, z: -6 }); wake(m, 4, -9, -6); const hp = m.units[4].hp; m.units[4].safe = 0; assert.ok(!clearLine(-13, -6, -9, -6)); step(m, STEP, [{ ...NO_INPUT, ax: 1, fire: true }]); run(m, 1, {}); return hp - m.units[4].hp; };
  assert.equal(shoot('silfo'), 0); assert.ok(shoot('soffiotto') > 0);
});

test('scudo di Ottavia: para davanti, non alle spalle', () => {
  const m = solo('ottavia'), u = m.units[0]; u.charge = 1;
  step(m, STEP, [{ ...NO_INPUT, full: true, ax: 1 }]);
  assert.ok(shielded(u, u.x + 3, u.z)); assert.ok(!shielded(u, u.x - 3, u.z)); assert.equal(u.charge, 0);
  run(m, HEROES.ottavia.full.duration + 0.1, { ax: 1 }); assert.ok(!shielded(u, u.x + 3, u.z));
});

test('Silfo: lo scatto passa oltre i muri e non finisce mai dentro', () => {
  for (let i = 0; i < 60; i++) {
    const m = solo('silfo'), u = m.units[0], a = (i / 60) * Math.PI * 2; Object.assign(u, { x: -8, z: 0, charge: 1 });
    step(m, STEP, [{ ...NO_INPUT, full: true, ax: Math.sin(a), az: Math.cos(a) }]);
    const p = collide({ x: u.x, z: u.z }, u.def.radius); assert.ok(walkable(u.x, u.z) && Math.hypot(p.x - u.x, p.z - u.z) < 0.02, `angolo ${i}`);
  }
});

test('squadre: una linea ciascuno, mai doppioni, posti a specchio', () => {
  for (const hero of HERO_IDS) for (let seed = 1; seed < 40; seed++) {
    const { units } = createMatch({ seed, hero });
    assert.equal(units[0].hero, hero);
    for (const t of [0, 1]) { const team = units.filter((u) => u.team === t); assert.deepEqual(team.map((u) => lineOf(u.hero)).sort(), [0, 1, 2]); for (const u of team) { const o = units.find((x) => x.team !== t && lineOf(x.hero) === lineOf(u.hero)); assert.ok(Math.abs(o.x + u.x) < 1e-9 && o.z === u.z); } }
  }
});

test('Ghisa: il vapore cura il compagno e scotta il nemico nello stesso cono', () => {
  const m = solo('ghisa'), u = m.units[0]; Object.assign(u, { x: -4, z: -7 }); wake(m, 1, -2, -7); wake(m, 4, -1, -7); m.units[1].hp = 40; const foe = m.units[4].hp;
  step(m, STEP, [{ ...NO_INPUT, ax: 1, fire: true }]);
  assert.ok(m.units[1].hp > 40 && m.units[4].hp < foe && u.charge > 0);
  m.units[1].spring = 3; m.units[1].slowT = 1; u.charge = 1; step(m, STEP, [{ ...NO_INPUT, full: true }]);
  assert.ok(m.units[1].spring > 95 && m.units[1].slowT === 0 && u.charge === 0);
});

test('Cardano: un solo rimbalzo, lungo la linea di mira disegnata', () => {
  const m = solo('cardano'), u = m.units[0]; Object.assign(u, { x: -4, z: -7 }); const a = 2.6, dx = Math.sin(a), dz = Math.cos(a);
  const path = tracePath(u.x, u.z, dx, dz, 11, 1); assert.equal(path.length, 3);
  step(m, STEP, [{ ...NO_INPUT, ax: dx, az: dz, fire: true }]); let n = 0, end = null;
  for (let i = 0; i < 90 && m.shots.length; i++) { end = { x: m.shots[0].x, z: m.shots[0].z }; step(m, STEP, [NO_INPUT]); n += m.events.filter((e) => e.type === 'ricochet').length; m.events.length = 0; }
  assert.equal(n, 1); assert.ok(Math.hypot(end.x - path[2].x, end.z - path[2].z) < 1.2, JSON.stringify([end, path]));
});

test('Cardano: lo specchio rimanda il colpo a chi lo ha sparato', () => {
  const m = solo('cardano'), u = m.units[0]; Object.assign(u, { x: -4, z: -7, charge: 1 }); wake(m, 3, 2, -7); const foe = m.units[3]; foe.maxHp = foe.hp = 100;
  step(m, STEP, [{ ...NO_INPUT, full: true, ax: 1 }]); assert.equal(m.mirrors.length, 1);
  m.shots.push({ id: 1, by: foe, x: 1, z: -7, dx: -1, dz: 0, speed: 16, left: 7, damage: 20, r: 0.15, kind: 'twin', bounces: 0, slow: 0 });
  run(m, 1, {}); assert.equal(u.hp, u.maxHp); assert.ok(foe.hp < 100);
  run(m, HEROES.cardano.full.duration, {}); assert.equal(m.mirrors.length, 0);
});

test('Pinna: la bolla rallenta, la marea blocca la chiave dei soli nemici', () => {
  const m = solo('pinna'), u = m.units[0]; Object.assign(u, { x: -4, z: -7, charge: 1 }); wake(m, 4, -1, -7); const foe = m.units[4];
  step(m, STEP, [{ ...NO_INPUT, ax: 1, fire: true }]); run(m, 0.6, {}); assert.ok(foe.slowT > 0);
  foe.spring = u.spring = 30; foe.hp = foe.maxHp = 500;
  step(m, STEP, [{ ...NO_INPUT, full: true, ax: 1, point: 3 }]); assert.equal(m.tides.length, 1);
  Object.assign(u, { x: m.tides[0].x, z: m.tides[0].z });
  const go = () => { const i = []; i[0] = i[4] = { ...NO_INPUT, wind: true }; step(m, STEP, i); }; go(); foe.spring = 30; for (let i = 0; i < 60; i++) go();
  assert.ok(foe.spring <= 30, `nemico ${foe.spring}`); assert.ok(u.spring > 60, `Pinna ${u.spring}`);
});

test('carillon: raccogli, monta, ruba; chi cade lascia gli ingranaggi', () => {
  const m = solo('silfo'), u = m.units[0];
  m.gears.push({ id: 900, x: u.x, z: u.z, wait: 0, fx: u.x, fz: u.z, age: 0 });
  step(m, STEP, [NO_INPUT]); assert.equal(u.gears, 1);
  Object.assign(u, { x: BASES[0].x, z: BASES[0].z + 1 }); run(m, RULES.placeTime + 0.1, {}); assert.deepEqual([m.score[0], u.gears], [1, 0]);
  m.score[1] = 3; Object.assign(u, { x: BASES[1].x, z: BASES[1].z + 1 }); run(m, RULES.stealTime + 0.1, {}); assert.deepEqual([m.score[1], u.gears], [2, 1]);
  u.hp = 1; u.safe = 0; wake(m, 3, u.x, u.z - 2);
  m.pools.push({ by: m.units[3], x: u.x, z: u.z, r: 2, left: 1, dur: 1, tick: 0 }); m.units[3].def = HEROES.soffiotto; step(m, STEP, [NO_INPUT]);
  assert.ok(!u.alive); assert.equal(u.gears, 0); assert.equal(m.gears.length, 1);
  run(m, RULES.respawn + 0.1, {}); assert.ok(u.alive && u.hp === u.maxHp);
});

test('fine partita: 8 ingranaggi, tempo scaduto, supplementare', () => {
  let m = solo(); m.score[0] = 8; step(m, STEP, [NO_INPUT]); assert.deepEqual(m.over, { winner: 0, reason: 'melody' });
  m = solo(); m.score = [2, 3]; m.left = 0.001; step(m, STEP, [NO_INPUT]); assert.deepEqual(m.over, { winner: 1, reason: 'time' });
  m = solo(); m.score = [2, 2]; m.left = 0.001; step(m, STEP, [NO_INPUT]); assert.ok(m.overtime && !m.over); m.score[0] = 3; step(m, STEP, [NO_INPUT]); assert.equal(m.over.reason, 'overtime');
});

test('IA: consegna se è carica, si ritira se è ferita e minacciata', () => {
  const m = createMatch({ seed: 3, demo: true }), u = m.units[1];
  u.gears = 2; assert.equal(decide(m, u).kind, 'deliver');
  u.gears = 0; u.hp = 10; Object.assign(u, { x: 0, z: -7 }); Object.assign(m.units[3], { x: 3, z: -7, safe: 0 }); assert.equal(decide(m, u).kind, 'retreat');
});

function play(seed, level, hero) {
  const m = createMatch({ seed, level, hero, demo: true });
  for (let i = 0; !m.over && i < 60 * 300; i++) {
    step(m, STEP, commands(m, STEP)); m.events.length = 0;
    for (const u of m.units) if (u.alive) assert.ok(walkable(u.x, u.z) && u.spring >= 0 && u.spring <= 100 && u.gears <= 2);
  }
  assert.ok(m.over, `partita ${seed} non finita`);
  return m;
}

test('bot contro bot: partite sempre concluse, ripetibili, eque, con livelli distinti', () => {
  const won = {};
  for (const level of LEVEL_IDS) { won[level] = 0; for (let s = 1; s <= 24; s++) won[level] += play(s * 131, level, HERO_IDS[s % 6]).over.winner === 0; }
  assert.ok(won.apprentice >= 20, JSON.stringify(won)); assert.ok(won.veteran >= 6 && won.veteran <= 18, JSON.stringify(won)); assert.ok(won.legend < won.apprentice - 6, JSON.stringify(won));
  const a = play(77, 'veteran', 'silfo'), b = play(77, 'veteran', 'silfo'); assert.deepEqual([a.t, a.score], [b.t, b.score]);
});

test('bilanciamento: nessun automa della stessa linea domina l’altro', () => {
  const win = Object.fromEntries(HERO_IDS.map((h) => [h, [0, 0]])); let n = 0;
  for (const a of LINES[0]) for (const b of LINES[1]) for (const c of LINES[2]) for (const x of LINES[0]) for (const y of LINES[1]) for (const z of LINES[2]) {
    const m = createMatch({ seed: 17 + n++ * 7919, level: 'veteran', demo: true, hero: a, mates: [b, c], foes: [x, y, z] });
    while (!m.over) { step(m, STEP, commands(m, STEP)); m.events.length = 0; }
    for (const u of m.units) { win[u.hero][1]++; win[u.hero][0] += m.over.winner === u.team; }
  }
  for (const [h, [w, t]] of Object.entries(win)) assert.ok(w / t > 0.33 && w / t < 0.67, `${h} ${w}/${t}`);
});

test('salvataggio: dati corrotti non rompono nulla', () => {
  for (const bad of [null, 3, 'x', [], { hero: 'nessuno', level: 9, wins: 'no', sound: 'sì', played: -4 }]) assert.deepEqual(sanitize(bad), { ...DEFAULTS, wins: {} });
  assert.equal(sanitize({ wins: { 'silfo.legend': 2, altro: 9 } }).wins['silfo.legend'], 2);
});

test('testi: italiano e inglese hanno le stesse voci', () => assert.deepEqual(Object.keys(TEXT.it).sort(), Object.keys(TEXT.en).sort()));
test('i canali fermano chi cammina', () => assert.ok(ROWS.some((r, z) => [...r].some((c, x) => c === '~' && blocksWalk(x, z)))));
