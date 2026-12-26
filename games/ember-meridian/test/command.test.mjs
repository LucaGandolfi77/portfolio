import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from '../src/engine.js';
import { MAPS } from '../src/data.js';
import { rollBounty, safeCourse } from '../src/command.js';

function pilot(level = 10, rng = () => 0.5) {
  const e = new GameEngine(rng);
  e.createPilot('Tester', 'mmo');
  e.redeemCode('INFINITY');
  e.state.level = level;
  return e;
}
const clear = (e) => { e.state.aliens = []; e.state.pilots = []; e.state.hazards = []; e.state.targetId = null; };
const run = (e, secs, input = {}) => { for (let i = 0; i < secs * 20; i++) e.step(0.05, input); };
/** Out in the open, away from stations, with the random directors silent. */
function openSpace(e, map = '1-2') {
  e.buildMapEntities(map);
  clear(e);
  Object.assign(e.state.player, { x: 3600, y: 2600, vx: 0, vy: 0, inCombatTimer: 0 });
  e.state.director = { calm: 0, cd: 9999, skirmishCd: 9999 };
  e.state.liveEventCd = 9999;
}

test('each configuration keeps its own shield and the reserve recharges', () => {
  const e = pilot();
  e.buyShip('goliath');
  openSpace(e);
  e.buyEquipment('shields', 'sg4');
  e.buyEquipment('shields', 'sg4');
  e.equipSlot('shields', 'sg4');
  e.switchConfig(2);
  e.equipSlot('shields', 'sg4');
  e.switchConfig(1);
  const p = e.state.player;
  p.shield = 10;
  assert.equal(e.getReserveShieldRatio(), 1);
  e.switchConfig(2);
  assert.equal(p.shield, e.getComputedStats().maxShield, 'second shield is still full');
  p.inCombatTimer = 5;
  e.step(0.05);
  assert.equal(e.state.configShields[1], 10, 'no recharge in combat');
  p.inCombatTimer = 0;
  run(e, 1);
  e.switchConfig(1);
  assert.ok(p.shield > 10 && p.shield < e.getComputedStats().maxShield);
});

test('auto-orbit circles inside laser range, stops on manual input and stays off the edge', () => {
  const e = pilot();
  openSpace(e);
  const p = e.state.player;
  const a = e.spawnAlien('streuner', p.x + 600, p.y);
  a.hp = a.maxHp = 1e9;
  e.state.targetId = a.id;
  e.toggleAutoOrbit();
  run(e, 6);
  let last = Math.atan2(p.y - a.y, p.x - a.x);
  let swept = 0;
  for (let i = 0; i < 100; i++) {
    e.step(0.05);
    const now = Math.atan2(p.y - a.y, p.x - a.x);
    swept += Math.abs(Math.atan2(Math.sin(now - last), Math.cos(now - last)));
    last = now;
    assert.ok(Math.hypot(p.x - a.x, p.y - a.y) < e.getComputedStats().maxRange + 40);
  }
  assert.ok(swept > 1.5, `swept ${swept}`);
  e.step(0.05, { moveX: 1 });
  assert.equal(e.state.autoOrbit, false);

  Object.assign(a, { x: 60, y: 2600 });
  Object.assign(p, { x: 260, y: 2600 });
  e.state.autoOrbit = true;
  for (let i = 0; i < 200; i++) {
    Object.assign(a, { x: 60, y: 2600 });
    e.step(0.05);
    assert.ok(!e.state.inRadiation, 'never circles into radiation');
  }
});

test('Flare combo weaves bursts without changing the chosen ammo', () => {
  const e = pilot();
  Object.assign(e.state, { ammoId: 'mcb25', rsbCd: 0 });
  e.state.ammo.rsb75 = 5;
  e.toggleRsbCombo();
  const st = e.getComputedStats();
  assert.equal(e._consumeAmmoAndCalcDmg(st).ammo.id, 'rsb75');
  assert.equal(e._consumeAmmoAndCalcDmg(st).ammo.id, 'mcb25');
  assert.equal(e.state.ammoId, 'mcb25');
  e.state.ammo.rsb75 = 0;
  e.state.rsbCd = 0;
  assert.equal(e._consumeAmmoAndCalcDmg(st).ammo.id, 'mcb25');
});

