import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS, ENEMY_TYPES, PICKUP_TYPES, WEAPON_ORDER } from '../js/config.js';
import {
  DIFFICULTIES, getDifficulty, LEVELS, WAVES_PER_LEVEL, levelForWave, enemyPoolForLevel,
  enemyStats, waveEnemyCount, eliteChance, reloadFromReserve, addAmmo, ammoPickupAmount,
  bestMelee, rollDrop, pickAmmoWeapon, UPGRADES, emptyMods, applyUpgrade, rollUpgradeChoices,
  damageTaken, magSizeFor, maxReserveFor, worldAmmoInterval,
} from '../js/balance.js';
import { Player, Enemy } from '../js/entities.js';

function seq(values) {
  let i = 0;
  return () => values[i++ % values.length];
}

const silentAudio = new Proxy({}, { get: () => () => {} });

test('six difficulties, strictly harder: more enemy health and more enemy attack', () => {
  assert.equal(DIFFICULTIES.length, 6);
  for (let i = 1; i < DIFFICULTIES.length; i++) {
    const a = DIFFICULTIES[i - 1];
    const b = DIFFICULTIES[i];
    assert.ok(b.hp > a.hp, `${b.id} hp`);
    assert.ok(b.damage > a.damage, `${b.id} damage`);
    assert.ok(b.ammo <= a.ammo, `${b.id} ammo scarcer`);
    assert.ok(b.score > a.score, `${b.id} rewards more`);
  }
  assert.equal(getDifficulty('normal').hp, 1);
  assert.equal(getDifficulty('nope').id, 'normal');
});

test('enemy stats scale exactly with difficulty and wave', () => {
  const base = ENEMY_TYPES.classic;
  const normal = enemyStats('classic', 1, 'normal');
  assert.equal(normal.hp, base.hp);
  assert.equal(normal.damage, base.damage);

  const inferno = enemyStats('classic', 1, 'inferno');
  assert.equal(inferno.hp, Math.round(base.hp * 3.2));
  assert.equal(inferno.damage, Math.round(base.damage * 2.7 * 10) / 10);

  // Wave 11 on HARD: hp x(1+10*0.11) x1.35, damage x(1+10*0.04) x1.3
  const hard11 = enemyStats('classic', 11, 'hard');
  assert.equal(hard11.hp, Math.round(base.hp * 2.1 * 1.35));
  assert.equal(hard11.damage, Math.round(base.damage * 1.4 * 1.3 * 10) / 10);

  // Damage wave scaling is capped at x2.
  const late = enemyStats('classic', 200, 'normal');
  assert.equal(late.damage, base.damage * 2);

  // Elites are tougher than regulars on the same settings.
  const elite = enemyStats('biker', 5, 'brutal', true);
  const reg = enemyStats('biker', 5, 'brutal');
  assert.ok(elite.hp > reg.hp && elite.damage > reg.damage && elite.score > reg.score);
});

test('every difficulty makes every enemy type tougher than the one below it', () => {
  for (const type of Object.keys(ENEMY_TYPES)) {
    let prev = null;
    for (const d of DIFFICULTIES) {
      const s = enemyStats(type, 6, d.id);
      if (prev) {
        assert.ok(s.hp > prev.hp, `${type} ${d.id} hp`);
        assert.ok(s.damage > prev.damage, `${type} ${d.id} damage`);
      }
      prev = s;
    }
  }
});

test('Enemy instances carry scaled hp and damage and use them', () => {
  const e = new Enemy('chef', 0, 0, { wave: 4, difficultyId: 'nightmare' });
  const s = enemyStats('chef', 4, 'nightmare');
  assert.equal(e.maxHp, s.hp);
  assert.equal(e.damage, s.damage);
  const p = new Player();
  p.x = 30; p.y = 0;
  const hp0 = p.hp;
  const world = { resolveCircle() {} };
  const particles = { burst() {}, spawnRing() {}, spawn() {} };
  e.attackCooldown = 0;
  e.update(0.016, p, [e], world, silentAudio, particles, () => {});
  assert.equal(Math.round((hp0 - p.hp) * 10) / 10, s.damage);
});

