import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../src/engine.js';
import { MAPS, MAP_SCALE, SPEED_SCALE, WORLD } from '../src/data.js';
import { setLang, t } from '../src/i18n.js';

test('pilot creation places each faction on its home map', () => {
  const e = new GameEngine(() => 0.42);
  assert.equal(e.createPilot('A', 'mmo').mapId, '1-1');
  assert.equal(e.createPilot('B', 'eic').mapId, '2-1');
  assert.equal(e.createPilot('C', 'vru').mapId, '3-1');
});

test('movement, boosting, and Black Hole gravity in 4-4', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('Flyer', 'mmo');
  const x0 = e.state.player.x;
  e.step(0.1, { moveX: 1, moveY: 0, boost: true });
  assert.ok(e.state.player.x > x0);
  assert.ok(e.state.player.energy < e.state.player.maxEnergy);

  e.buildMapEntities('4-4');
  const bh = MAPS['4-4'].blackHole;
  e.state.player.x = bh.x + 240;
  e.state.player.y = bh.y;
  const bx0 = e.state.player.x;
  e.step(0.1, {});
  assert.ok(e.state.player.x < bx0, 'Black hole pulls ship inward');

  // Event horizon destroys ship
  e.state.player.x = bh.x + 50;
  e.state.player.y = bh.y;
  e.step(0.05, {});
  assert.equal(e.state.player.alive, false);
});

test('combat, SAB-50 shield leech, rockets, and direct tactical actions', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('Fighter', 'mmo');
  e.state.player.x = 1200;
  e.state.player.y = 1200;
  e.state.aliens = [];
  const alien = e.spawnAlien('lordakia', e.state.player.x + 100, e.state.player.y);
  e.state.player.shield = 500;
  e.selectAmmo('sab50');
  e.state.targetId = alien.id;
  e.state.autoFire = true;
  e.step(0.1, {});
  assert.ok(e.state.player.shield > 500, 'SAB-50 leeches shield');

  // Rocket
  const hpBefore = alien.hp + alien.shield;
  assert.equal(e.fireRocket(), true);
  for (let i = 0; i < 10; i++) e.step(0.05, {});
  assert.ok(alien.hp + alien.shield < hpBefore, 'Rocket hit alien');

  // Direct Smartbomb, Cloak & Repair Bot
  assert.equal(e.useSmartbomb(), true);
  assert.equal(e.useCloak(), true);
  assert.ok(e.state.player.cloakTimer > 0);
  assert.equal(e.useRepairBot(), true);
  assert.ok(e.state.player.repairTimer > 0);
});

test('hangar slots, dual configs, upgrades, and skylab (no ores/asteroids)', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('Builder', 'eic');
  e.state.credits = 500000;
  e.state.uridium = 50000;
  e.state.level = 10;

  assert.equal(e.state.asteroids.length, 0, 'No raw material asteroids spawn on maps');
  assert.equal(e.buyShip('goliath'), true);
  assert.equal(e.buyEquipment('lasers', 'lf4'), true);
  assert.equal(e.equipSlot('lasers', 'lf4'), true);

  const st1 = e.getComputedStats();
  e.switchConfig(2);
  const st2 = e.getComputedStats();
  assert.notEqual(st1.baseLaserDmg, st2.baseLaserDmg);

  // Permanent hull upgrade
  assert.equal(e.upgradeStat('hull'), true);
  assert.equal(e.state.upgrades.hull, 1);

  // Skylab
  assert.equal(e.upgradeSkylab(), true);
  const cr0 = e.state.credits;
  for (let i = 0; i < 25; i++) e.step(0.1, {});
  assert.ok(e.state.credits > cr0, 'Skylab generates passive credits');
});

test('events (Galaxy Gate, Spaceball, Jackpot) & 3s Portal Jump countdown', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('Commander', 'vru');
  e.state.level = 5;

  // 3s portal jump cancels if leaving portal, succeeds if staying
  e.state.player.x = 3180 * MAP_SCALE;
  e.state.player.y = 420 * MAP_SCALE;
  assert.equal(e.tryJumpPortal(), true);
  assert.equal(e.state.jumpTimer, 3.0);
  e.state.player.x = 2600 * MAP_SCALE; // leave portal (>190 units)
  e.step(0.1, {});
  assert.equal(e.state.jumpTimer, 0, 'Leaving portal cancels jump');

  e.state.player.x = 3180 * MAP_SCALE;
  e.state.player.y = 420 * MAP_SCALE;
  assert.equal(e.tryJumpPortal(), true);
  for (let i = 0; i < 65; i++) e.step(0.05, {});
  assert.equal(e.state.mapId, '3-2', 'Staying at portal completes jump from 3-1 to 3-2 after 3s');

  e.startGalaxyGate();
  assert.equal(e.state.mapId, 'gg-alpha');
  assert.equal(e.state.gateWave, 1);

  e.startSpaceball();
  assert.equal(e.state.event.type, 'spaceball');
  assert.ok(e.state.spaceball);
});

test('save/load round-trip and EN/IT localization', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('Saver', 'eic');
  e.state.credits = 98765;
  e.state.drones = 2;
  const raw = e.serialize();

  const e2 = new GameEngine(() => 0.5);
  e2.loadSerialized(raw);
  assert.equal(e2.state.credits, 98765);
  assert.equal(e2.state.drones, 2);

  setLang('it');
  assert.equal(t('shop'), 'Negozio');
  setLang('en');
  assert.equal(t('shop'), 'Shop');
});

