import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, Stroker } from '../js/gestures.js';

const line = (x0, y0, x1, y1, n = 12, t0 = 0) => Array.from({ length: n + 1 }, (_, i) => ({ x: x0 + (x1 - x0) * i / n, y: y0 + (y1 - y0) * i / n, t: t0 + i * 16 }));
const circle = (cx, cy, r, turns = 1.05, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const a = -Math.PI / 2 + 2 * Math.PI * turns * i / n; return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), t: i * 16 }; });
const zig = (n = 5, w = 120, h = 30) => { const pts = []; for (let i = 0; i <= n * 6; i++) { const seg = Math.floor(i / 6), k = (i % 6) / 6; const x = seg % 2 === 0 ? w * k : w * (1 - k); pts.push({ x: 100 + x, y: 300 + (h * i) / (n * 6), t: i * 16 }); } return pts; };

test('swipes in four directions', () => {
  assert.equal(classify(line(200, 400, 205, 300)).type, 'up');
  assert.equal(classify(line(200, 300, 195, 420)).type, 'down');
  assert.equal(classify(line(300, 300, 190, 310)).type, 'left');
  assert.equal(classify(line(100, 300, 230, 296)).type, 'right');
});
test('tap and tiny wiggles are taps', () => {
  assert.equal(classify([{ x: 10, y: 10, t: 0 }, { x: 12, y: 11, t: 60 }]).type, 'tap');
  assert.equal(classify([]).type, 'none');
});
test('circle is recognised, in both directions', () => {
  assert.equal(classify(circle(200, 400, 60)).type, 'circle');
  assert.equal(classify(circle(200, 400, 60, -1.05)).type, 'circle');
});
test('zigzag is recognised and is not a swipe', () => {
  assert.equal(classify(zig()).type, 'zigzag');
});
test('a half circle or a slow curve is not a circle', () => {
  assert.notEqual(classify(circle(200, 400, 60, 0.5)).type, 'circle');
});
test('thresholds scale with the screen', () => {
  assert.equal(classify(line(100, 600, 100, 490), 820).type, 'up');   // 110px is a swipe on an 820px play area...
  assert.equal(classify(line(100, 600, 100, 585), 820).type, 'tap'); // ...but 15px is only a tap
});
test('stroker accumulates distance and speed', () => {
  const s = new Stroker(); let d = 0;
  for (let i = 0; i < 10; i++) d += s.move(i * 10, 0, i * 16);
  assert.equal(Math.round(d), 90); assert.ok(s.speed > 0.3);
  s.reset(); assert.equal(s.move(5, 5, 0), 0);
});
