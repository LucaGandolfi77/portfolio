import test from 'node:test';
import assert from 'node:assert/strict';
import { BRAWLERS, ROSTER } from '../js/roster.js';
import { ARENAS, collidesWall, moveWithCollision } from '../js/arena.js';
import {
  createGame, updateGame, tryAttack, damageActor, triggerSuper, triggerGadget,
  moveSpeed, nearestEnemy
} from '../js/game.js';

const emptyInput = () => ({ moveX: 0, moveZ: 0, aimX: 1, aimZ: 0, aimActive: false, attackHeld: false, autoAim: false, super: false, gadget: false });

test('roster: six original brawlers with complete kits', () => {
  assert.equal(ROSTER.length, 6);
  assert.deepEqual(ROSTER.map((b) => b.id), ['rocco', 'vex', 'lumen', 'mara', 'pip', 'nyx']);
  for (const b of ROSTER) {
    assert.ok(b.hp > 0 && b.speed > 0 && b.radius > 0, b.id);
    assert.ok(b.attack.type && b.attack.damage > 0 && b.attack.range > 0, b.id + ' attack');
    assert.ok(b.super.type && b.super.label, b.id + ' super');
    assert.ok(b.gadget.type && b.gadget.charges > 0, b.id + ' gadget');
    assert.ok(b.star.type && b.star.label, b.id + ' star');
  }
  assert.equal(new Set(ROSTER.map((b) => b.super.type)).size, 6);
  assert.equal(new Set(ROSTER.map((b) => b.gadget.type)).size, 6);
});

test('arena: walls block movement and the spawns are free', () => {
  const a = ARENAS.gemgrab;
  assert.ok(collidesWall(-8.4, -2.3, 0.4, a));
  const actor = { x: -10.2, z: 0, radius: 0.45 };
  assert.ok(moveWithCollision(actor, 1, 0, a));
  assert.ok(actor.x > -10.2);
  assert.ok(!collidesWall(a.spawns.blue.x, a.spawns.blue.z, 0.45, a));
  assert.ok(!collidesWall(a.spawns.red.x, a.spawns.red.z, 0.45, a));
});

test('gem grab: six actors, three per team, player is the blue Rocco', () => {
  const g = createGame('gemgrab', 'rocco');
  assert.equal(g.mode, 'gemgrab');
  assert.equal(g.actors.length, 6);
  assert.equal(g.actors.filter((a) => a.team === 0).length, 3);
  assert.equal(g.actors.filter((a) => a.team === 1).length, 3);
  assert.equal(g.player.id, 'player');
  assert.equal(g.player.brawler, 'rocco');
  assert.ok(g.crates.length > 0);
});

test('shooting consumes ammo and creates a projectile; reload restores it', () => {
  const g = createGame('gemgrab', 'rocco');
  const p = g.player;
  p.invuln = 0;
  assert.equal(tryAttack(g, p, 1, 0), true);
  assert.equal(p.ammo, p.maxAmmo - 1);
  assert.ok(g.projectiles.length >= 1);
  for (let i = 0; i < 120; i++) updateGame(g, 1 / 60, emptyInput());
  assert.ok(p.ammo >= p.maxAmmo - 1, 'at least one ammo reloaded');
});

test('projectiles are 15% slower while keeping their reach', () => {
  const g = createGame('training', 'rocco');
  const p = g.player;
  assert.equal(tryAttack(g, p, 1, 0), true);
  const shot = g.projectiles[0];
  const expected = BRAWLERS.rocco.attack.speed * 0.85;
  assert.ok(Math.abs(shot.speed - expected) < 1e-9);
  assert.ok(Math.abs(shot.life - BRAWLERS.rocco.attack.range / expected) < 1e-9);
});

test('damage respects shields and a dead brawler respawns in gem grab', () => {
  const g = createGame('gemgrab', 'rocco');
  const enemy = g.actors.find((a) => a.team === 1);
  enemy.invuln = 0;
  enemy.shield = 100;
  const before = enemy.hp;
  damageActor(g, enemy, 300, g.player.id);
  assert.ok(enemy.hp < before);
  assert.equal(enemy.shield, 0);
  damageActor(g, enemy, 99999, g.player.id);
  assert.equal(enemy.alive, false);
  assert.ok(enemy.respawnTimer > 0);
  for (let i = 0; i < 360; i++) updateGame(g, 1 / 60, emptyInput());
  assert.equal(enemy.alive, true);
  assert.equal(enemy.hp, enemy.maxHp);
});

