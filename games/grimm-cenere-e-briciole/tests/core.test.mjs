import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const C = require('../js/core.js');

test('mulberry32 is deterministic', () => {
  const a = C.mulberry32(42);
  const b = C.mulberry32(42);
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
});

test('the corridor is wide at the lantern and narrows north', () => {
  assert.equal(C.corridorHalfWidth(920), 300);
  assert.ok(C.corridorHalfWidth(0) < 300);
});

test('clampToCorridor keeps entities inside the path', () => {
  const e = { x: 9999, y: 0, radius: 10 };
  C.clampToCorridor(e);
  assert.equal(e.x, C.corridorHalfWidth(0) - 10);
  const f = { x: -9999, y: 1200, radius: 10 };
  C.clampToCorridor(f);
  assert.equal(f.y, C.CORRIDOR_Y_MAX - 10);
  assert.equal(f.x, -C.corridorHalfWidth(f.y) + 10);
});

test('clampToCircle keeps entities in the arena', () => {
  const e = { x: 0, y: 0, radius: 10 };
  C.clampToCircle(e, 0, -640, 370);
  assert.ok(Math.hypot(e.x, e.y + 640) <= 370.001);
});

test('the fog gate blocks the player until the boss is defeated', () => {
  const p = { x: 0, y: -240, radius: 15 };
  C.resolveSpace(p, { gateY: -250, blockGate: true, player: p, bossDefeated: false });
  assert.ok(p.y >= -250 + 15);

  const q = { x: 0, y: -240, radius: 15 };
  C.resolveSpace(q, { gateY: -250, blockGate: true, player: q, bossDefeated: true });
  assert.equal(q.y, -240);
});

test('after the boss the south gap lets the player leave the arena', () => {
  const arena = { x: 0, y: -640, radius: 370 };
  const inside = { x: 0, y: -260, radius: 15 };
  C.resolveSpace(inside, { arena, gateY: -250, bossDefeated: true, bossFightActive: false });
  assert.equal(inside.y, -260);

  const locked = { x: 0, y: -260, radius: 15 };
  C.resolveSpace(locked, { arena, gateY: -250, bossDefeated: false });
  assert.ok(locked.y < -270);
});

test('trees push entities out', () => {
  const e = { x: 0, y: 0, radius: 10 };
  C.resolveTrees(e, [{ x: 5, y: 0, r: 30 }]);
  assert.ok(Math.hypot(e.x - 5, e.y) >= 10 + 30 * 0.65 - 0.01);
});

test('progression maths', () => {
  assert.equal(C.maxHp(1), 100);
  assert.equal(C.maxStamina(1), 100);
  assert.equal(C.attackDamage(1, false), 24);
  assert.equal(C.attackDamage(1, true), Math.round(24 * 1.85));
  assert.equal(C.levelCost(1), 50);
  assert.ok(C.levelCost(2) > C.levelCost(1));
});

test('saves are clamped and migrated', () => {
  const d = C.normalizeSave(null);
  assert.equal(d.level, 1);
  assert.equal(d.crumbs, 0);
  assert.equal(d.bossDefeated, false);

  const s = C.normalizeSave({ vit: -3, end: 'x', str: 999, crumbs: -10, bossDefeated: 1, dropped: { x: 4, y: 5, amount: -2 } });
  assert.equal(s.vit, 1);
  assert.equal(s.end, 1);
  assert.equal(s.str, 50);
  assert.equal(s.crumbs, 0);
  assert.equal(s.bossDefeated, false);
  assert.deepEqual(s.dropped, { x: 4, y: 5, amount: 0 });
  assert.equal(s.level, 1 + 1 + 50 - 2);
  assert.equal(C.normalizeSave({ dropped: { x: 'a', y: 1 } }).dropped, null);
});