test('rival AI pilots, drone formations, skins, auction, and INFINITY redeem code', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('Ace', 'mmo');
  assert.ok(e.state.pilots.some((p) => p.faction !== 'mmo'), 'Enemy AI pilots present');

  // Redeem INFINITY -> +1B Credits & +1B Uridium (one-time)
  const res = e.redeemCode('infinity');
  assert.equal(res.ok, true);
  assert.ok(e.state.credits >= 1_000_000_000);
  assert.ok(e.state.uridium >= 1_000_000_000);
  assert.equal(e.redeemCode('INFINITY').ok, false);

  // Redeem EXP -> +1,000,000 EXP & automatic level-ups (one-time)
  const expRes = e.redeemCode('exp');
  assert.equal(expRes.ok, true);
  assert.ok(e.state.level >= 20, 'EXP code grants 1,000,000 XP and levels pilot up past lvl 20');
  assert.equal(e.redeemCode('EXP').ok, false);

  // Formations & Skins
  assert.equal(e.buyFormation('arrow'), true);
  assert.equal(e.state.droneFormation, 'arrow');
  assert.equal(e.buySkin('enforcer'), true);
  assert.equal(e.state.skinId, 'enforcer');

  // Jump CPU
  e.state.level = 5;
  assert.equal(e.jumpToMap('2-1'), true);
  assert.equal(e.state.mapId, '2-1');

  // Auction bid & resolution
  assert.equal(e.placeAuctionBid('auc_goliath'), true);
  e.state.auction.timeLeft = 0.05;
  e.step(0.1, {});
  assert.ok(e.state.ownedShips.includes('goliath'));
});

test('smartbomb deals 20% remaining HP and Jackpot 30x3 transitions to FFA & victory', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('Bomber', 'mmo');
  e.state.player.x = 1200;
  e.state.player.y = 1200;
  e.state.aliens = [];
  const a = e.spawnAlien('kristallon', e.state.player.x + 80, e.state.player.y);
  a.shield = 0;
  a.hp = 10000;
  assert.equal(e.useSmartbomb(), true);
  assert.equal(a.hp, 8000, 'Smartbomb deals exactly 20% of remaining HP');

  // Jackpot 30x3
  e.startJackpot();
  assert.equal(e.state.mapId, 'jackpot');
  assert.equal(e.state.pilots.length, 89, '29 allies + 30 EIC + 30 VRU = 89 AI + 1 player = 90 ships');
  assert.equal(e.state.event.ffa, false);

  // Remove EIC & VRU -> triggers All vs All (FFA)
  e.state.pilots = e.state.pilots.filter((p) => p.faction === 'mmo');
  e.step(0.05, {});
  assert.equal(e.state.event.ffa, true, 'Last company remaining triggers All vs All');

  // Remove last allies -> player wins Jackpot
  e.state.pilots = [];
  const cr0 = e.state.credits;
  e.step(0.05, {});
  assert.equal(e.state.event.won, true);
  assert.ok(e.state.credits >= cr0 + 500000);
});

test('Cubikon nests spawn with sentinel Protegits and unleash 8-Protegit defense ring on hit', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('CubiHunter', 'mmo');
  e.buildMapEntities('1-6');
  const cubis = e.state.aliens.filter((a) => a.typeId === 'cubikon');
  assert.equal(cubis.length, 2, 'Upper Sector 1-6 has 2 Cubikon nests');
  const cubi = cubis[0];
  const initialProts = e.state.aliens.filter((a) => a.typeId === 'protegit' && a.ownerCubikonId === cubi.id);
  assert.equal(initialProts.length, 4, '4 sentinel Protegits orbit Cubikon');

  // Engaging Cubikon triggers full 8-Protegit swarm
  e.damageAlien(cubi, 1000, 'laser');
  const swarmProts = e.state.aliens.filter((a) => a.typeId === 'protegit' && a.ownerCubikonId === cubi.id);
  assert.equal(swarmProts.length, 8, 'Cubikon unleashes 8-Protegit defense ring');
});

test('RSB-75, EMP-01, tactical mines, P.E.T. 10, Pilot Bio, Havoc, CBS, Spaceball & GG Zeta', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('Legend', 'mmo');
  e.redeemCode('INFINITY');

  // EMP-01 & Mine
  assert.equal(e.fireEmp(), true);
  assert.equal(e.dropMine('acm01'), true);
  assert.equal(e.state.mines.length, 1);

  // P.E.T. 10
  assert.equal(e.buyPet(), true);
  assert.equal(e.setPetGear('kamikaze'), true);
  assert.equal(e.state.pet.gear, 'kamikaze');

  // Pilot Bio (Log-Disks) & Drone Design Havoc
  e.state.logDisks = 10;
  assert.equal(e.upgradeSkill('fatLaser'), true);
  assert.equal(e.state.skills.fatLaser, 1);
  assert.equal(e.buyDroneDesign('havoc'), true);
  assert.equal(e.state.droneDesign, 'havoc');

  // CBS in 4-4
  assert.equal(e.buildCbs(), true);
  assert.equal(e.upgradeCbsModule('laser'), true);
  assert.equal(e.state.cbs.modules.laser, 2);

  // Spaceball
  assert.equal(e.startSpaceball(), true);
  assert.ok(e.state.spaceball);
  const sx0 = e.state.spaceball.x;
  e.hitSpaceball('mmo', 200);
  e.step(0.1, {});
  assert.notEqual(e.state.spaceball.x, sx0);

  // Galaxy Gate Zeta
  assert.equal(e.startGalaxyGate('zeta'), true);
  assert.equal(e.state.gateId, 'zeta');
});

test('IMMORTAL code restores HP at <=1, quickbar shield/bomb/EMP/mine, and RSB-75 x6 3s CD', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('GodMode', 'mmo');
  assert.equal(e.redeemCode('IMMORTAL').ok, true);
  assert.equal(e.state.immortalMode, true);

  // Survives massive damage outside peace zone and restores to max HP
  e.state.player.x = 1200;
  e.state.player.y = 1200;
  const maxHp = e.getComputedStats().maxHp;
  e.damagePlayer(999999);
  assert.equal(e.state.player.alive, true, 'Player cannot die in IMMORTAL mode');
  assert.equal(e.state.player.hp, maxHp, 'HP restores to max upon reaching <= 1');

  // RSB-75 x6 burst sets 3s cooldown
  e.state.aliens = [];
  const a = e.spawnAlien('kristallon', e.state.player.x + 80, e.state.player.y);
  a.shield = 0;
  const hp0 = a.hp;
  e.selectAmmo('rsb75');
  e.state.targetId = a.id;
  e.state.autoFire = true;
  e.step(0.05, {});
  assert.ok(e.state.rsbCd > 2.5 && e.state.rsbCd <= 3.0, 'RSB-75 enters 3s cooldown');
  assert.equal(hp0 - a.hp, e.getComputedStats().baseLaserDmg * 6, 'RSB-75 deals exactly 6x laser dmg');

  // Direct quickbar shortcuts 7/8/9/0
  assert.equal(e.useInstantShield(), true);
  assert.equal(e.useSmartbomb(), true);
  assert.equal(e.fireEmp(), true);
  assert.equal(e.dropMine('acm01'), true);
});

