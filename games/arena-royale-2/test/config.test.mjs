import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WEAPONS, WEAPON_KEYS, LOOT_WEIGHTS, DIFFICULTIES, DIFFICULTY_IDS, ARCHETYPES, ARCHETYPE_IDS,
  PICKUPS, LOOT_PICKUPS, SKINS, SKIN_IDS, STORM_PHASES, MAP_HALF,
  difficultyDef, difficultyRank, botCountFor, rollWeapon, weaponStats, isLongRangeWeapon
} from '../js/config.js';

test('weapon roster: 20 weapons including the 12 legacy and 8 new ones', () => {
  assert.equal(WEAPON_KEYS.length, 20);
  assert.equal(new Set(WEAPON_KEYS).size, 20);
  const legacy = ['fists', 'peacemaker', 'ar', 'smg', 'shotgun', 'sniper', 'dbs', 'scar', 'kar99', 'minigun', 'bazooka', 'quadzooka'];
  const added = ['revolver', 'burst', 'crossbow', 'flame', 'launcher', 'laser', 'frost', 'plasma'];
  for (const key of [...legacy, ...added]) assert.ok(WEAPONS[key], `missing weapon ${key}`);
  for (const key of WEAPON_KEYS) {
    const w = WEAPONS[key];
    assert.equal(typeof w.name, 'string');
    assert.ok(w.name.length > 0, `${key} has a name`);
    assert.ok(w.dmgMin > 0 && w.dmgMin <= w.dmgMax, `${key} damage range`);
    assert.ok(w.range > 0, `${key} range`);
    assert.ok(w.reload > 0, `${key} reload`);
    assert.ok(w.ammo === Infinity || w.ammo > 0, `${key} ammo`);
    assert.ok(w.spread >= 0, `${key} spread`);
    assert.equal(typeof w.color, 'number');
    assert.equal(typeof w.melee, 'boolean');
    if (w.legDmg) assert.ok(w.legDmg[0] > 0 && w.legDmg[0] <= w.legDmg[1], `${key} legendary dmg`);
  }
});

test('weapon behaviours: explosive, pierce, burn, slow, headshot, long range', () => {
  for (const key of ['bazooka', 'quadzooka', 'launcher', 'plasma']) {
    assert.equal(WEAPONS[key].explosive, true, `${key} explosive`);
    assert.ok(WEAPONS[key].blastRadius > 1, `${key} blast radius`);
  }
  assert.equal(WEAPONS.crossbow.pierce, 2);
  assert.equal(WEAPONS.laser.pierce, 1);
  assert.equal(WEAPONS.crossbow.silent, true);
  assert.equal(WEAPONS.flame.burn, 3);
  assert.equal(WEAPONS.flame.flame, true);
  assert.equal(WEAPONS.frost.slow, 2.6);
  assert.equal(WEAPONS.peacemaker.head, true);
  assert.equal(WEAPONS.revolver.head, true);
  assert.equal(WEAPONS.burst.pellets, 3);
  assert.equal(WEAPONS.sniper.longRange, true);
  assert.equal(WEAPONS.kar99.longRange, true);
  assert.equal(WEAPONS.crossbow.longRange, true);
  assert.equal(WEAPONS.laser.longRange, true);
  assert.equal(isLongRangeWeapon('laser'), true);
  assert.equal(isLongRangeWeapon('sniper'), true);
  assert.equal(isLongRangeWeapon('shotgun'), false);
  assert.equal(isLongRangeWeapon('fists'), false);
  assert.equal(isLongRangeWeapon('nope'), false);
  assert.equal(WEAPONS.fists.melee, true);
  assert.equal(WEAPONS.fists.ammo, Infinity);
});