test('return fire locks the attacker only when nothing else is locked', () => {
  const e = pilot();
  openSpace(e);
  const p = e.state.player;
  const a = e.spawnAlien('streuner', p.x + 200, p.y);
  const b = e.spawnAlien('streuner', p.x - 200, p.y);
  e.damagePlayer(5, a.id);
  assert.equal(e.state.targetId, a.id);
  assert.equal(e.state.autoFire, true);
  e.damagePlayer(5, b.id);
  assert.equal(e.state.targetId, a.id);
  e.state.targetId = null;
  e.damagePlayer(5, 'gone');
  assert.equal(e.state.targetId, null);
  e.toggleAutoRetaliate();
  e.damagePlayer(5, a.id);
  assert.equal(e.state.targetId, null);
});

test('a squad picks two allies, healer first, and they return to their leader', () => {
  const e = pilot();
  openSpace(e);
  const p = e.state.player;
  const far = e.spawnRivalPilot('mmo', 'hunter', p.x + 1500, p.y, false);
  e.spawnRivalPilot('mmo', 'hunter', p.x + 100, p.y, false);
  const healer = e.spawnRivalPilot('mmo', 'hunter', p.x, p.y + 100, false);
  healer.shipId = 'aegis';
  e.spawnRivalPilot('eic', 'hunter', p.x, p.y - 2000, true);
  assert.equal(e.toggleGroup()[0], healer.id);
  assert.equal(e.getGroupMembers().length, 2);
  assert.ok(e.getGroupMembers().every((x) => x.faction === 'mmo'));
  e.state.groupIds = [far.id];
  e.state.pilots = [far];
  run(e, 5);
  assert.ok(Math.hypot(far.x - p.x, far.y - p.y) < 800);
  assert.deepEqual(e.toggleGroup(), []);
});

test('radar lists close hostiles by distance; company counts cover the sector', () => {
  const e = pilot();
  openSpace(e);
  const p = e.state.player;
  const enemy = e.spawnRivalPilot('eic', 'hunter', p.x + 100, p.y, true);
  const alien = e.spawnAlien('streuner', p.x + 300, p.y);
  e.spawnRivalPilot('mmo', 'defender', p.x + 50, p.y, false);
  e.spawnRivalPilot('vru', 'hunter', p.x + 2500, p.y, true);
  assert.deepEqual(e.getNearbyTargets().map((x) => x.id), [enemy.id, alien.id]);
  assert.deepEqual(e.getSectorFactionCounts(), { mmo: 2, eic: 1, vru: 1 });
});

test('home jump takes five seconds and is refused or broken by combat', () => {
  const e = pilot();
  openSpace(e);
  e.state.player.inCombatTimer = 3;
  assert.equal(e.startHomeJump(), false);
  e.state.player.inCombatTimer = 0;
  assert.equal(e.startHomeJump(), true);
  run(e, 1);
  e.damagePlayer(5);
  e.step(0.05);
  assert.equal(e.state.jumpTimer, 0);
  e.state.player.inCombatTimer = 0;
  e.startHomeJump();
  run(e, 5.2);
  assert.equal(e.state.mapId, '1-1');
});

test('the navigator crosses several sectors by itself', () => {
  const e = pilot();
  e.state.immortalMode = true;
  assert.equal(e.setGpsDestination('1-3'), true);
  assert.ok(e.state.gpsRoute.length >= 2);
  for (let i = 0; i < 6000 && e.state.gpsDest; i++) e.step(0.05);
  assert.equal(e.state.mapId, '1-3');
});

test('the navigator avoids locked sectors and yields to manual flight', () => {
  const e = pilot(1);
  assert.equal(e.setGpsDestination('4-4'), false);
  e.state.level = 10;
  assert.equal(e.setGpsDestination('4-4'), true);
  e.step(0.05, { moveX: 1 });
  assert.equal(e.state.gpsDest, null);
  e.setGpsDestination('4-4');
  e.state.waypoint = { x: 3000, y: 2000 };
  e.step(0.05);
  assert.equal(e.state.gpsDest, null, 'a click on the map takes over');
  assert.equal(e.setGpsDestination('jackpot'), false);
});