test('stationary auto-repair, halved speed, and max-upgraded laser beamScale', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('Steady', 'mmo');
  assert.equal(e.getComputedStats().speed, 120 * SPEED_SCALE, 'Phoenix + starter engine speed');

  // Auto-repair when stationary & out of combat
  e.state.player.hp = 1000;
  e.state.player.inCombatTimer = 0;
  e.step(0.1, {});
  assert.ok(e.state.player.hp > 1000 && e.state.player.autoRepairing, 'Ship auto-repairs when stationary');

  // Laser beam scale grows with upgrades & skills
  const baseScale = e.getComputedStats().beamScale;
  e.state.upgrades.dmg = 10;
  e.state.skills.fatLaser = 5;
  assert.ok(e.getComputedStats().beamScale > baseScale + 1.5, 'Maxed lasers scale beam size up');
});

test('Pirate maps (5-1, 5-3), Strange sectors (M-1, V-0), and Multi-Part Dreadnought (X-9)', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('Raider', 'mmo');
  e.buildMapEntities('5-3');
  assert.ok(e.state.aliens.some((a) => a.typeId === 'battleray'), 'Pirate 5-3 spawns Battleray carriers');
  assert.ok(e.state.aliens.some((a) => a.typeId === 'interceptor'), 'Battleray has Pirate Interceptors');

  // Strange Mirror Nebula M-1
  e.buildMapEntities('M-1');
  assert.ok(e.state.aliens.some((a) => a.typeId === 'cubikon'), 'M-1 Mirror Nebula populates properly');

  // Giant Dreadnought X-9: core shielded until all 4 shield generators are destroyed
  e.buildMapEntities('X-9');
  const dn = e.state.dreadnought;
  assert.ok(dn && dn.nodes.length === 4, 'X-9 spawns Giant Dreadnought with 4 shield generators');
  const hp0 = dn.hp;
  e.fireLaserAtDreadCore(dn, e.getComputedStats());
  assert.equal(dn.hp, hp0, 'Dreadnought core takes 0 damage while shield generators are alive');

  // Destroy all 4 shield generators -> shields drop -> core takes damage!
  for (const nd of dn.nodes) {
    e.damageDreadNode(nd, 999999);
  }
  assert.equal(dn.shieldsDown, true, 'All 4 generators destroyed drops Dreadnought shields');
  e.fireLaserAtDreadCore(dn, e.getComputedStats());
  assert.ok(dn.hp < hp0, 'Dreadnought core takes damage once shields are down');
});

test('Portal No-Combat Zone protects home-company ships but NOT enemies', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('HomeGuard', 'mmo'); // Home map is 1-1 (MMO)
  const portal11 = { x: 3180 * MAP_SCALE, y: 420 * MAP_SCALE };

  // MMO player near portal on 1-1 is in Peace Zone -> takes 0 damage
  e.state.player.x = portal11.x;
  e.state.player.y = portal11.y;
  const hp0 = e.state.player.hp;
  assert.equal(e.isInPeaceZone(portal11.x, portal11.y, 'mmo'), true);
  e.damagePlayer(500);
  assert.equal(e.state.player.hp, hp0, 'Home-company player takes 0 damage in portal NAZ');

  // EIC enemy near portal on 1-1 is NOT in Peace Zone -> takes full damage!
  const enemy = e.spawnRivalPilot('eic', 'hunter', portal11.x, portal11.y);
  const eHp0 = enemy.hp + enemy.shield;
  assert.equal(e.isInPeaceZone(portal11.x, portal11.y, 'eic'), false);
  e.damageRivalPilot(enemy, 500, 'laser');
  assert.ok(enemy.hp + enemy.shield < eHp0, 'Enemy pilot is NOT protected at foreign portal');

  // MMO player near portal on 2-1 (EIC map) is NOT in Peace Zone -> takes damage!
  e.buildMapEntities('2-1');
  e.state.player.x = 3180 * MAP_SCALE;
  e.state.player.y = 420 * MAP_SCALE;
  const hp21 = e.state.player.hp + e.state.player.shield;
  assert.equal(e.isInPeaceZone(3180 * MAP_SCALE, 420 * MAP_SCALE, 'mmo'), false);
  e.damagePlayer(500);
  assert.ok(e.state.player.hp + e.state.player.shield < hp21, 'Invader is NOT protected on enemy map portal');
});

test('Ship Active Special Abilities (Vengeance Afterburner, Citadel Fortress, Goliath Singularity)', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('AbilityAce', 'mmo');
  e.redeemCode('INFINITY');
  e.state.level = 10;
  e.state.player.x = 1200;
  e.state.player.y = 1200;

  // Vengeance Lightning Afterburner (+45% speed)
  assert.equal(e.buyShip('vengeance'), true);
  const spd0 = e.getComputedStats().speed;
  assert.equal(e.useShipAbility(), true);
  assert.ok(e.state.afterburnerTimer > 0 && e.getComputedStats().speed > spd0 * 1.4, 'Vengeance boosts speed by +45%');

  // Citadel Fortress Shield (-50% incoming damage, stacks with Citadel -50% passive -> 250)
  e.state.abilityCd = 0;
  assert.equal(e.buyShip('citadel'), true);
  assert.equal(e.useShipAbility(), true);
  assert.ok(e.state.fortifyTimer > 0, 'Citadel activates Fortress');
  e.state.player.shield = 0;
  const hp0 = e.state.player.hp;
  e.damagePlayer(1000);
  assert.equal(hp0 - e.state.player.hp, 250, 'Citadel Fortress halves incoming damage on top of passive');

  // Goliath Venom Singularity burst
  e.state.abilityCd = 0;
  assert.equal(e.buyShip('goliath'), true);
  e.state.aliens = [];
  const target = e.spawnAlien('kristallon', e.state.player.x + 120, e.state.player.y);
  const thp0 = target.hp + target.shield;
  e.state.targetId = target.id;
  assert.equal(e.useShipAbility(), true);
  assert.ok(target.hp + target.shield < thp0, 'Goliath Venom Singularity blasts target');
});