test('loot weights and bot weapons reference real weapons', () => {
  assert.ok(LOOT_WEIGHTS.length >= 16);
  for (const [key, weight] of LOOT_WEIGHTS) {
    assert.ok(WEAPONS[key], `loot weight references ${key}`);
    assert.ok(weight > 0);
  }
  assert.equal(new Set(LOOT_WEIGHTS.map(([k]) => k)).size, LOOT_WEIGHTS.length);
  for (const arch of Object.values(ARCHETYPES)) {
    for (const key of arch.weapons) assert.ok(WEAPONS[key], `${arch.id} weapon ${key}`);
  }
});

test('weaponStats and legendary variants', () => {
  const normal = weaponStats(WEAPONS.kar99, false);
  assert.deepEqual(normal, { dmgMin: 25, dmgMax: 50, ammo: 12 });
  const leg = weaponStats(WEAPONS.kar99, true);
  assert.deepEqual(leg, { dmgMin: 26, dmgMax: 52, ammo: 12 });
  assert.deepEqual(weaponStats(WEAPONS.ar, true), { dmgMin: 7, dmgMax: 10, ammo: 60 });
  assert.deepEqual(weaponStats(WEAPONS.smg, true), { dmgMin: 6, dmgMax: 8, ammo: 90 });
});

test('rollWeapon returns valid weighted keys', () => {
  const original = Math.random;
  try {
    Math.random = () => 0;
    assert.equal(rollWeapon(LOOT_WEIGHTS), LOOT_WEIGHTS[0][0]);
    Math.random = () => 0.999999;
    assert.equal(rollWeapon(LOOT_WEIGHTS), LOOT_WEIGHTS[LOOT_WEIGHTS.length - 1][0]);
    for (const value of [0.05, 0.2, 0.45, 0.7, 0.95]) {
      Math.random = () => value;
      assert.ok(WEAPONS[rollWeapon(LOOT_WEIGHTS)]);
    }
  } finally {
    Math.random = original;
  }
});

test('difficulties scale bots, damage, storm, loot and XP', () => {
  assert.deepEqual(DIFFICULTY_IDS, ['easy', 'normal', 'hard', 'legend']);
  assert.equal(botCountFor(DIFFICULTIES.easy), 6);
  assert.equal(botCountFor(DIFFICULTIES.normal), 9);
  assert.equal(botCountFor(DIFFICULTIES.hard), 13);
  assert.equal(botCountFor(DIFFICULTIES.legend), 16);
  for (const id of DIFFICULTY_IDS) {
    const d = DIFFICULTIES[id];
    assert.equal(d.id, id);
    assert.equal(botCountFor(d), Object.values(d.comp).reduce((a, b) => a + b, 0));
    assert.ok(d.labelKey && d.descKey);
    assert.ok(d.botHp > 0 && d.botDmg > 0 && d.botSpeed > 0 && d.xpMul > 0 && d.storm > 0);
    for (const arch of Object.keys(d.comp)) assert.ok(ARCHETYPES[arch], `comp ${arch}`);
  }
  assert.equal(DIFFICULTIES.easy.boss, false);
  assert.equal(DIFFICULTIES.normal.boss, false);
  assert.equal(DIFFICULTIES.hard.boss, true);
  assert.equal(DIFFICULTIES.legend.boss, true);
  assert.equal(DIFFICULTIES.hard.comp.captain, 1);
  assert.equal(DIFFICULTIES.legend.comp.captain, 1);
  assert.equal(DIFFICULTIES.easy.comp.captain, 0);
  assert.equal(DIFFICULTIES.normal.comp.captain, 0);
  // Monotonic scaling.
  for (const stat of ['botHp', 'botDmg', 'botSpeed', 'storm', 'xpMul']) {
    const values = DIFFICULTY_IDS.map(id => DIFFICULTIES[id][stat]);
    for (let i = 1; i < values.length; i++) assert.ok(values[i] >= values[i - 1], `${stat} grows`);
  }
  for (const id of DIFFICULTY_IDS) assert.ok(DIFFICULTIES[id].lootBoost >= 0);
  assert.ok(DIFFICULTIES.hard.lootBoost >= DIFFICULTIES.normal.lootBoost);
  assert.ok(DIFFICULTIES.legend.lootBoost >= DIFFICULTIES.hard.lootBoost);
  // Reaction time and spread tighten as difficulty rises.
  for (let i = 1; i < DIFFICULTY_IDS.length; i++) {
    assert.ok(DIFFICULTIES[DIFFICULTY_IDS[i]].react <= DIFFICULTIES[DIFFICULTY_IDS[i - 1]].react);
    assert.ok(DIFFICULTIES[DIFFICULTY_IDS[i]].spread <= DIFFICULTIES[DIFFICULTY_IDS[i - 1]].spread);
  }
  assert.equal(difficultyDef('nope').id, 'normal');
  assert.equal(difficultyDef('legend').id, 'legend');
  assert.equal(difficultyRank('easy'), 0);
  assert.equal(difficultyRank('legend'), 3);
  assert.equal(difficultyRank('nope'), 0);
});