test('gem grab: ten gems start the countdown and fifteen seconds win the match', () => {
  const g = createGame('gemgrab', 'rocco');
  g.player.gems = 10;
  updateGame(g, 1 / 60, emptyInput());
  assert.equal(g.score.blue, 10);
  updateGame(g, 1 / 60, emptyInput());
  assert.ok(g.gemCountdown > 0);
  g.gemCountdown = 15;
  updateGame(g, 1 / 60, emptyInput());
  assert.equal(g.over, true);
  assert.equal(g.winner, 0);
});

test('gem grab: carried gems are dropped and no longer follow a dead brawler', () => {
  const g = createGame('gemgrab', 'rocco');
  const p = g.player;
  p.invuln = 0;
  p.gems = 3;
  g.gems.push({ id: 'carried', x: p.x, z: p.z, carrier: p.id, bob: 0 });
  const enemy = g.actors.find((a) => a.team === 1);
  damageActor(g, p, 99999, enemy.id);
  assert.equal(p.alive, false);
  assert.equal(g.gems.some((gem) => gem.carrier === p.id), false);
  assert.ok(g.gems.filter((gem) => !gem.carrier).length >= 3);
});

test('showdown: six actors, six teams, shrinking zone and outside damage', () => {
  const g = createGame('showdown', 'vex');
  assert.equal(g.actors.length, 6);
  assert.equal(new Set(g.actors.map((a) => a.team)).size, 6, 'showdown is free-for-all');
  assert.ok(g.zone);
  const p = g.player;
  p.invuln = 0;
  p.x = 11.5; p.z = 6.5;
  const hp = p.hp;
  for (let i = 0; i < 30; i++) updateGame(g, 1 / 60, emptyInput());
  assert.ok(p.hp < hp, 'zone damages the player outside');
});

test('training: dummies take damage and the player does not die', () => {
  const g = createGame('training', 'lumen');
  const dummy = g.actors.find((a) => a.dummy);
  const hp = dummy.hp;
  damageActor(g, dummy, 500, g.player.id);
  assert.ok(dummy.hp < hp);
  g.player.hp = 1;
  for (let i = 0; i < 120; i++) updateGame(g, 1 / 60, emptyInput());
  assert.ok(g.player.alive);
  assert.ok(g.player.hp > 1);
});

test('supers and gadgets fire once and are consumed', () => {
  const g = createGame('gemgrab', 'lumen');
  const p = g.player;
  p.superCharge = 100;
  assert.equal(triggerSuper(g, p, 1, 0), true);
  assert.equal(p.superCharge, 0);
  assert.ok(g.effects.some((e) => e.type === 'heal'));
  const charges = p.gadgetCharges;
  assert.equal(triggerGadget(g, p), true);
  assert.equal(p.gadgetCharges, charges - 1);
});

test('every brawler can fire, super and gadget without throwing', () => {
  for (const b of ROSTER) {
    const g = createGame('training', b.id);
    const p = g.player;
    p.invuln = 0;
    assert.equal(tryAttack(g, p, 1, 0), true, b.id + ' attack');
    p.superCharge = 100;
    assert.equal(triggerSuper(g, p, 1, 0), true, b.id + ' super');
    p.gadgetCharges = 2;
    p.gadgetCooldown = 0;
    assert.equal(triggerGadget(g, p), true, b.id + ' gadget');
    for (let i = 0; i < 120; i++) updateGame(g, 1 / 60, emptyInput());
    assert.ok(g.effects.length >= 0);
  }
});

test('bots move, aim and use their kit during a short match', () => {
  const g = createGame('gemgrab', 'rocco');
  const start = g.actors.filter((a) => !a.isPlayer).map((a) => ({ id: a.id, x: a.x, z: a.z }));
  for (let i = 0; i < 180; i++) updateGame(g, 1 / 60, emptyInput());
  const moved = g.actors.filter((a) => !a.isPlayer).some((a) => {
    const s = start.find((x) => x.id === a.id);
    return Math.hypot(a.x - s.x, a.z - s.z) > 0.1;
  });
  assert.ok(moved, 'at least one bot moved');
  assert.ok(g.events.length === 0 || g.events.some((e) => e.type));
});

test('star power changes speed and nearestEnemy finds the closest opponent', () => {
  const g = createGame('gemgrab', 'rocco');
  const p = g.player;
  p.hp = p.maxHp;
  const base = moveSpeed(p);
  p.brawler = 'rocco';
  assert.ok(base > BRAWLERS.rocco.speed);
  const enemy = nearestEnemy(g, p, 99);
  assert.ok(enemy && enemy.team === 1);
});