test('Quick Attack targets nearest hostile enemy pilot, NPC, or Dreadnought generator and enables autofire', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('QuickDraw', 'mmo');
  e.state.level = 5; // beginners are steered toward aliens instead
  e.state.player.x = 1200;
  e.state.player.y = 1200;
  e.state.aliens = [];
  e.state.pilots = [];

  const farNpc = e.spawnAlien('streuner', 1800, 1200);
  const ally = e.spawnRivalPilot('mmo', 'ace', 1240, 1200);
  const nearHostile = e.spawnRivalPilot('eic', 'hunter', 1320, 1200);
  const closerNpc = e.spawnAlien('lordakia', 1280, 1200);

  // Should ignore closer ally (1240) and lock closest hostile NPC (1280)
  const hit1 = e.quickAttack();
  assert.equal(hit1.id, closerNpc.id, 'Locks closest hostile NPC and skips ally');
  assert.equal(e.state.targetId, closerNpc.id);
  assert.equal(e.state.autoFire, true);
  assert.notEqual(hit1.id, ally.id);

  // Remove closerNpc -> should lock nearHostile enemy pilot over farNpc
  e.state.aliens = [farNpc];
  const hit2 = e.quickAttack();
  assert.equal(hit2.id, nearHostile.id, 'Locks nearest hostile enemy pilot over farther NPC');
});

test('Galaxy Gate Materializer spins pieces to build all 7 gates (Alpha..Kronos) and enters built gate', () => {
  const e = new GameEngine(() => 0.25); // 0.25 always hits Gate Piece (< 0.52)
  e.createPilot('Spinner', 'mmo');
  e.redeemCode('INFINITY');

  // Cannot enter unbuilt Kronos yet
  assert.equal(e.enterBuiltGate('kronos'), false, 'Kronos locked until built in Materializer');

  // Spin 45 times to assemble Kronos (45 parts required)
  const spin = e.spinGateMachine('kronos', 45, true);
  assert.equal(spin.spins, 45);
  assert.equal(spin.gatesBuilt, 1, '45 parts build 1 Kronos Gate');
  assert.equal(e.state.gateMaterializer.built.kronos, 1);

  // Enter built Kronos gate -> decrements built count and launches wave 1
  assert.equal(e.enterBuiltGate('kronos'), true);
  assert.equal(e.state.gateMaterializer.built.kronos, 0);
  assert.equal(e.state.gateId, 'kronos');
  assert.equal(e.state.mapId, 'gg-alpha');

  // Kronos Wave 5 spawns the articulated Kronos Leviathan boss!
  e.startGateWave(5);
  assert.ok(e.state.leviathan && e.state.leviathan.alive && e.state.leviathan.segments.length === 6);
});

test('Articulated Space Leviathan (W-1), Sector Control Beacons (4-4), and Kill Streaks', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('Warlord', 'mmo');

  // Sector 4-4 has 3 capturable beacons
  e.buildMapEntities('4-4');
  assert.equal(e.state.beacons.length, 3, 'Sector 4-4 spawns 3 Orbital Beacons');
  e.state.pilots = []; // Isolate player capture
  e.state.player.x = e.state.beacons[0].x;
  e.state.player.y = e.state.beacons[0].y;
  for (let i = 0; i < 60; i++) e.step(0.1, {});
  assert.equal(e.state.beacons[0].owner, 'mmo', 'Player captures Alpha Beacon for MMO');

  e.state.player.x = e.state.beacons[1].x;
  e.state.player.y = e.state.beacons[1].y;
  for (let i = 0; i < 60; i++) e.step(0.1, {});
  assert.equal(e.state.beaconController, 'mmo', 'Holding 2/3 beacons grants MMO +25% sector control');

  // Kill streaks trigger DOUBLE KILL & TRIPLE KILL banners
  e.state.aliens = [];
  const a1 = e.spawnAlien('streuner', 1200, 1200);
  const a2 = e.spawnAlien('streuner', 1250, 1200);
  e.damageAlien(a1, 99999, 'laser');
  e.damageAlien(a2, 99999, 'laser');
  assert.equal(e.state.killStreak, 2);
  assert.equal(e.state.streakBanner?.title, 'DOUBLE KILL');

  // Space Leviathan in W-1: destroying segments weakens head & drops loot, slaying head awards Leviathan Slayer
  e.buildMapEntities('W-1');
  const lv = e.state.leviathan;
  assert.ok(lv && lv.segments.length === 6, 'W-1 spawns Articulated Space Leviathan with 6 segments');
  const seg0 = lv.segments[0];
  e.damageLeviathanPart(seg0, 999999, false);
  assert.equal(seg0.alive, false, 'Destroying segment kills it independently');
  const energyBefore = e.state.extraEnergy;
  e.damageLeviathanPart(lv, 9999999, true);
  assert.equal(lv.alive, false, 'Slaying Leviathan head defeats boss');
  assert.ok(e.state.extraEnergy > energyBefore, 'Slaying Leviathan awards Extra Energy for Gate Machine');
  assert.equal(e.state.streakBanner?.title, '🐉 LEVIATHAN SLAYER!');
});