test('six enemy archetypes with distinct roles', () => {
  assert.deepEqual(ARCHETYPE_IDS, ['runner', 'bruiser', 'sniper', 'bomber', 'warden', 'captain']);
  assert.equal(Object.keys(ARCHETYPES).length, 6);
  const behaviors = new Set();
  for (const id of ARCHETYPE_IDS) {
    const a = ARCHETYPES[id];
    assert.equal(a.id, id);
    assert.ok(a.hp > 0 && a.speed > 0 && a.dmgMul > 0);
    assert.ok(a.preferred > 0);
    assert.ok(a.key && a.icon);
    assert.equal(typeof a.color, 'number');
    assert.ok(ARCHETYPES[id].weapons.length > 0);
    behaviors.add(a.behavior);
  }
  assert.equal(behaviors.size, 6, 'every archetype has its own behaviour');
  assert.equal(ARCHETYPES.captain.boss, true);
  assert.equal(ARCHETYPES.captain.boss, true);
  assert.ok(ARCHETYPES.warden.shield > 0);
  assert.ok(ARCHETYPES.captain.shield > 0);
  assert.ok(ARCHETYPES.bruiser.hp > ARCHETYPES.runner.hp);
  assert.ok(ARCHETYPES.runner.speed > ARCHETYPES.bruiser.speed);
});

test('pickups and skins are complete', () => {
  assert.deepEqual(Object.keys(PICKUPS).sort(), ['adrenaline', 'ammo', 'grenade', 'medkit', 'overclock', 'shield']);
  for (const key of Object.keys(PICKUPS)) {
    assert.ok(PICKUPS[key].key, `${key} label key`);
    assert.equal(typeof PICKUPS[key].color, 'number');
  }
  assert.ok(PICKUPS.medkit.heal > 0);
  assert.ok(PICKUPS.shield.shield > 0);
  assert.ok(PICKUPS.adrenaline.speed > 0);
  assert.ok(PICKUPS.overclock.damage > 0);
  assert.equal(LOOT_PICKUPS.length, 5);
  for (const kind of LOOT_PICKUPS) assert.ok(PICKUPS[kind], `loot pickup ${kind}`);

  assert.deepEqual(SKIN_IDS, ['standard', 'crimson', 'shadow', 'gold']);
  assert.equal(SKINS.standard.unlock, null);
  assert.equal(SKINS.crimson.unlock, 'storm-rider');
  assert.equal(SKINS.shadow.unlock, 'captain-slayer');
  assert.equal(SKINS.gold.unlock, 'duck');
  for (const id of SKIN_IDS) {
    assert.ok(SKINS[id].key && SKINS[id].main && SKINS[id].accent && SKINS[id].dark && SKINS[id].visor);
  }
});

test('map and storm constants', () => {
  assert.ok(MAP_HALF >= 120);
  assert.equal(STORM_PHASES.length, 6);
  for (let i = 1; i < STORM_PHASES.length; i++) assert.ok(STORM_PHASES[i].r < STORM_PHASES[i - 1].r);
});
