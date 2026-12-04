import test from 'node:test';
import assert from 'node:assert/strict';
import { computeAutoMove, AUTO } from '../js/auto.js';

function player(over = {}) {
  return { x: 200, y: 300, hp: 100, maxHp: 100, r: 13, ...over };
}

function enemy(x, y, over = {}) {
  return { x, y, r: 16, dead: false, ...over };
}

function bullet(x, y, vx, vy, over = {}) {
  return { x, y, vx, vy, ...over };
}

const deadZoneEnemy = (P, distance) => enemy(P.x + distance + 16, P.y);

test('stands still when the nearest enemy is inside the firing dead zone', () => {
  const P = player();
  const result = computeAutoMove({
    player: P,
    enemies: [deadZoneEnemy(P, 220)],
    width: 390,
    height: 844,
  });
  assert.equal(result.move, null);
  assert.equal(result.fleeing, false);
});

test('backs away only when an enemy is really close', () => {
  const P = player();
  const result = computeAutoMove({
    player: P,
    enemies: [deadZoneEnemy(P, 70)],
    width: 390,
    height: 844,
  });
  assert.ok(result.move);
  assert.ok(result.move.x < 0, 'enemy is to the right, so the AI should move left');
  assert.equal(result.fleeing, true);
});

test('does not chase enemies outside weapon range', () => {
  const P = player();
  const result = computeAutoMove({
    player: P,
    enemies: [deadZoneEnemy(P, 350)],
    width: 390,
    height: 844,
  });
  assert.equal(result.move, null, 'enemies come to the player; the AI should wait and shoot');
});

test('uses hysteresis between panic and release distance', () => {
  const P = player();
  const foe = deadZoneEnemy(P, 150);
  const idle = computeAutoMove({ player: P, enemies: [foe], width: 390, height: 844 });
  assert.equal(idle.move, null);

  const alreadyFleeing = computeAutoMove({
    player: P,
    enemies: [foe],
    width: 390,
    height: 844,
    fleeing: true,
  });
  assert.ok(alreadyFleeing.move);
  assert.ok(alreadyFleeing.move.x < 0);
});

test('dodges incoming bullets but ignores bullets already moving away', () => {
  const P = player();
  const incoming = computeAutoMove({
    player: P,
    bullets: [bullet(P.x + 60, P.y, -100, 0)],
    width: 390,
    height: 844,
  });
  assert.ok(incoming.move);
  assert.ok(incoming.move.x < 0);

  const outgoing = computeAutoMove({
    player: P,
    bullets: [bullet(P.x + 60, P.y, 100, 0)],
    width: 390,
    height: 844,
  });
  assert.equal(outgoing.move, null);
});

test('never moves outward near the left edge', () => {
  const P = player({ x: 40, y: 300 });
  const result = computeAutoMove({
    player: P,
    bullets: [bullet(P.x + 40, P.y, -100, 0)],
    width: 390,
    height: 844,
  });
  assert.ok(!result.move || result.move.x >= 0);
});

test('never moves outward near the right edge', () => {
  const P = player({ x: 350, y: 300 });
  const result = computeAutoMove({
    player: P,
    bullets: [bullet(P.x - 40, P.y, 100, 0)],
    width: 390,
    height: 844,
  });
  assert.ok(!result.move || result.move.x <= 0);
});

test('gently pushes inward when pinned to a hard edge', () => {
  const P = player({ x: 20, y: 300 });
  const result = computeAutoMove({
    player: P,
    bullets: [bullet(P.x + 40, P.y, -100, 0)],
    width: 390,
    height: 844,
  });
  assert.ok(result.move);
  assert.ok(result.move.x > 0, 'the AI should move away from the left wall');
});

test('seeks drops only when there are no enemies', () => {
  const P = player();
  const coin = { x: P.x + 100, y: P.y, type: 'coin' };
  const result = computeAutoMove({ player: P, drops: [coin], width: 390, height: 844 });
  assert.ok(result.move);
  assert.ok(result.move.x > 0);

  const blocked = computeAutoMove({
    player: P,
    enemies: [deadZoneEnemy(P, 220)],
    drops: [{ x: P.x + 20, y: P.y, type: 'coin' }],
    width: 390,
    height: 844,
  });
  assert.equal(blocked.move, null, 'the AI should not chase coins while enemies are alive');
});

test('seeks a nearby heart when badly hurt', () => {
  const P = player({ hp: 40 });
  const result = computeAutoMove({
    player: P,
    enemies: [deadZoneEnemy(P, 350)],
    drops: [{ x: P.x - 60, y: P.y, type: 'heart' }],
    width: 390,
    height: 844,
  });
  assert.ok(result.move);
  assert.ok(result.move.x < 0);
});

test('edge constraint also applies to heart seeking', () => {
  const P = player({ x: 40, hp: 30 });
  const result = computeAutoMove({
    player: P,
    enemies: [deadZoneEnemy(P, 350)],
    drops: [{ x: 0, y: P.y, type: 'heart' }],
    width: 390,
    height: 844,
  });
  assert.ok(!result.move || result.move.x >= 0);
});

test('exposes tunable thresholds', () => {
  assert.equal(typeof AUTO.panic, 'number');
  assert.ok(AUTO.release > AUTO.panic);
  assert.ok(AUTO.edge > AUTO.hardEdge);
});