test('Ship faces target while attacking and player lasers slightly outrange aliens', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('Kiter', 'mmo');
  e.state.player.x = 1200;
  e.state.player.y = 1200;
  e.state.player.angle = Math.PI; // initially facing left
  e.state.aliens = [];
  const alien = e.spawnAlien('lordakia', 1500, 1200); // 300 units right

  const playerRange = e.getComputedStats().maxRange;
  assert.ok(playerRange > alien.range && playerRange - alien.range <= 120, 'Player LF-1 slightly outranges aliens');

  e.state.targetId = alien.id;
  e.state.autoFire = true;
  // Strafe vertically while shooting alien to the right -> ship nose rotates to face alien (angle ~ 0)
  for (let i = 0; i < 14; i++) e.step(0.05, { moveX: 0, moveY: 1 });
  const angToAlien = Math.atan2(alien.y - e.state.player.y, alien.x - e.state.player.x);
  assert.ok(Math.abs(e.state.player.angle - angToAlien) < 0.25, 'Ship points straight at attacked alien');
});

test('DarkOrbit Battlegrounds (4-1..4-3), Blacklight (4-5), Ice Meteoroid (B-1), Radiation, Auto-Rocket & Invasions', () => {
  const e = new GameEngine(() => 0.4);
  e.createPilot('DarkAce', 'mmo');
  e.redeemCode('INFINITY');
  e.state.level = 10;

  // 4-1 Battleground has 24 Bonus Boxes (2x density) + interconnected portals
  e.buildMapEntities('4-1');
  assert.equal(e.state.boxes.length, 24, 'PvP Battlegrounds spawn 2x Bonus Boxes (24)');

  // 4-5 Über Boss Hub spawns Emperor Kristallon & links to CG-1 Cubikon Graveyard; 1-BL spawns Mindfire Behemoth
  e.buildMapEntities('4-5');
  assert.ok(e.state.aliens.some((a) => a.typeId === 'emperor_kristallon'), '4-5 spawns Emperor Kristallon');
  e.buildMapEntities('1-BL');
  assert.ok(e.state.aliens.some((a) => a.typeId === 'mindfire'), '1-BL Blacklight spawns Mindfire Behemoth');

  // B-1 Ice Meteoroid splits into 4 Icy shards on damage
  e.buildMapEntities('B-1');
  e.state.aliens = [];
  const met = e.spawnAlien('ice_meteoroid', 1600, 1200);
  e.damageAlien(met, 500, 'laser');
  assert.equal(e.state.aliens.filter((a) => a.typeId === 'icy').length, 4, 'Ice Meteoroid splits into 4 Icy shards');

  // Radiation Zone damages ship near map border
  e.state.player.x = 50;
  e.state.player.y = 50;
  const hpBeforeRad = e.state.player.hp + e.state.player.shield;
  for (let i = 0; i < 12; i++) e.step(0.1, {});
  assert.equal(e.state.inRadiation, true);
  assert.ok(e.state.player.hp + e.state.player.shield < hpBeforeRad, 'Radiation Zone damages ship near borders');

  // Auto-Rocket CPU + Twin/Quad Wingtip Lasers
  e.buildMapEntities('1-2');
  e.state.player.x = 1200;
  e.state.player.y = 1200;
  e.buyShip('goliath');
  e.buyEquipment('lasers', 'lf3');
  e.equipSlot('lasers', 'lf3');
  assert.equal(e.toggleAutoRocket(), true);
  e.state.aliens = [];
  const tgt = e.spawnAlien('kristallon', 1420, 1200);
  e.state.targetId = tgt.id;
  e.state.autoFire = true;
  e.step(0.05, {});
  assert.ok(e.state.lasers.filter((l) => l.isPlayer).length >= 2, 'Twin wingtip laser bolts emitted');
  assert.ok(e.state.projectiles.length >= 1, 'Auto-Rocket CPU fired rocket automatically');

  // Dynamic Sector Invasion spawns Emperor Kristallon
  assert.equal(e.triggerSectorEvent('invasion'), 'invasion');
  assert.ok(e.state.aliens.some((a) => a.typeId === 'emperor_kristallon'), 'Invasion spawns Emperor Kristallon');

  // Portal Proximity prompt detects nearby portal
  e.state.player.x = 360 * MAP_SCALE;
  e.state.player.y = 2220 * MAP_SCALE;
  e.step(0.05, {});
  assert.equal(e.state.nearbyPortal?.to, '1-1', 'Nearby portal detected for quick jump prompt');
});

test('HST-2 Hellstorm 5-Salvo, Aegis Repair Pod, Spearhead JAMX, Magnetic Tractor Beam, X-3 maps & Ace Bounty', () => {
  const e = new GameEngine(() => 0.45);
  e.createPilot('Veteran', 'mmo');
  e.redeemCode('INFINITY');
  e.state.level = 10;

  // Upper company sector 1-3 has MMO safe portals & Ace Bounty commander
  e.buildMapEntities('1-3');
  assert.equal(e.isInPeaceZone(360 * MAP_SCALE, 2220 * MAP_SCALE, 'mmo'), true, '1-3 MMO portal has No-Combat Zone');
  assert.equal(e.isInPeaceZone(360 * MAP_SCALE, 2220 * MAP_SCALE, 'eic'), false, '1-3 MMO portal does NOT protect enemies');
  const ace = e.state.pilots.find((pl) => pl.isAceBounty);
  assert.ok(ace, 'High-Value Ace Bounty commander spawned');

  // HST-2 Hellstorm 5-Salvo launches 5 curved missiles & auto-reloads
  e.state.player.x = 1200;
  e.state.player.y = 1200;
  e.state.aliens = [];
  const tgt = e.spawnAlien('kristallon', 1420, 1200);
  e.state.targetId = tgt.id;
  assert.equal(e.fireHellstorm(), true);
  assert.equal(e.state.projectiles.length, 5, 'Hellstorm launches 5 missiles in a fan salvo');
  assert.equal(e.state.launcherLoaded, 0);
  for (let i = 0; i < 20; i++) e.step(0.1, {});
  assert.ok(e.state.launcherLoaded >= 1, 'Hellstorm auto-loader reloads rockets');

  // Aegis [T] Repair Pod heals player inside radius
  assert.equal(e.buyShip('aegis'), true);
  e.state.abilityCd = 0;
  e.state.player.hp = 5000;
  assert.equal(e.useShipAbility(), true);
  assert.ok(e.state.repairPod, 'Aegis deploys 3D Repair Pod');
  e.step(0.1, { moveX: 1, moveY: 0 }); // even while moving, Repair Pod heals!
  assert.ok(e.state.player.hp > 5000, 'Repair Pod heals hull inside aura');

  // Spearhead [T] JAMX strips enemy cloak & Instant Shield
  assert.equal(e.buyShip('spearhead'), true);
  e.state.abilityCd = 0;
  const enemy = e.spawnRivalPilot('eic', 'ace', e.state.player.x + 120, e.state.player.y);
  enemy.cloakTimer = 5;
  enemy.invulnTimer = 4;
  assert.equal(e.useShipAbility(), true);
  assert.equal(enemy.cloakTimer, 0, 'Spearhead JAMX strips enemy cloak');
  assert.equal(enemy.invulnTimer, 0, 'Spearhead JAMX cancels enemy Instant Shield');

  // Magnetic Tractor Beam pulls nearby Bonus Box (< 145 units)
  e.state.boxes = [{ id: 'box_tb', kind: 'bonusBox', x: e.state.player.x + 110, y: e.state.player.y, size: 20 }];
  e.step(0.05, {});
  assert.equal(e.state.tractorBeams.length, 1, 'Tractor beam engages on nearby box');
  assert.ok(e.state.boxes[0].x < e.state.player.x + 110, 'Tractor beam pulls box toward ship');
});