test('courses across C-4 never touch the black hole', () => {
  const m = MAPS['4-4'];
  const bh = m.blackHole;
  for (const from of m.portals) {
    for (const to of m.portals) {
      if (from === to) continue;
      let { x, y } = from;
      let n = 0;
      while (Math.hypot(to.x - x, to.y - y) > 60 && n++ < 3000) {
        const h = safeCourse(m, x, y, to.x, to.y);
        x += Math.cos(h) * 20;
        y += Math.sin(h) * 20;
        assert.ok(Math.hypot(x - bh.x, y - bh.y) > bh.horizon + 200);
      }
      assert.ok(n < 3000, `${from.id} → ${to.id} arrives`);
    }
  }
});

test('bounties progress, pay once, roll on and survive a save', () => {
  const e = pilot(3);
  const b = e.state.activeBounty;
  assert.equal(b.kind, 'alien');
  assert.equal(e.claimActiveBounty(), false);
  for (let i = 0; i < b.goal; i++) e.recordBountyProgress('alien');
  const before = e.state.uridium;
  assert.equal(e.claimActiveBounty(), true);
  assert.ok(e.state.uridium >= before + b.reward.uridium);
  assert.equal(e.state.bountyChain, 1);
  assert.equal(e.claimActiveBounty(), false);
  e.recordBountyProgress(e.state.activeBounty.kind);
  const copy = new GameEngine(() => 0.5);
  assert.ok(copy.loadSerialized(e.serialize()) !== false);
  assert.equal(copy.state.bountyChain, 1);
  assert.equal(copy.state.activeBounty.progress, 1);
  for (let c = 0; c < 8; c++) assert.ok(MAPS[rollBounty(1, c, 'vru').hint].reqLevel <= 1);
});

test('streaking pilots become wanted, pay a bounty and lose the mark on return', () => {
  const e = pilot();
  openSpace(e);
  const p = e.state.player;
  const ace = e.spawnRivalPilot('eic', 'hunter', p.x + 200, p.y, true);
  for (let i = 0; i < 3; i++) {
    const v = e.spawnRivalPilot('vru', 'hunter', p.x + 300, p.y, false);
    v.invulnTimer = 0;
    e._damageAiVsAi(v, 1e9, ace);
  }
  assert.equal(ace.wantedLevel, 2);
  assert.equal(e.state.killFeed.length, 3);
  const cr = e.state.credits;
  e.damageRivalPilot(ace, 1e9);
  assert.ok(e.state.credits >= cr + 30000);
  assert.equal(e.state.killFeed[0].killer, 'Tester');
  const back = e.state.pilotTransit.find((x) => x.pilot.baseName === ace.baseName).pilot;
  assert.equal(back.wantedLevel, 0);
  assert.ok(!back.callsign.includes('☠'));
});

test('live events respect the level, pay more only in their sector and end', () => {
  const low = pilot(1);
  assert.equal(low.triggerLiveEvent(), null);
  const e = pilot();
  openSpace(e);
  e.triggerLiveEvent('empress');
  assert.equal(e._getSectorRewardMult(), 1);
  assert.equal(e.joinLiveEvent(), true);
  run(e, 3.2);
  assert.equal(e.state.mapId, '4-4');
  assert.equal(e._getSectorRewardMult(), 2);
  const boss = e.state.aliens.find((a) => a.typeId === 'emperor_kristallon');
  assert.ok(boss);
  e.state.aliens = e.state.aliens.filter((a) => a.typeId !== 'emperor_kristallon');
  e.step(0.05);
  assert.equal(e.state.liveEvent, null, 'the hunt closes with its prey');
  e.triggerLiveEvent('comet');
  assert.ok(e.state.spaceball);
  e.state.liveEvent.timeLeft = 0.01;
  e.step(0.05);
  assert.equal(e.state.spaceball, null);
  assert.equal(e.state.event, null);
});

test('the C-4 gate opens the arena and the storm closes in', () => {
  const e = pilot();
  openSpace(e, '4-4');
  const gate = MAPS['4-4'].portals.find((x) => x.to === 'jackpot');
  Object.assign(e.state.player, { x: gate.x, y: gate.y });
  assert.equal(e.tryJumpPortal(), true);
  for (let i = 0; i < 80 && e.state.mapId === '4-4'; i++) e.step(0.05);
  assert.equal(e.state.event.type, 'jackpot');
  assert.equal(e.state.pilots.length, 89);
  const z = e.state.event.zone;
  const r0 = z.r;
  e.state.pilots = [e.state.pilots.find((x) => x.faction !== 'mmo')];
  z.r = 700;
  z.tick = 0.99;
  Object.assign(e.state.player, { x: 60 + 400, y: 400, invulnTimer: 0, shield: 0 });
  const hp = e.state.player.hp;
  e._updateStorm(0.05);
  assert.ok(e.state.player.hp < hp);
  assert.ok(z.r < r0);
  for (let i = 0; i < 400; i++) { z.tick = 0; e._updateStorm(0.1); }
  assert.equal(z.r, z.min);
});

