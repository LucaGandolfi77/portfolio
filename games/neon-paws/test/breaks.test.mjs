import test from 'node:test';
import assert from 'node:assert/strict';
import { createBreaks, DEFAULT_MINUTES, MAX_STEP_MS } from '../js/breaks.js';
import { STRINGS } from '../js/strings.js';

test('the reminder fires once per interval of real play, and a long gap or a pause does not count', () => {
  const b = createBreaks(1); let fired = 0, t = 0; assert.equal(DEFAULT_MINUTES, 45);
  for (let i = 0; i < 59; i++) { t += 1000; if (b.tick(t)) fired++; } assert.equal(fired, 0, 'not yet'); t += 1000; assert.ok(b.tick(t) || b.tick(t + 1000), 'at the minute'); 
  const c = createBreaks(1); let n = 0; for (let i = 0; i <= 200; i++) if (c.tick(i * 1000)) n++; assert.equal(n, 3, '200 s with a one minute interval fires three times, evenly spaced'); assert.equal(c.fired, 3);
  const d = createBreaks(1); d.tick(0); d.tick(500); d.tick(10 * 60 * 1000); assert.ok(d.played <= 500 + MAX_STEP_MS, 'a ten minute gap (the tab was hidden) counts at most a second');
  const e = createBreaks(1); for (let i = 0; i < 30; i++) e.tick(i * 1000); e.resume(); e.tick(500000); assert.ok(e.played < 31000, 'after a pause the gap is ignored'); e.reset(); assert.equal(e.played, 0);
  const f = createBreaks(1); f.setMinutes(0); assert.equal(f.limit, 60000, 'never zero'); assert.ok(!f.tick(0) && !f.tick(-500), 'a clock that goes backwards adds nothing');
});
test('the new settings and the reminder are written in both languages', () => { for (const l of ['en', 'it']) for (const k of ['set.bigtext', 'set.bigtext.d', 'set.breaks', 'set.breaks.d', 'break.msg']) assert.ok(STRINGS[l][k], `${l} ${k}`); });
