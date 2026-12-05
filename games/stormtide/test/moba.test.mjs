import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, step, damage, vulnerable, towersLeft, buyItem, cast, laneLength, lanePoint, laneProject, warReward } from '../src/moba/sim.js';
import { HERO, WAR_ULTS, ITEMS, SLOTS } from '../src/moba/data.js';
import { CREW } from '../src/data/crew.js';
import { ABILITY_IDS } from '../src/data/abilities.js';

const play = (m, seconds) => { for (let k = 0; k < seconds * 60 && !m.over; k++) { step(m, null); m.fx.length = 0; } };
const towers = (m, team, lane) => m.units.filter(u => u.kind === 'tower' && u.team === team && u.lane === lane).sort((a, b) => a.tier - b.tier);

test('every captain has war stats and an Ultimate with a model', () => {
  for (const c of CREW) assert.ok(HERO[c.id] && ABILITY_IDS.includes(WAR_ULTS[c.id].id), c.id);
});

test('lanes project and sample consistently', () => {
  for (let lane = 0; lane < 3; lane++) {
    const [x, y] = lanePoint(lane, laneLength(lane) * 0.3);
    assert.ok(Math.abs(laneProject(lane, x, y) - laneLength(lane) * 0.3) < 0.01);
  }
});

test('a match starts with two keeps, twelve towers and three captains a side', () => {
  const m = createMatch({ crew: 'ines' });
  assert.equal(m.player.crew, 'ines');
  assert.equal(new Set(m.heroes.map(h => h.crew)).size, 6);
  assert.equal(towersLeft(m, 0), 6);
  assert.equal(towersLeft(m, 1), 6);
  assert.equal(m.units.filter(u => u.kind === 'keep').length, 2);
});

test('outer towers fall first, then the inner one opens the keep', () => {
  const m = createMatch({});
  const [outer, inner] = towers(m, 1, 1);
  const keep = m.units.find(u => u.kind === 'keep' && u.team === 1);
  assert.ok(vulnerable(m, outer) && !vulnerable(m, inner) && !vulnerable(m, keep));
  damage(m, inner, 1e9, m.player);
  assert.ok(!inner.dead);
  damage(m, outer, 1e9, m.player);
  assert.ok(outer.dead && vulnerable(m, inner));
  damage(m, inner, 1e9, m.player);
  assert.ok(vulnerable(m, keep));
  damage(m, keep, 1e9, m.player);
  assert.ok(m.over && m.winner === 0 && warReward(m) >= 120);
});

test('items cost gold, add stats and fill six slots', () => {
  const m = createMatch({}), h = m.player, before = h.damage;
  h.gold = 1e5;
  assert.ok(buyItem(m, h, 'cutlass'));
  assert.ok(h.damage > before);
  for (let i = 0; i < 10; i++) buyItem(m, h, ITEMS[i % ITEMS.length].id);
  assert.equal(h.items.length, SLOTS);
});

test('abilities hurt the other team only, and a dead captain comes back', () => {
  const m = createMatch({ crew: 'pip' });
  const foe = m.heroes.find(h => h.team === 1), ally = m.heroes[1];
  m.player.x = 0; m.player.y = 0; foe.x = 3; foe.y = 0; ally.x = -2; ally.y = 0;
  foe.stun = 5;
  step(m, { x: 0, y: 0 });
  const hp = foe.hp, allyHp = ally.hp;
  assert.ok(cast(m, m.player, 0));
  for (let k = 0; k < 60; k++) step(m, { x: 0, y: 0 });
  assert.ok(foe.hp < hp, 'enemy hit');
  assert.ok(ally.hp >= allyHp, 'ally untouched');
  damage(m, foe, 1e9, m.player);
  assert.ok(foe.dead && m.player.kills === 1);
  play(m, 20);
  assert.ok(!foe.dead || foe.deaths > 1);
});

test('captains move: the player by input, the others on their own', () => {
  const m = createMatch({ seed: 2 });
  const before = m.heroes.map(h => [h.x, h.y]);
  for (let k = 0; k < 180; k++) { step(m, { x: 1, y: -1 }); m.fx.length = 0; }
  m.heroes.forEach((h, i) => assert.ok(Math.hypot(h.x - before[i][0], h.y - before[i][1]) > 5, h.crew));
});

test('same seed, same war', () => {
  const a = createMatch({ seed: 5, auto: true }), b = createMatch({ seed: 5, auto: true });
  play(a, 90); play(b, 90);
  assert.equal(a.units.length, b.units.length);
  assert.equal(Math.round(a.player.x * 1000), Math.round(b.player.x * 1000));
});

test('a war played by the computer makes progress and ends', () => {
  const m = createMatch({ seed: 3, auto: true });
  play(m, 1800);
  console.log(`  war: t=${m.t.toFixed(0)} winner=${m.winner} towers=${towersLeft(m, 0)}/${towersLeft(m, 1)} kills=${m.kills} levels=${m.heroes.map(h => h.level)}`);
  assert.ok(m.over, 'no winner after 30 minutes');
  assert.ok(Number.isFinite(m.player.x));
});

test('a won war pays doubloons and earns its trophy; texts exist in both languages', async () => {
  const { migrate, applyWar } = await import('../src/meta/save.js');
  const save = migrate({ mode: 'war', difficulty: 'nonsense', warWins: -4 });
  assert.equal(save.difficulty, 'normal');
  assert.equal(save.warWins, 0);
  assert.deepEqual(applyWar(save, { won: true, reward: 150 }), ['admiral']);
  assert.equal(save.doubloons, 300);
  for (const lang of ['en', 'it']) {
    const d = (await import(`../src/i18n/${lang}.js`)).default;
    for (const i of ITEMS) assert.ok(d.war.items[i.id].name && d.war.items[i.id].desc, `${lang} ${i.id}`);
  }
});

test('every captain attacks with their own weapon and it does damage', async () => {
  const { ATTACKS, attackOf } = await import('../src/moba/sim.js');
  for (const c of CREW) {
    const m = createMatch({ crew: c.id }), me = m.player, foe = m.heroes.find(h => h.team === 1);
    assert.ok(ATTACKS[attackOf(me)], c.id);
    me.x = 0; me.y = 0; foe.x = 1.4; foe.y = 0; foe.stun = 9;
    const hp = foe.hp;
    let seen = false;
    for (let k = 0; k < 90; k++) {
      step(m, { x: 0, y: 0 });
      seen ||= m.swings.some(w => w.owner === me) || m.shots.some(s => s.source === me && s.style) || attackOf(me) === 'spark';
      m.fx.length = 0;
    }
    assert.ok(seen && foe.hp < hp, c.id);
  }
});