test('Diverse AI pilots: 50% PRO split, unique ships/ammo/skills, SAB-50 drain & Allied Aegis healing', () => {
  let seed = 1;
  const rng = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const e = new GameEngine(rng);
  e.createPilot('Commander', 'mmo');

  // Map spawns 6 unique pilots: 3 PRO (50%) + 3 Regular (50%)
  e.buildMapEntities('1-2');
  assert.equal(e.state.pilots.length, 6);
  const proCount = e.state.pilots.filter((pl) => pl.isPro).length;
  assert.equal(proCount, 3, 'Half of all sector pilots are PRO players (3/6)');
  const uniqueNames = new Set(e.state.pilots.map((pl) => pl.baseName));
  assert.equal(uniqueNames.size, 6, 'Every pilot on the map is a different unique player');

  // Jackpot 90-ship arena also has ~50% PRO players
  e.startJackpot();
  const jpPros = e.state.pilots.filter((pl) => pl.isPro).length;
  assert.ok(jpPros >= 44 && jpPros <= 46, `Half of Jackpot pilots are PRO (${jpPros}/89)`);

  // PRO pilot switches to SAB-50 when shield is low and enemy has shields + switches formation to turtle/diamond
  e.buildMapEntities('1-2');
  e.state.pilots = [];
  e.state.aliens = [];
  e.state.player.x = 1200;
  e.state.player.y = 1200;
  e.state.player.shield = 2000;
  const proEnemy = e.spawnRivalPilot('eic', 'hunter', 1420, 1200, true);
  proEnemy.shield = 100;
  proEnemy.rsbCd = 10;
  proEnemy.fireCd = 0;
  e.step(0.1, {});
  assert.equal(proEnemy.activeAmmo, 'sab50', 'PRO switches to SAB-50 to leech shields when low');
  assert.ok(proEnemy.formation === 'diamond' || proEnemy.formation === 'turtle', 'PRO switches to defensive drone formation');

  // Allied Aegis heals injured player automatically!
  e.state.pilots = [];
  e.state.player.hp = 1000;
  const aegisAlly = e.spawnRivalPilot('mmo', 'defender', 1320, 1200, true);
  aegisAlly.shipId = 'aegis';
  aegisAlly.abilityCd = 0;
  e.step(0.1, {});
  assert.ok(e.state.player.hp > 1000, 'Allied Aegis automatically heals injured player');
});