test('levels: 8 districts of 3 waves, boss on the third, then endless', () => {
  assert.equal(LEVELS.length, 8);
  assert.equal(WAVES_PER_LEVEL, 3);
  assert.deepEqual([levelForWave(1).levelNumber, levelForWave(1).waveInLevel, levelForWave(1).isBossWave], [1, 1, false]);
  assert.equal(levelForWave(3).isBossWave, true);
  assert.equal(levelForWave(4).levelIndex, 1);
  assert.equal(levelForWave(4).isFirstWaveOfLevel, true);
  assert.equal(levelForWave(24).levelIndex, 7);
  assert.equal(levelForWave(24).endless, false);
  const over = levelForWave(25);
  assert.equal(over.endless, true);
  assert.equal(over.levelIndex, 7);
  assert.ok(over.layout >= 0 && over.layout < LEVELS.length);
  // The enemy pool only grows, and every enemy type is reachable.
  let prev = 0;
  for (let i = 0; i < LEVELS.length; i++) {
    const pool = enemyPoolForLevel(i);
    assert.ok(pool.length >= prev);
    prev = pool.length;
    for (const t of pool) assert.ok(ENEMY_TYPES[t], t);
  }
  const all = enemyPoolForLevel(7);
  for (const t of Object.keys(ENEMY_TYPES)) if (t !== 'boss') assert.ok(all.includes(t), `${t} reachable`);
  for (const l of LEVELS) if (l.unlock) assert.ok(WEAPONS[l.unlock], l.unlock);
});

test('wave size grows with wave and difficulty; elites only appear above rookie', () => {
  assert.ok(waveEnemyCount(5, 'normal') > waveEnemyCount(2, 'normal'));
  assert.ok(waveEnemyCount(5, 'inferno') > waveEnemyCount(5, 'normal'));
  assert.ok(waveEnemyCount(5, 'rookie') < waveEnemyCount(5, 'normal'));
  assert.equal(eliteChance(10, 'rookie'), 0);
  assert.ok(eliteChance(10, 'inferno') > eliteChance(10, 'normal'));
});

test('reload only moves rounds from the reserve; ammo pickups are capped', () => {
  assert.deepEqual(reloadFromReserve(0, 100, 30), { mag: 30, reserve: 70 });
  assert.deepEqual(reloadFromReserve(12, 10, 30), { mag: 22, reserve: 0 });
  assert.deepEqual(reloadFromReserve(5, 0, 30), { mag: 5, reserve: 0 });
  assert.deepEqual(addAmmo(170, 30, 180), { reserve: 180, added: 10 });
  assert.equal(ammoPickupAmount('ak47', 'normal'), 30);
  assert.ok(ammoPickupAmount('ak47', 'inferno') < ammoPickupAmount('ak47', 'normal'));
  assert.ok(ammoPickupAmount('ak47', 'normal', { ammoFind: 0.3 }) > 30);
  assert.equal(ammoPickupAmount('bat', 'normal'), 0);
  assert.ok(worldAmmoInterval('inferno') > worldAmmoInterval('rookie'));
});

test('AK-47 has limited ammo: no free refills, runs dry, falls back to melee, resumes on found ammo', () => {
  const p = new Player();
  p.giveWeapon('katana');
  p.giveWeapon('ak47');
  assert.equal(p.weaponId, 'ak47');
  assert.equal(p.ammo, WEAPONS.ak47.magSize);
  assert.equal(p.reserve, WEAPONS.ak47.startReserve);
  const total0 = p.totalAmmo('ak47');

  // Fire everything: reloads draw only from the reserve.
  const bullets = { spawn() {} };
  const shells = { spawn() {} };
  const particles = { spawn() {}, burst() {}, spawnRing() {} };
  let shots = 0;
  for (let guard = 0; guard < 500 && p.weaponId === 'ak47'; guard++) {
    if (p.reloading) {
      p.reloadTimer = 0;
      p.update(0.016, { consumeReload: () => false, consumeDash: () => false, firing: false, moveX: 0, moveY: 0 }, { resolveCircle() {} }, bullets, shells, particles, silentAudio, () => {}, [], null, null);
      continue;
    }
    if (p.ammo > 0) { p._fireGun(bullets, shells, particles, silentAudio, () => {}); shots++; }
    else p.startReload(silentAudio);
  }
  assert.equal(shots, total0, 'fired exactly the rounds it had');
  assert.equal(p.totalAmmo('ak47'), 0);
  assert.equal(p.weaponId, 'katana', 'fell back to the best melee weapon');
  assert.ok(p.events.some((ev) => ev.type === 'empty' && ev.weaponId === 'ak47'));

  // Selecting an empty gun is refused.
  assert.equal(p.selectWeapon('ak47'), false);

  // Finding ammo switches back and starts a reload.
  const added = p.addAmmo('ak47', 30);
  assert.equal(added, 30);
  assert.equal(p.weaponId, 'ak47');
  assert.equal(p.reloading, true);

  // Overdrive no longer creates bullets out of thin air.
  const before = p.totalAmmo('ak47');
  p.instantReload();
  assert.equal(p.totalAmmo('ak47'), before);
});

