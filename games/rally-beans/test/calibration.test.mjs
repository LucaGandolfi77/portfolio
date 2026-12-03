import test from 'node:test';
import assert from 'node:assert/strict';
import { Calibration } from '../js/calibration.js';
import { Session } from '../js/session.js';

const frame = (t, over = {}) => ({
  t, sw: 0.22, shoulders: true, hips: true,
  nose: { x: 0, y: 0.85, v: 1 },
  wrist: { L: { x: -0.6, y: -1.2, v: 1 }, R: { x: 0.6, y: -1.2, v: 1 } },
  elbow: { L: { x: -.5, y: -.6, v: 1 }, R: { x: .5, y: -.6, v: 1 } },
  ...over
});
const up = (side) => ({ wrist: { L: { x: -.6, y: side === 'L' ? 1.4 : -1.2, v: 1 }, R: { x: .6, y: side === 'R' ? 1.4 : -1.2, v: 1 } } });
const feed = (cal, fn, from, to, step = 33) => { let s; for (let t = from; t <= to; t += step) s = cal.pushFrame(fn(t)); return s; };

test('framing: asks the player to step in, back, closer or show hips', () => {
  const c = new Calibration();
  assert.equal(c.pushFrame(null).hint, 'step_in');
  assert.equal(c.pushFrame(frame(0, { sw: 0.5 })).hint, 'step_back');
  assert.equal(c.pushFrame(frame(0, { sw: 0.05 })).hint, 'step_closer');
  assert.equal(c.pushFrame(frame(0, { hips: false })).hint, 'show_hips');
  assert.equal(c.phase, 'frame');
});

test('seated mode does not need hips and accepts a closer player', () => {
  const c = new Calibration({ seated: true });
  const s = feed(c, (t) => frame(t, { hips: false, sw: 0.5 }), 0, 700);
  assert.equal(s.phase, 'hand');
});

test('good framing for 0.5 s moves on to the hand selection', () => {
  const c = new Calibration();
  assert.equal(feed(c, (t) => frame(t), 0, 300).phase, 'frame');
  assert.equal(feed(c, (t) => frame(t), 333, 700).phase, 'hand');
});

for (const [side, hand] of [['R', 'right'], ['L', 'left']]) {
  test(`raising the ${hand} hand for 0.6 s selects it, then waits for a practice swing`, () => {
    const c = new Calibration();
    feed(c, (t) => frame(t), 0, 700);
    assert.equal(feed(c, (t) => frame(t, up(side)), 1000, 1400).phase, 'hand', 'not yet');
    const s = feed(c, (t) => frame(t, up(side)), 1433, 1800);
    assert.equal(s.phase, 'practice');
    assert.equal(s.hand, hand);
  });
}

test('both hands up asks for one hand and never selects', () => {
  const c = new Calibration();
  feed(c, (t) => frame(t), 0, 700);
  const both = { wrist: { L: { x: -.6, y: 1.4, v: 1 }, R: { x: .6, y: 1.4, v: 1 } } };
  const s = feed(c, (t) => frame(t, both), 1000, 2500);
  assert.equal(s.phase, 'hand'); assert.equal(s.hint, 'one_hand');
});

test('lowering the hand early resets the hold', () => {
  const c = new Calibration();
  feed(c, (t) => frame(t), 0, 700);
  feed(c, (t) => frame(t, up('R')), 1000, 1400);
  c.pushFrame(frame(1433));
  assert.equal(feed(c, (t) => frame(t, up('R')), 1466, 1900).phase, 'hand', 'the hold restarted');
});

test('the practice swing sets the reference speed, clamped to a sane range', () => {
  const c = new Calibration();
  c.forceHand('right');
  assert.equal(c.onSwing({ peakSpeed: 9 }).sRef, 9);
  const d = new Calibration(); d.forceHand('left');
  assert.equal(d.onSwing({ peakSpeed: 40 }).sRef, 14);
  assert.equal(d.phase, 'ready');
});

test('Session: raising the hand then swinging calibrates and later swings are classified for that hand', () => {
  const s = new Session({ mode: 'camera' });
  let t = 0;
  const step = (over) => { t += 33; return s.pushFrame(frame(t, over)); };
  for (let i = 0; i < 20; i++) step();
  for (let i = 0; i < 25; i++) step(up('L'));
  assert.equal(s.cal.phase, 'practice');
  assert.equal(s.hand, 'left');
  // practice swing with the LEFT wrist: low-right (player's left side is -x) to high
  const swing = (from, to, n = 12) => {
    let ev = null;
    for (let i = 1; i <= n + 14; i++) {
      const u = Math.min(1, i / n), k = 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5;
      const r = step({ wrist: { L: { x: from[0] + (to[0] - from[0]) * k, y: from[1] + (to[1] - from[1]) * k, v: 1 }, R: { x: .6, y: -1.2, v: 1 } } });
      if (r.event) ev = r.event;
    }
    return ev;
  };
  const first = swing([-0.9, -1.1], [-0.5, 0.2]);
  assert.ok(first, 'practice swing detected');
  assert.equal(s.cal.phase, 'ready');
  assert.ok(s.detector.o.sRef > 3);
  for (let i = 0; i < 20; i++) step();
  const second = swing([-0.9, -1.1], [-0.5, 0.2]);
  assert.equal(second.side, 'forehand', 'left-hander, hand on the left of the body');
});

test('Session in pointer mode is ready at once with the right hand', () => {
  const s = new Session({ mode: 'pointer' });
  assert.equal(s.ready, true); assert.equal(s.hand, 'right');
  assert.equal(s.pushPointer({ flush: true, t: 1 }).event, null);
});

test('swapHand flips the racket hand and keeps the speed reference', () => {
  const s = new Session({ mode: 'pointer' });
  s.detector.setReference(9);
  s.swapHand();
  assert.equal(s.hand, 'left');
  assert.equal(s.detector.o.sRef, 9);
});
