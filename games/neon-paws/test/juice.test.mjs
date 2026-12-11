import test from 'node:test';
import assert from 'node:assert/strict';
import { createJuice, punch, stepJuice, active, apply } from '../js/juice.js';

test('a squash overshoots a little and settles back to exactly 1', () => {
  const j = punch(createJuice(), 1.25, 0.75); let minY = 9, maxY = 0;
  for (let i = 0; i < 90; i++) { stepJuice(j, 1 / 60); minY = Math.min(minY, j.sy); maxY = Math.max(maxY, j.sy); }
  assert.ok(maxY > 1.01, 'bounces taller than 1'); assert.ok(minY >= 0.74); assert.ok(Math.abs(j.sx - 1) < 0.01 && Math.abs(j.sy - 1) < 0.01); assert.ok(!active(j) || Math.abs(j.sy - 1) < 0.01);
});
test('it stays stable even on a very slow frame', () => { const j = punch(createJuice(), 0.5, 1.6); stepJuice(j, 0.2); for (let i = 0; i < 30; i++) stepJuice(j, 0.05); assert.ok(Number.isFinite(j.sx) && Math.abs(j.sx - 1) < 0.05); });
test('apply scales x and z together, y apart', () => { const o = { scale: { set(x, y, z) { Object.assign(this, { x, y, z }); } } }; apply(punch(createJuice(), 1.2, 0.8), o, 2); assert.deepEqual([o.scale.x, o.scale.y, o.scale.z], [2.4, 1.6, 2.4]); });