test('shields announce when they break, and a dead pilot loses every automatic course', () => {
  const e = pilot();
  openSpace(e);
  const a = e.spawnAlien('streuner', 3800, 2600);
  a.shield = 5;
  e.drainEvents();
  e.damageAlien(a, 100);
  assert.ok(e.drainEvents().some((x) => x.type === 'shieldBreak'));
  e.state.immortalMode = false;
  e.setGpsDestination('1-3');
  e.state.player.invulnTimer = 0;
  e.damagePlayer(1e9);
  assert.equal(e.state.player.alive, false);
  assert.equal(e.state.gpsDest, null);
  e.respawnPlayer();
  assert.ok([1, null].includes(e.getReserveShieldRatio()));
});

test('home and event jumps work from a moving ship and replace the navigator', () => {
  for (const start of ['waypoint', 'gps', 'orbit']) {
    for (const jump of ['home', 'event']) {
      const e = pilot();
      openSpace(e);
      const s = e.state;
      if (start === 'waypoint') s.waypoint = { x: 7000, y: 4000 };
      if (start === 'gps') e.setGpsDestination('4-1');
      if (start === 'orbit') { s.targetId = e.spawnAlien('streuner', 4000, 2600).id; s.autoOrbit = true; }
      for (let i = 0; i < 5; i++) e.step(0.05);
      if (start === 'orbit') clear(e);
      s.player.inCombatTimer = 0;
      if (jump === 'home') assert.equal(e.startHomeJump(), true);
      else { e.triggerLiveEvent('empress'); assert.equal(e.joinLiveEvent(), true); }
      run(e, jump === 'home' ? 5.3 : 3.3);
      assert.equal(s.mapId, jump === 'home' ? '1-1' : '4-4', `${start} → ${jump}`);
      assert.equal(s.gpsDest, null);
    }
  }
});

test('return fire lets go of an attacker left behind, manual locks stay', () => {
  const e = pilot();
  openSpace(e);
  const p = e.state.player;
  const a = e.spawnAlien('streuner', p.x + 200, p.y);
  e.damagePlayer(1, a.id);
  assert.equal(e.state.targetId, a.id);
  a.x = p.x + 1500;
  e.step(0.05);
  assert.equal(e.state.targetId, null);
  assert.equal(e.state.autoFire, false);
  e.state.targetId = a.id;
  e.state.autoFire = true;
  e.step(0.05);
  assert.equal(e.state.targetId, a.id);
});

test('the giant bosses count for a boss bounty; the arena finale ends the squad', () => {
  for (const kind of ['leviathan', 'dreadnought']) {
    const e = pilot();
    openSpace(e);
    const s = e.state;
    if (kind === 'leviathan') e.spawnLeviathan({ x: 4000, y: 2600 }); else e.spawnDreadnought({ name: 'Test', x: 4000, y: 2600, hp: 1e6, nodeHp: 1000, nodeShield: 0 });
    s.activeBounty = { ...s.activeBounty, kind: 'boss', goal: 1, progress: 0 };
    const st = { ...e.getComputedStats(), baseLaserDmg: 1e9 };
    const b = s[kind];
    if (kind === 'leviathan') {
      for (let i = 0; i < 40 && b.alive; i++) {
        const seg = b.segments.find((g) => g.alive);
        e.fireLaserAtLeviathan(seg || b, st, !seg);
      }
    } else {
      for (const n of b.nodes) while (n.alive) e.fireLaserAtDreadNode(n, st);
      for (let i = 0; i < 40 && b.alive; i++) e.fireLaserAtDreadCore(b, st);
    }
    assert.equal(b.alive, false, kind);
    assert.equal(s.activeBounty.progress, 1, kind);
  }
  const e = pilot();
  e.startJackpot();
  e.toggleGroup();
  assert.equal(e.state.groupIds.length, 2);
  e.state.pilots = e.state.pilots.filter((x) => x.faction === 'mmo');
  e.step(0.05);
  assert.equal(e.state.event.ffa, true);
  assert.equal(e.state.groupIds.length, 0);
});
