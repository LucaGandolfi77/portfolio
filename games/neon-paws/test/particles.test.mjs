import test from 'node:test';
import assert from 'node:assert/strict';
import { createParticles, emit, stepParticles, sparkleBurst, dustPuff, hearts, notes, confetti, ambient, MOODS, SHAPE, rng } from '../js/particles.js';

test('the random generator is seeded and deterministic', () => { const a = rng(5), b = rng(5); for (let i = 0; i < 20; i++) assert.equal(a(), b()); const c = rng(6); assert.notEqual(rng(5)(), c()); });
test('particles live, fall, shrink and die; the list never grows past its limit', () => {
  const ps = createParticles(50); emit(ps, { life: 0.5, vy: 1, grav: 2, size: 0.2, size1: 0, a0: 1, a1: 0 });
  stepParticles(ps, 0.25); const p = ps.list[0]; assert.ok(p.y > 0 && p.size < 0.2 && p.a > 0 && p.a <= 1);
  stepParticles(ps, 0.3); assert.equal(ps.list.length, 0, 'dead after its life');
  for (let i = 0; i < 200; i++) emit(ps, { life: 5 }); assert.equal(ps.list.length, 50);
});
test('a particle without size1 keeps its size', () => { const ps = createParticles(); emit(ps, { life: 1, size: 0.3 }); stepParticles(ps, 0.5); assert.equal(ps.list[0].size, 0.3); });
test('every burst makes finite, bounded particles with a known shape', () => {
  const ps = createParticles(800, 3);
  sparkleBurst(ps, 1, 2, 3); dustPuff(ps, 0, 0, 0); hearts(ps, 0, 1, 0); notes(ps, 0, 1, 0); confetti(ps, 0, 1, 0);
  assert.ok(ps.list.length > 40);
  for (const p of ps.list) { for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'life', 'size']) assert.ok(Number.isFinite(p[k]), k); assert.ok(Object.values(SHAPE).includes(p.shape)); assert.ok(p.life > 0 && p.life < 4); assert.ok(p.color.every((c) => c >= 0 && c <= 1)); }
  for (let i = 0; i < 400; i++) stepParticles(ps, 1 / 60); assert.equal(ps.list.length, 0, 'everything fades out within 6 seconds');
});
test('ambient motes follow the mood, near the cat, at a gentle rate', () => {
  for (const mood of Object.keys(MOODS)) {
    const ps = createParticles(800, 9); for (let i = 0; i < 600; i++) { ambient(ps, mood, 4, 0, -2, 1 / 60); stepParticles(ps, 1 / 60); }
    assert.ok(ps.list.length > 5 && ps.list.length < 120, `${mood}: ${ps.list.length}`);
    for (const p of ps.list) assert.ok(Math.hypot(p.x - 4, p.z + 2) < 14, mood + ' stays close to the cat');
  }
  const ps = createParticles(); ambient(ps, 'nowhere', 0, 0, 0, 1); assert.equal(ps.list.length, 0);
});
