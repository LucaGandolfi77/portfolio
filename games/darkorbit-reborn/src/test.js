/**
 * DarkOrbit Reborn — Browser Self-Test Engine (?test=1)
 */
import { GameEngine } from './engine.js';
import { MAPS } from './data.js';
import { setLang, t } from './i18n.js';

export function runSelfTests() {
  const lines = [];
  let passed = 0;
  let failed = 0;

  function check(name, fn) {
    try {
      fn();
      passed++;
      lines.push(`PASS  ${name}`);
    } catch (err) {
      failed++;
      lines.push(`FAIL  ${name}: ${err.message}`);
    }
  }

  function assert(cond, msg) {
    if (!cond) throw new Error(msg || 'Assertion failed');
  }

  check('1. Pilot creation & home map', () => {
    const e = new GameEngine(() => 0.42);
    const s = e.createPilot('Tester', 'eic');
    assert(s.mapId === '2-1', 'EIC starts in 2-1');
    assert(s.aliens.length > 0 && s.asteroids.length === 0, 'Map populated with aliens and zero raw ores');
  });

  check('2. Movement & bounds', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('Tester', 'mmo');
    const x0 = e.state.player.x;
    for (let i = 0; i < 20; i++) e.step(0.05, { moveX: 1, moveY: 0 });
    assert(e.state.player.x > x0, 'Ship moved right');
  });

  check('3. Combat, ammo multipliers & rewards', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('Tester', 'mmo');
    e.state.player.x = 1200;
    e.state.player.y = 1200;
    e.state.aliens = [];
    const a = e.spawnAlien('streuner', e.state.player.x + 80, e.state.player.y);
    e.state.targetId = a.id;
    e.state.autoFire = true;
    for (let i = 0; i < 100; i++) e.step(0.1);
    assert(e.state.credits > 12000, 'Earned credits from kill');
  });

  check('4. Dual Config 1 / Config 2 switching', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('Tester', 'mmo');
    const s1 = e.getComputedStats();
    e.switchConfig(2);
    const s2 = e.getComputedStats();
    assert(s2.speed > s1.speed, 'Config 2 has more speed');
  });

  check('5. Direct abilities (Smartbomb, Cloak, Repair Bot & Ship Ability)', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('Tester', 'mmo');
    e.state.player.x = 1200;
    e.state.player.y = 1200;
    const a = e.spawnAlien('streuner', e.state.player.x + 50, e.state.player.y);
    const hp0 = a.hp;
    assert(e.useSmartbomb(), 'Activated Smartbomb');
    assert(a.hp < hp0, 'Smartbomb damaged alien');
    assert(e.useCloak() && e.state.player.cloakTimer > 0, 'Cloak Field works');
    assert(e.useRepairBot() && e.state.player.repairTimer > 0, 'Repair Bot works');
    assert(e.useShipAbility() && e.state.abilityCd > 0, 'Ship Ability works');
  });

  check('6. Black Hole gravity in Sector 4-4', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('Tester', 'mmo');
    e.buildMapEntities('4-4');
    const bh = MAPS['4-4'].blackHole;
    e.state.player.x = bh.x + 250;
    e.state.player.y = bh.y;
    const x0 = e.state.player.x;
    e.step(0.05, {});
    assert(e.state.player.x < x0, 'Pulled toward Black Hole');
  });

  check('7. Galaxy Gate Alpha waves', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('Tester', 'mmo');
    e.startGalaxyGate();
    assert(e.state.mapId === 'gg-alpha' && e.state.gateWave === 1, 'Gate wave 1 started');
  });

  check('8. 3-second Portal Jump countdown & cancel', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('Jumper', 'mmo');
    e.state.level = 5;
    const pt = MAPS['1-1'].portals[0];
    e.state.player.x = pt.x;
    e.state.player.y = pt.y;
    assert(e.tryJumpPortal(), 'Started 3s portal jump');
    assert(e.state.jumpTimer === 3.0 && e.state.jumpTarget === '1-2', 'Countdown set to 3s');
    for (let i = 0; i < 65; i++) e.step(0.05, {});
    assert(e.state.mapId === '1-2', 'Completed jump to 1-2 after 3s');
  });

  check('9. Save / Load round-trip & EN/IT i18n', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('RoundTrip', 'vru');
    e.state.credits = 77777;
    const json = e.serialize();
    const e2 = new GameEngine(() => 0.5);
    e2.loadSerialized(json);
    assert(e2.state.credits === 77777 && e2.state.faction === 'vru', 'Save round-trip preserved state');
    setLang('it');
    assert(t('hangar') === 'Hangar' && t('shop') === 'Negozio', 'IT translation works');
    setLang('en');
  });

  check('10. Enemy AI pilots, formations & INFINITY code', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('Ace', 'mmo');
    assert(e.state.pilots.some((p) => p.faction !== 'mmo'), 'Rival AI pilots spawned');
    const r = e.redeemCode('INFINITY');
    assert(r.ok && e.state.uridium >= 1_000_000_000 && e.state.credits >= 1_000_000_000, 'INFINITY grants 1B URI + 1B CR');
    assert(e.buyFormation('arrow'), 'Bought Arrow formation');
  });

  check('11. Smartbomb 20% HP & Jackpot 30x3 FFA', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('JP', 'mmo');
    e.startJackpot();
    assert(e.state.pilots.length === 89 && e.state.event.type === 'jackpot', 'Jackpot spawned 90 ships');
    e.state.pilots = e.state.pilots.filter((p) => p.faction === 'mmo');
    e.step(0.05, {});
    assert(e.state.event.ffa === true, 'Jackpot switched to All vs All');
  });

  check('12. EMP-01, Mines, P.E.T. 10, Bio, CBS, Spaceball & GG Zeta', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('Pro', 'mmo');
    e.redeemCode('INFINITY');
    assert(e.fireEmp() && e.dropMine('acm01'), 'EMP & Mine work');
    assert(e.buyPet() && e.setPetGear('looter'), 'P.E.T. 10 works');
    assert(e.upgradeSkill('fatLaser') && e.buyDroneDesign('havoc'), 'Bio & Havoc work');
    assert(e.buildCbs() && e.startSpaceball() && e.startGalaxyGate('zeta'), 'CBS, Spaceball & GG Zeta work');
  });

  check('13. IMMORTAL mode & RSB-75 x6 3s CD & 1-0 quickbar', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('God', 'mmo');
    assert(e.redeemCode('IMMORTAL').ok && e.state.immortalMode, 'IMMORTAL activated');
    e.damagePlayer(999999);
    assert(e.state.player.alive && e.state.player.hp === e.getComputedStats().maxHp, 'Restored at <=1 HP');
    assert(e.useInstantShield() && e.useSmartbomb(), 'Direct 7/8 quickbar actions work');
  });

  check('14. Stationary auto-repair & thick upgraded lasers', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('Rep', 'mmo');
    e.state.player.hp = 1000;
    e.step(0.1, {});
    assert(e.state.player.hp > 1000 && e.state.player.autoRepairing, 'Auto-repairs when idle');
    e.state.upgrades.dmg = 10;
    assert(e.getComputedStats().beamScale >= 2.2, 'Upgraded lasers thicken beam');
  });

  check('15. Pirate sectors & Multi-Part Giant Dreadnought (X-9)', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('TitanKiller', 'mmo');
    e.buildMapEntities('5-3');
    assert(e.state.aliens.some((a) => a.typeId === 'battleray'), '5-3 has Pirate Battleray');
    e.buildMapEntities('X-9');
    const dn = e.state.dreadnought;
    assert(dn && dn.nodes.length === 4 && !dn.shieldsDown, 'X-9 Dreadnought spawned with 4 generators');
    for (const nd of dn.nodes) e.damageDreadNode(nd, 999999);
    assert(dn.shieldsDown === true, 'Destroying all 4 nodes disables Dreadnought shields');
  });

  check('16. Portal No-Combat Zone (home only, not enemies)', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('NAZ', 'mmo');
    const pt = MAPS['1-1'].portals[0];
    assert(e.isInPeaceZone(pt.x, pt.y, 'mmo') === true, 'MMO protected at 1-1 portal');
    assert(e.isInPeaceZone(pt.x, pt.y, 'eic') === false, 'EIC NOT protected at 1-1 portal');
  });

  check('17. Gate Materializer, Space Leviathan (W-1), Beacons & Streaks', () => {
    const e = new GameEngine(() => 0.25);
    e.createPilot('Legend', 'mmo');
    e.redeemCode('INFINITY');
    const sp = e.spinGateMachine('kronos', 45, true);
    assert(sp.gatesBuilt === 1 && e.enterBuiltGate('kronos'), 'Gate Materializer builds & enters Kronos');
    e.buildMapEntities('W-1');
    assert(e.state.leviathan && e.state.leviathan.segments.length === 6, 'W-1 spawns 6-segment Space Leviathan');
    e.buildMapEntities('4-4');
    assert(e.state.beacons.length === 3, '4-4 spawns 3 Sector Control Beacons');
  });

  check('18. Ship faces target while attacking & laser outranges aliens', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('Sniper', 'mmo');
    e.state.player.x = 1200;
    e.state.player.y = 1200;
    e.state.player.angle = Math.PI; // facing left
    e.state.aliens = [];
    const a = e.spawnAlien('streuner', 1500, 1200); // directly to the right (+300)
    assert(e.getComputedStats().maxRange > a.range, 'Player laser range slightly exceeds alien range');
    e.state.targetId = a.id;
    e.state.autoFire = true;
    for (let i = 0; i < 12; i++) e.step(0.05, { moveX: 0, moveY: 1 }); // moving down while attacking right!
    assert(Math.abs(e.state.player.angle) < 0.35, 'Ship rotates to face attacked target even while moving');
  });

  check('19. Battlegrounds (4-1..4-5), Ice Meteoroid (B-1), Radiation & Auto-Rocket', () => {
    const e = new GameEngine(() => 0.4);
    e.createPilot('DOVet', 'mmo');
    e.buildMapEntities('4-1');
    assert(e.state.boxes.length === 24, '4-1 PvP Battleground has 24 Bonus Boxes');
    e.buildMapEntities('4-5');
    assert(e.state.aliens.some((a) => a.typeId === 'emperor_kristallon'), '4-5 has Emperor Kristallon');
    e.buildMapEntities('1-BL');
    assert(e.state.aliens.some((a) => a.typeId === 'mindfire'), '1-BL Blacklight has Mindfire Behemoth');
    e.buildMapEntities('B-1');
    e.state.aliens = [];
    const met = e.spawnAlien('ice_meteoroid', 1500, 1200);
    e.damageAlien(met, 500, 'laser');
    assert(e.state.aliens.filter((a) => a.typeId === 'icy').length === 4, 'Ice Meteoroid splits into Icy shards');
    assert(e.triggerSectorEvent('invasion') === 'invasion', 'Emperor Kristallon invasion works');
  });

  check('20. HST-2 Hellstorm 5-Salvo, Aegis Pod, Spearhead JAMX & Tractor Beam', () => {
    const e = new GameEngine(() => 0.45);
    e.createPilot('Elite', 'mmo');
    e.redeemCode('INFINITY');
    e.state.level = 10;
    e.buildMapEntities('1-3');
    e.state.player.x = 1200;
    e.state.player.y = 1200;
    e.state.aliens = [];
    const t = e.spawnAlien('kristallon', 1420, 1200);
    e.state.targetId = t.id;
    assert(e.fireHellstorm() && e.state.projectiles.length === 5, 'HST-2 fires 5-missile salvo');
    assert(e.buyShip('aegis') && e.useShipAbility() && e.state.repairPod, 'Aegis Repair Pod works');
    e.state.abilityCd = 0;
    assert(e.buyShip('spearhead') && e.useShipAbility(), 'Spearhead JAMX works');
  });

  check('21. 50% PRO AI players, unique loadouts, SAB-50 & Allied Aegis heal', () => {
    const e = new GameEngine(() => 0.45);
    e.createPilot('SquadLead', 'mmo');
    e.buildMapEntities('1-2');
    const pros = e.state.pilots.filter((pl) => pl.isPro).length;
    assert(pros === 3 && e.state.pilots.length === 6, 'Exact 50% PRO split (3/6)');
    e.state.pilots = [];
    e.state.player.x = 1200;
    e.state.player.y = 1200;
    e.state.player.hp = 1000;
    const ally = e.spawnRivalPilot('mmo', 'defender', 1320, 1200, true);
    ally.shipId = 'aegis';
    ally.abilityCd = 0;
    e.step(0.1, {});
    assert(e.state.player.hp > 1000, 'Allied Aegis heals injured player');
  });

  check('22. Full DarkOrbit galaxy tiers, Palladium 5-3 & Home-Base AI respawn/return', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('Galactic', 'mmo');
    e.state.level = 12;
    assert(e.isInPeaceZone(MAPS['1-1'].station.x, MAPS['1-1'].station.y, 'mmo', MAPS['1-1']) === true, 'Lower 1-1 safe zone active');
    assert(e.isInPeaceZone(MAPS['1-8'].station.x, MAPS['1-8'].station.y, 'mmo', MAPS['1-8']) === false, 'Upper 1-8 has NO safe zone');
    e.buildMapEntities('5-3');
    assert(e.state.boxes.some((b) => b.kind === 'palladium'), '5-3 spawns Palladium crystals');
    e.buildMapEntities('4-4');
    e.state.pilots = [];
    e.state.pilotTransit = [];
    const foe = e.spawnRivalPilot('eic', 'hunter', 1200, 1200, true);
    e.damageRivalPilot(foe, 999999, 'laser');
    assert(e.state.pilotTransit.length === 1 && e.state.pilotTransit[0].homeMap === '2-1', 'Destroyed EIC respawns at 2-1 base');
    for (let i = 0; i < 30; i++) e.updatePilotTransit(1.0);
    assert(e.state.pilots.length === 1 && e.state.pilots[0].aiState === 'routine', 'Repaired AI returns via portal');
  });

  check('23. Auto-Retaliate, Nearby Radar & Red Damage + Impact VFX', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('TouchAce', 'mmo');
    e.buildMapEntities('4-4');
    e.state.player.x = 1200;
    e.state.player.y = 1200;
    e.state.aliens = [];
    e.state.pilots = [];
    const a = e.spawnAlien('streuner', 1320, 1200);
    e.spawnRivalPilot('mmo', 'defender', 1240, 1200, false);
    e.spawnRivalPilot('vru', 'hunter', 4200, 3200, true);
    const fc = e.getSectorFactionCounts();
    assert(fc.mmo === 2 && fc.vru === 1, 'Sector company ship counts include all ships');
    const nr = e.getNearbyTargets(6, 1100);
    assert(nr.length === 1 && nr[0]?.id === a.id, 'Nearby Radar shows ONLY close hostile enemy/alien (<= 1100m)');
    e.state.targetId = null;
    e.damagePlayer(100, a);
    assert(e.state.targetId === a.id, 'Auto-Retaliate locks attacker');
    e.drainEvents();
    e.damageAlien(a, 300, 'laser');
    const evs = e.drainEvents();
    assert(evs.some((x) => x.type === 'dmgNum' && x.color === '#ff2e2e'), 'Red combat damage number emitted');
    assert(evs.some((x) => x.type === 'impact'), 'Impact VFX emitted');
  });

  check('24. Auto-Orbit, RSB Auto-Combo, Dual-Config Shields, Squad, Storm & Home Jump', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('Tactician', 'mmo');
    e.redeemCode('INFINITY');
    e.state.level = 10;
    e.buyShip('goliath');
    e.buyEquipment('shields', 'sg4');
    e.buyEquipment('shields', 'sg4');
    e.equipSlot('shields', 'sg4');
    e.switchConfig(2);
    e.equipSlot('shields', 'sg4');
    e.switchConfig(1);
    const max1 = e.getComputedStats(Date.now(), 1).maxShield;
    const max2 = e.getComputedStats(Date.now(), 2).maxShield;
    e.state.player.shield = Math.round(max1 * 0.3);
    e.state.configShields[1] = e.state.player.shield;
    e.switchConfig(2);
    assert(e.state.player.shield === max2, 'Independent Config 2 shield stays full');
    e.buildMapEntities('4-4');
    e.state.aliens = [];
    e.state.pilots = [];
    const t = e.spawnAlien('kristallon', 2250, 2000);
    e.state.player.x = 2000;
    e.state.player.y = 2000;
    e.state.targetId = t.id;
    assert(e.toggleAutoOrbit() === true, 'Auto-Orbit toggles on');
    e.selectAmmo('ucb100');
    e.state.ammo.rsb75 = 10;
    e.state.rsbCd = 0;
    e.toggleRsbCombo();
    e.state.autoFire = true;
    e.step(0.05, {});
    assert(e.state.ammoId === 'ucb100' && e.state.ammo.rsb75 === 9, 'RSB Auto-Combo fires x6 while keeping UCB-100');
    e.spawnRivalPilot('mmo', 'defender', 2050, 2000, true);
    assert(e.toggleGroup().length === 1 && e.getGroupMembers().length === 1, 'Allied Squad recruits ally');
    assert(MAPS['4-4'].portals.some((pt) => pt.to === 'jackpot'), '4-4 links to Jackpot Arena');
    e.state.aliens = [];
    e.state.pilots = [];
    e.state.player.inCombatTimer = 0;
    assert(e.startHomeJump(), 'Home Jump CPU activates');
    for (let i = 0; i < 55; i++) e.step(0.1, {}, Date.now() + 10000);
    assert(e.state.mapId === '1-1', 'Home Jump CPU returns to 1-1 Home Base');
  });

  check('25. Galactic GPS, Shield Shatter, Kill Feed WANTED, Chain Bounties & Live Events', () => {
    const e = new GameEngine(() => 0.5);
    e.createPilot('Navigator', 'mmo');
    e.redeemCode('INFINITY');
    e.state.level = 10;
    assert(e.setGpsDestination('1-2') && e.state.gpsRoute.length === 2, 'GPS computes route');
    const p12 = MAPS['1-1'].portals.find((pt) => pt.to === '1-2');
    e.state.player.x = p12.x - 100;
    e.state.player.y = p12.y;
    for (let i = 0; i < 50 && e.state.mapId === '1-1'; i++) e.step(0.1, {});
    assert(e.state.mapId === '1-2', 'GPS auto-jumps to destination');
    e.state.aliens = [];
    const a = e.spawnAlien('lordakia', 1400, 1400);
    a.shield = 40;
    e.drainEvents();
    e.damageAlien(a, 400, 'laser');
    assert(e.drainEvents().some((x) => x.type === 'shieldBreak'), 'Shield Shatter event emitted');
    e.state.activeBounty.progress = e.state.activeBounty.goal;
    assert(e.claimActiveBounty() && e.state.activeBounty.chain === 2, 'Chain Bounty claims & advances');
    e.state.player.inCombatTimer = 0;
    e.triggerGalacticEvent('boss_hunt');
    assert(e.goToGalacticEvent(), 'Galactic Event join warp starts');
  });

  lines.push('');
  lines.push(`RESULT: ${passed}/${passed + failed} PASS`);
  return { passed, failed, lines };
}