test('every gun has a magazine, reserve and pickup size; melee never needs ammo', () => {
  assert.deepEqual(WEAPON_ORDER, Object.keys(WEAPONS));
  const guns = WEAPON_ORDER.filter((id) => WEAPONS[id].kind === 'gun');
  assert.ok(guns.length >= 6);
  for (const id of guns) {
    const w = WEAPONS[id];
    assert.ok(w.magSize > 0 && w.maxReserve >= w.magSize && w.ammoPerPickup > 0 && w.reloadTime > 0, id);
    assert.ok(w.startReserve <= w.maxReserve, id);
  }
  assert.equal(magSizeFor('ak47', { magBonus: 0.2 }), 36);
  assert.equal(maxReserveFor('ak47', { reserveBonus: 0.3 }), 234);
  assert.equal(bestMelee(['bat', 'katana', 'ak47']), 'katana');
  assert.equal(bestMelee(['ak47']), 'bat');
});

test('drop table: ammo only for guns you carry, pity when low, guns from bosses', () => {
  // No guns: never an ammo drop.
  for (let i = 0; i < 200; i++) {
    const d = rollDrop({ source: 'prop', difficultyId: 'normal', hpRatio: 1, ownedGuns: [] }, Math.random);
    if (d) assert.notEqual(d.type, 'ammo');
  }
  // With guns, ammo is common and targets an owned gun.
  let ammo = 0;
  let lowAmmo = 0;
  const N = 4000;
  let s = 7;
  const rng = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < N; i++) {
    const d = rollDrop({ source: 'boss', difficultyId: 'normal', hpRatio: 1, ownedGuns: ['ak47', 'shotgun'] }, rng);
    if (d.type === 'ammo') { ammo++; assert.ok(['ak47', 'shotgun'].includes(d.weaponId)); }
    const d2 = rollDrop({ source: 'boss', difficultyId: 'normal', hpRatio: 1, ownedGuns: ['ak47', 'shotgun'], lowAmmoGun: 'ak47' }, rng);
    if (d2.type === 'ammo') lowAmmo++;
  }
  assert.ok(ammo / N > 0.15, `ammo share ${ammo / N}`);
  assert.ok(lowAmmo > ammo, 'pity raises ammo drops when low');
  // Bosses can hand out a locked gun.
  const g = rollDrop({ source: 'boss', difficultyId: 'normal', ownedGuns: ['ak47'], lockedGuns: ['launcher'] }, seq([0.0, 0.1, 0.0]));
  assert.deepEqual(g, { type: 'weapon', weaponId: 'launcher' });
  assert.equal(pickAmmoWeapon({ ownedGuns: ['ak47', 'smg'], lowAmmoGun: 'smg' }, seq([0.1])), 'smg');
  for (const k of ['medkit', 'shield', 'magnet', 'double', 'slowmo', 'bomb', 'ammo', 'weapon']) assert.ok(PICKUP_TYPES[k], k);
});

test('upgrades stack up to their cap and change the numbers they promise', () => {
  assert.ok(UPGRADES.length >= 12);
  const m = emptyMods();
  for (let i = 0; i < 10; i++) applyUpgrade(m, 'armor');
  assert.equal(m.ranks.armor, 4);
  assert.equal(Math.round(damageTaken(100, m)), 68);
  applyUpgrade(m, 'vitality');
  assert.equal(m.maxHpBonus, 20);
  const choices = rollUpgradeChoices(m, Math.random, 3);
  assert.equal(choices.length, 3);
  assert.ok(!choices.some((c) => c.id === 'armor'), 'maxed upgrades are not offered');
  assert.equal(new Set(choices.map((c) => c.id)).size, 3);
  const p = new Player();
  p.reset(m);
  assert.equal(p.maxHp, 120);
});

test('riot shield blocks frontal hits but not hits from behind', () => {
  const e = new Enemy('riot', 0, 0, { wave: 1, difficultyId: 'normal' });
  e.angle = 0; // facing +x, so the player stands at +x
  const hp0 = e.hp;
  e.takeDamage(100, -1, 0, 0); // bullet travelling toward -x hits the front
  const frontLoss = hp0 - e.hp;
  const hp1 = e.hp;
  e.takeDamage(100, 1, 0, 0); // hit from behind
  const backLoss = hp1 - e.hp;
  assert.ok(frontLoss < 30 && backLoss === 100, `${frontLoss} ${backLoss}`);
});