test('Full DarkOrbit galaxy tiers (Lowers, Uppers NO safe zone, Battle 4-1..4-5, Pirate Palladium, Blacklight X-BL) & Base-Respawn AI return routine', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('GalacticAce', 'mmo');
  e.redeemCode('INFINITY');
  e.state.level = 12;

  // 1. Lowers (X-1..X-4) HAVE safe zones for home company; Uppers (X-5..X-8) have NO safe zones even near X-8 station!
  assert.equal(e.isInPeaceZone(420 * MAP_SCALE, 2180 * MAP_SCALE, 'mmo', MAPS['1-1']), true, '1-1 Home Station is safe for MMO');
  assert.equal(e.isInPeaceZone(360 * MAP_SCALE, 2220 * MAP_SCALE, 'mmo', MAPS['1-4']), true, '1-4 Lower portal is safe for MMO');
  assert.equal(e.isInPeaceZone(2920 * MAP_SCALE, 1300 * MAP_SCALE, 'mmo', MAPS['1-8']), false, '1-8 Upper Outpost has NO safe zone (constant PvP)');
  assert.equal(e.isInPeaceZone(360 * MAP_SCALE, 2220 * MAP_SCALE, 'eic', MAPS['2-5']), false, '2-5 Upper portal has NO safe zone');
  assert.equal(e.isInPeaceZone(360 * MAP_SCALE, 380 * MAP_SCALE, 'mmo', MAPS['4-1']), false, '4-1 Battleground has NO safe zone');

  // 2. 4-5 connects to Cubikon Graveyard (CG-1) with 5 Cubikon nests
  assert.ok(MAPS['4-5'].portals.some((p) => p.to === 'CG-1'), '4-5 connects to Cubikon Graveyard (CG-1)');
  e.buildMapEntities('CG-1');
  assert.equal(e.state.aliens.filter((a) => a.typeId === 'cubikon').length, 5, 'CG-1 spawns 5 Cubikon nests');

  // 3. Pirate 5-3 spawns Palladium crystals & 15 Palladium exchanges for +1 GG Extra Energy
  e.buildMapEntities('5-3');
  const palBoxes = e.state.boxes.filter((b) => b.kind === 'palladium');
  assert.equal(palBoxes.length, 26, '5-3 spawns 26 Palladium crystals in fog field');
  const en0 = e.state.extraEnergy;
  for (let i = 0; i < 15; i++) e.collectBox({ kind: 'palladium', x: 1000, y: 2000 });
  assert.equal(e.state.palladium, 15);
  assert.equal(e.exchangePalladium(), true);
  assert.equal(e.state.palladium, 0);
  assert.equal(e.state.extraEnergy, en0 + 1, '15 Palladium exchanges for +1 Galaxy Gate Extra Energy');

  // 4. Galaxy route connectivity from home bases to battle, upper, pirate, blacklight, & special maps
  for (const dest of ['1-4', '4-1', '4-4', '4-5', 'CG-1', '5-3', '1-8', '1-BL', '2-BL', '3-BL', 'X-9', 'W-1']) {
    const rt = e.findMapRoute('2-1', dest);
    assert.ok(rt.length >= 2 && rt[0] === '2-1' && rt[rt.length - 1] === dest, `Valid portal route 2-1 -> ${dest}`);
  }

  // 5. Destroyed enemy AI (EIC in 4-4) respawns at 2-1 Home Base in pilotTransit, repairs, & travels back to 4-4!
  e.buildMapEntities('4-4');
  e.state.pilots = [];
  e.state.pilotTransit = [];
  const enemy = e.spawnRivalPilot('eic', 'hunter', 1200, 1200, true);
  enemy.invulnTimer = 0;
  e.damageRivalPilot(enemy, 999999, 'laser');
  assert.equal(e.state.pilots.length, 0, 'Destroyed EIC pilot does not magically respawn on 4-4');
  assert.equal(e.state.pilotTransit.length, 1, 'Destroyed EIC pilot queued at home base 2-1 to repair & return');
  assert.equal(e.state.pilotTransit[0].homeMap, '2-1');
  assert.equal(e.state.pilotTransit[0].phase, 'repairing');
  assert.equal(e.state.pilotTransit[0].assignedMap, '4-4');

  // Fast-forward repair + multi-sector transit until pilot arrives back at 4-4 via portal!
  for (let i = 0; i < 30; i++) e.updatePilotTransit(1.0);
  assert.equal(e.state.pilotTransit.length, 0, 'Pilot finished transit back to 4-4');
  assert.equal(e.state.pilots.length, 1, 'Repaired EIC pilot warped back into 4-4');
  assert.equal(e.state.pilots[0].hp, e.state.pilots[0].maxHp, 'Returned pilot is fully repaired');
  assert.equal(e.state.pilots[0].aiState, 'routine', 'Returned pilot resumed routine');

  // 6. Visible base repair when player is on home map (1-1): destroyed MMO ally respawns at 1-1 station, repairs, & resumes!
  e.buildMapEntities('1-1');
  e.state.pilots = [];
  const ally = e.spawnRivalPilot('mmo', 'defender', 1800, 1300, false);
  const attacker = e.spawnRivalPilot('eic', 'hunter', 1850, 1300, true);
  e._damageAiVsAi(ally, 999999, attacker);
  const repAlly = e.state.pilots.find((pl) => pl.faction === 'mmo');
  assert.ok(repAlly, 'Destroyed MMO ally visibly respawned at 1-1 Home Station');
  assert.equal(repAlly.aiState, 'repairing_at_base');
  assert.ok(repAlly.hp < repAlly.maxHp, 'Respawns damaged and repairs at Home Station');
  for (let i = 0; i < 60; i++) e.step(0.1, {});
  assert.equal(repAlly.hp, repAlly.maxHp, 'Repaired to full HP at Home Station');
  assert.equal(repAlly.aiState, 'routine', 'Resumed routine once repaired');

  // 7. Player death on 4-4 respawns on company Home Base (1-1)
  e.buildMapEntities('4-4');
  e.state.immortalMode = false;
  e.damagePlayer(999999);
  assert.equal(e.state.player.alive, false);
  e.respawnPlayer();
  assert.equal(e.state.mapId, '1-1', 'Player respawns at company Home Base 1-1');
  assert.equal(e.state.player.alive, true);
});

test('enemy kills leave no crates or booty boxes on the ground', () => {
  // rng 0.01 forces the old 45% cargo roll to succeed, so any leftover drop code would show up
  const e = new GameEngine(() => 0.01);
  e.createPilot('Looter', 'mmo');
  e.state.aliens = [];
  e.state.boxes = [];
  const killed = [];
  for (const typeId of ['streuner', 'cubikon', 'kristallon']) {
    const a = e.spawnAlien(typeId, e.state.player.x + 150, e.state.player.y);
    for (let i = 0; i < 50 && e.state.aliens.includes(a); i++) e.damageAlien(a, 99999, 'laser');
    assert.equal(e.state.aliens.includes(a), false, `${typeId} was killed`);
    killed.push(typeId);
  }
  assert.equal(killed.length, 3);
  const crates = e.state.boxes.filter((b) => b.kind === 'cargoBox' || b.kind === 'pirateBootyBox');
  assert.equal(crates.length, 0, 'no enemy-dropped crates on the field');
});

// Small deterministic RNG so behaviour tests exercise varied but repeatable rolls
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function emptySector(rng = seeded(1), map = '1-4') {
  const e = new GameEngine(rng);
  e.createPilot('Probe', 'mmo');
  e.buildMapEntities(map);
  Object.assign(e.state, { aliens: [], pilots: [], boxes: [] });
  e.state.director.cd = 1e9;
  e.state.director.skirmishCd = 1e9;
  e.state.player.x = WORLD.WIDTH / 2;
  e.state.player.y = WORLD.HEIGHT / 2;
  return e;
}

test('sectors are larger and every fixed object and spawn stays inside them', () => {
  for (const id of Object.keys(MAPS)) {
    const e = new GameEngine(seeded(id.length + 3));
    e.createPilot('Scout', 'mmo');
    e.buildMapEntities(id);
    const b = e.getMapBounds(id);
    const m = MAPS[id];
    for (const o of [m.station, m.blackHole, ...m.portals, ...e.state.aliens, ...e.state.boxes, ...e.state.pilots]) {
      if (!o) continue;
      assert.ok(o.x > 0 && o.y > 0 && o.x < b.width && o.y < b.height, `${id}: object inside sector`);
    }
  }
  assert.equal(WORLD.WIDTH, 7200);
});

