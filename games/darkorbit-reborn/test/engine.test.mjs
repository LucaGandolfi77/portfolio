import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../src/engine.js';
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
  e.state.player.x = 1800 + 240;
  e.state.player.y = 1300;
  const bx0 = e.state.player.x;
  e.step(0.1, {});
  assert.ok(e.state.player.x < bx0, 'Black hole pulls ship inward');

  // Event horizon destroys ship
  e.state.player.x = 1800 + 50;
  e.state.player.y = 1300;
  e.step(0.05, {});
  assert.equal(e.state.player.alive, false);
});

test('combat, SAB-50 shield leech, rockets, and extensions', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('Fighter', 'mmo');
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

  // Extension: bomb
  e.state.uridium = 10000;
  assert.equal(e.buyExtension('bomb'), true);
  assert.equal(e.activateExtension(), true);
});

test('hangar slots, dual configs, mining, refining, and skylab', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('Builder', 'eic');
  e.state.credits = 500000;
  e.state.uridium = 50000;
  e.state.level = 10;

  assert.equal(e.buyShip('goliath'), true);
  assert.equal(e.buyEquipment('lasers', 'lf4'), true);
  assert.equal(e.equipSlot('lasers', 'lf4'), true);

  const st1 = e.getComputedStats();
  e.switchConfig(2);
  const st2 = e.getComputedStats();
  assert.notEqual(st1.baseLaserDmg, st2.baseLaserDmg);

  // Refining
  e.state.ores = { prometium: 4, endurium: 2 };
  assert.equal(e.refineOre('prometid'), true);
  assert.equal(e.state.ores.prometid, 1);

  // Skylab
  assert.equal(e.upgradeSkylab(), true);
  const cr0 = e.state.credits;
  for (let i = 0; i < 25; i++) e.step(0.1, {});
  assert.ok(e.state.credits > cr0, 'Skylab generates passive credits');
});

test('events (Galaxy Gate, Battle Royale, Convoy) and wingmen', () => {
  const e = new GameEngine(() => 0.5);
  e.createPilot('Commander', 'vru');
  e.state.credits = 50000;
  assert.equal(e.recruitWingman(), true);
  assert.equal(e.state.wingmen.length, 1);

  e.startGalaxyGate();
  assert.equal(e.state.mapId, 'gg-alpha');
  assert.equal(e.state.gateWave, 1);

  e.startBattleRoyale();
  assert.equal(e.state.event.type, 'royale');
  assert.equal(e.state.aliens.length, 15);

  e.startConvoy();
  assert.equal(e.state.event.type, 'convoy');
  assert.equal(e.state.event.freighters.length, 4);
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
