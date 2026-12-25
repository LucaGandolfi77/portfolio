import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../src/engine.js';
import { ALIENS, SHIPS } from '../src/data.js';
import { BOSS_KITS, phaseFor } from '../src/bosses.js';
import { t, setLang } from '../src/i18n.js';

function seeded(a) { return () => { a = (a + 0x6d2b79f5) >>> 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

function arena(type, seed = 3) {
  const e = new GameEngine(seeded(seed));
  e.createPilot('Tester', 'mmo');
  const s = e.state;
  s.immortalMode = true;
  s.level = 12;
  e.buildMapEntities('4-5');
  s.aliens = []; s.pilots = []; s.boxes = []; s.beacons = [];
  s.player.x = 3000; s.player.y = 2600;
  const boss = type ? e.spawnAlien(type, 3300, 2600, { mode: 'fight' }) : null;
  s.director.cd = 1e9;
  return { e, s, boss };
}
const run = (e, secs, each) => { for (let i = 0; i < secs * 60; i++) { e.step(1 / 60, { moveX: 0, moveY: 0, boost: false }); each?.(); e.drainEvents(); } };

test('every boss has three phases, each with its own cycle and a hint in both languages', () => {
  const bosses = Object.values(ALIENS).filter((a) => a.isBoss).map((a) => a.id);
  assert.deepEqual(Object.keys(BOSS_KITS).sort(), bosses.sort());
  for (const id of [...bosses, 'leviathan', 'dreadnought']) {
    if (BOSS_KITS[id]) assert.equal(new Set(BOSS_KITS[id].cycles.map(String)).size, 3);
    for (const lang of ['en', 'it']) {
      setLang(lang);
      for (const n of [2, 3]) assert.notEqual(t(`phase_${id}_${n}`), `phase_${id}_${n}`);
    }
  }
  setLang('en');
});

for (const type of Object.keys(BOSS_KITS)) {
  test(`${type}: phases advance once, never go back, and use the attacks of that phase`, () => {
    const { e, s, boss } = arena(type);
    const seen = { 1: new Set(), 2: new Set(), 3: new Set() };
    const order = [];
    for (const ratio of [1, 0.6, 0.3]) {
      boss.hp = boss.maxHp * ratio;
      run(e, 16, () => {
        const ph = boss.bossPhase || 1;
        if (order.at(-1) !== ph) order.push(ph);
        if (boss.lastAttack) seen[ph].add(boss.lastAttack);
        s.player.x = 3000; s.player.y = 2600;
        assert.ok(s.hazards.length < 60 && s.bolts.length <= 161, 'attacks stay bounded');
      });
    }
    assert.deepEqual(order, [1, 2, 3]);
    boss.hp = boss.maxHp;
    run(e, 1);
    assert.equal(boss.bossPhase, 3, 'healing in combat does not rewind the fight');
    for (const n of [2, 3]) assert.ok(BOSS_KITS[type].cycles[n - 1].some((a) => seen[n].has(a)), `phase ${n} attacks seen: ${[...seen[n]]}`);
  });
}

test('a huge hit can skip a phase without errors or a double announcement', () => {
  const { e, s, boss } = arena('mindfire');
  run(e, 1);
  boss.hp = boss.maxHp * 0.1;
  run(e, 0.1);
  assert.equal(boss.bossPhase, 3);
  assert.match(s.streakBanner.title, /3/);
  assert.equal(phaseFor(1), 1);
});

test('the brood is capped, pays nothing and falls with the boss, leaving no crates', () => {
  const { e, s, boss } = arena('emperor_kristallon');
  boss.hp = boss.maxHp * 0.6;
  let most = 0;
  run(e, 25, () => { most = Math.max(most, s.aliens.filter((a) => a.bossId).length); s.player.x = 3000; s.player.y = 2600; });
  assert.ok(most > 0 && most <= 3, `brood size ${most}`);
  const before = [s.credits, s.uridium, s.killStreak || 0];
  const add = s.aliens.find((a) => a.bossId) || e.spawnAlien('protegit', 3100, 2600, { bossId: boss.id });
  s.boxes = [];
  e.damageAlien(add, 1e9);
  assert.deepEqual([s.credits, s.uridium, s.killStreak || 0], before);
  e.spawnAlien('protegit', 3100, 2600, { bossId: boss.id });
  e.damageAlien(boss, 1e9);
  assert.equal(s.aliens.length, 0, 'the brood leaves with its queen');
  assert.equal(s.boxes.length, 0);
});

test('every ship can fly out of the pull', () => {
  for (const sh of SHIPS) {
    const { e, s, boss } = arena('singularitas');
    s.shipId = sh.id;
    s.player.x = boss.x - 90; s.player.y = boss.y;
    boss.cast = { kind: 'pull', t: 1.9 };
    for (let i = 0; i < 114; i++) e.step(1 / 60, { moveX: -1, moveY: 0, boost: false });
    assert.ok(Math.hypot(s.player.x - boss.x, s.player.y - boss.y) > 235, `${sh.name} got away`);
  }
});

test('Leviathan and mothership change phase with their armour and core', () => {
  const { e, s } = arena(null);
  e.spawnLeviathan({ x: 3300, y: 2600 });
  run(e, 0.2);
  assert.equal(s.leviathan.bossPhase || 1, 1);
  s.leviathan.segments.slice(0, 3).forEach((g) => { g.alive = false; });
  run(e, 0.2);
  assert.equal(s.leviathan.bossPhase, 2);
  s.leviathan.hp = s.leviathan.maxHp * 0.4;
  run(e, 9);
  assert.equal(s.leviathan.bossPhase, 3);
  s.leviathan = null;
  e.spawnDreadnought({ name: 'X', x: 3300, y: 2600, hp: 1000, nodeHp: 10, nodeShield: 0 });
  s.dreadnought.nodes.forEach((n) => e.damageDreadNode(n, 1e6));
  run(e, 0.2);
  assert.equal(s.dreadnought.bossPhase, 2);
  s.dreadnought.hp = 400;
  let bolts = 0;
  run(e, 8, () => { bolts = Math.max(bolts, s.bolts.length); });
  assert.equal(s.dreadnought.bossPhase, 3);
  assert.ok(bolts > 5);
});

test('a boss that gives up goes home, heals, loses its brood and restarts from phase 1', () => {
  const { e, s, boss } = arena('emperor_kristallon');
  boss.hp = boss.maxHp * 0.3;
  run(e, 14, () => { s.player.x = 3000; s.player.y = 2600; });
  assert.equal(boss.bossPhase, 3);
  assert.ok(boss.broods > 0);
  s.player.x = 300; s.player.y = 300;
  run(e, 40, () => { s.player.x = 300; s.player.y = 300; });
  assert.equal(boss.mode, 'idle');
  assert.deepEqual([boss.bossPhase, boss.enraged, boss.broods, boss.hp], [1, false, 0, boss.maxHp]);
  assert.equal(s.aliens.filter((a) => a.bossId).length, 0);
});

test('area damage can kill the boss and its brood together; a dead add frees the target', () => {
  const { e, s, boss } = arena('emperor_kristallon');
  const adds = [0, 1, 2].map((i) => e.spawnAlien('protegit', 3050 + i * 20, 2620, { bossId: boss.id }));
  s.targetId = adds[0].id; s.autoFire = true;
  e.damageAlien(adds[0], 1e9);
  assert.equal(s.targetId, null);
  boss.x = 3100; boss.y = 2600; boss.shield = 0; boss.hp = 1;
  adds.slice(1).forEach((a) => { a.shield = 0; a.hp = 1; });
  s.bombCd = 0;
  assert.notEqual(e.useNovaBurst(true), false);
  assert.equal(s.aliens.length, 0);
  run(e, 2);
  assert.equal(s.boxes.length, 0);
});