test('movement does not depend on the frame rate', () => {
  const run = (fps) => {
    const e = emptySector();
    for (let i = 0; i < fps * 2; i++) e.step(1 / fps, { moveX: 1, moveY: 0 });
    for (let i = 0; i < fps; i++) e.step(1 / fps, {});
    return e.state.player.x;
  };
  assert.ok(Math.abs(run(30) - run(120)) < 14, `30 fps ${run(30)} vs 120 fps ${run(120)}`);
});

test('alien packs alert together, keep apart, and turn without snapping', () => {
  const e = emptySector();
  const { x, y } = e.state.player;
  e.state.immortalMode = true;
  const pack = [0, 1, 2, 3].map((i) => e.spawnAlien('lordakia', x + 380 + i * 6, y + i * 4, { packId: 'p', homeX: x + 380, homeY: y }));
  pack[3].x = x + 700; // out of its own sight range
  e.step(1 / 60, {});
  assert.ok(pack.every((a) => a.mode === 'fight'), 'whole pack reacts, not only the one that saw the player');
  let maxTurn = 0;
  for (let i = 0; i < 360; i++) {
    const before = pack.map((a) => a.angle);
    e.step(1 / 60, {});
    pack.forEach((a, k) => { maxTurn = Math.max(maxTurn, Math.abs(Math.atan2(Math.sin(a.angle - before[k]), Math.cos(a.angle - before[k])))); });
  }
  let closest = Infinity;
  for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) closest = Math.min(closest, Math.hypot(pack[i].x - pack[j].x, pack[i].y - pack[j].y));
  assert.ok(closest > 18, `aliens do not stack (closest ${closest.toFixed(1)})`);
  assert.ok(maxTurn < 0.45, `smooth turning (max ${maxTurn.toFixed(2)} rad per frame)`);
});

test('marked strikes can be dodged, hit those who stay, and die with their caster', () => {
  const e = emptySector();
  const p = e.state.player;
  const strike = () => e.addHazard({ kind: 'circle', x: p.x, y: p.y, r: 105, dur: 1.0, dmg: 400, color: '#f43f5e', ownerId: 'x' });
  const total = () => p.hp + p.shield;
  strike();
  let before = total();
  for (let i = 0; i < 70; i++) e.step(1 / 60, {});
  assert.ok(total() < before - 200, 'standing still takes the hit');
  strike();
  before = total();
  p.energy = 50;
  for (let i = 0; i < 70; i++) e.step(1 / 60, { moveX: 1 });
  assert.ok(total() >= before, 'flying out avoids it');
  assert.ok(e.state.hazards.length === 0 && p.energy > 65, 'dodging pays back boost energy');

  const brute = e.spawnAlien('sibelon', p.x + 150, p.y);
  e.addHazard({ kind: 'circle', x: p.x, y: p.y, r: 105, dur: 1, dmg: 400, color: '#fff', ownerId: brute.id });
  while (e.state.aliens.includes(brute)) e.damageAlien(brute, 99999);
  assert.equal(e.state.hazards.length, 0, 'killing the caster cancels its strike');
});

test('kills made by other pilots do not pay the player', () => {
  const e = emptySector();
  const ally = e.spawnRivalPilot('mmo', 'hunter', 1000, 1000, true);
  const a = e.spawnAlien('streuner', 1100, 1000);
  const cr = e.state.credits;
  while (e.state.aliens.includes(a)) e.damageAlien(a, 5000, 'laser', 0, ally);
  assert.equal(e.state.credits, cr);
});

test('director sends an ambush to an idle player and cleans it up afterwards', () => {
  const e = emptySector();
  e.state.director.cd = 0;
  e.state.immortalMode = true;
  for (let i = 0; i < 60 * 10; i++) e.step(1 / 60, {});
  assert.ok(e.state.aliens.some((a) => a.ambush), 'ambush arrived');
  e.state.director.cd = 1e9;
  e.state.player.x = 600;
  e.state.player.y = 600;
  e.step(1 / 60, {});
  assert.ok(!e.state.aliens.some((a) => a.ambush), 'ambushers leave when far away');
});

test('squad skirmish resolves, rewards a win, and leaves no extra pilots behind', () => {
  const e = emptySector(seeded(5));
  e.state.level = 5;
  e.state.immortalMode = true;
  e.state.director.skirmishCd = 0;
  e.step(1 / 60, {});
  const k = e.state.skirmish;
  assert.ok(k && e.state.pilots.length === 7, '3 allies against 4 enemies');
  e.state.player.x = k.x;
  e.state.player.y = k.y;
  const cr = e.state.credits;
  for (const foe of e.state.pilots.filter((x) => x.faction === k.foeFaction)) {
    foe.invulnTimer = 0;
    while (e.state.pilots.includes(foe)) { foe.invulnTimer = 0; e.damageRivalPilot(foe, 99999); }
  }
  e.state.director.skirmishCd = 1e9;
  e.step(1 / 60, {});
  assert.equal(e.state.skirmish, null);
  assert.ok(e.state.credits > cr + 20000, 'victory reward');
  for (let i = 0; i < 60 * 40; i++) e.step(1 / 60, {});
  assert.equal(e.state.pilots.length, 0, 'survivors warped out');
});

test('beginners are left alone by enemy pilots until they shoot first', () => {
  const e = emptySector();
  e.state.level = 1;
  const p = e.state.player;
  const foe = e.spawnRivalPilot('eic', 'hunter', p.x + 200, p.y, true);
  for (let i = 0; i < 120; i++) e.step(1 / 60, {});
  assert.notEqual(foe.tgtId, 'player');
  foe.invulnTimer = 0;
  e.damageRivalPilot(foe, 50);
  for (let i = 0; i < 60; i++) e.step(1 / 60, {});
  assert.equal(foe.tgtId, 'player', 'answers when provoked');
});
