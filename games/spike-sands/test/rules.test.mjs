import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, point, sideOf, target, interval, touchRule } from '../js/rules.js';

const win = (m, who, n) => { const all = []; for (let i = 0; i < n; i++) all.push(...point(m, who)); return all; };
test('touch rule: three touches, no double hit', () => {
  assert.equal(touchRule({ touches: 0, last: -1 }, 0), 'ok'); assert.equal(touchRule({ touches: 1, last: 0 }, 1), 'ok');
  assert.equal(touchRule({ touches: 1, last: 0 }, 0), 'doubleHit'); assert.equal(touchRule({ touches: 3, last: 1 }, 0), 'fourTouches');
});
test('rally scoring: the winner of the rally scores, the serve passes to the team that wins it back and its server rotates', () => {
  const m = createMatch(); assert.equal(m.serving, 0);
  point(m, 0); assert.deepEqual(m.score, [1, 0]); assert.equal(m.serving, 0); assert.deepEqual(m.server, [0, 0]);
  point(m, 1); assert.equal(m.serving, 1); assert.deepEqual(m.server, [0, 1]);
  point(m, 1); assert.equal(m.serving, 1); assert.deepEqual(m.server, [0, 1]);
  point(m, 0); assert.equal(m.serving, 0); assert.deepEqual(m.server, [1, 1], 'team 0 regains the serve: its other athlete serves');
});
test('a set goes to 21 with a two point lead', () => {
  const m = createMatch(); win(m, 0, 20); win(m, 1, 20); assert.equal(m.over, false);
  point(m, 0); assert.equal(m.over, false, '21-20 is not enough'); const ev = point(m, 0);
  assert.ok(ev.some((e) => e.type === 'setEnd') && ev.some((e) => e.type === 'matchEnd')); assert.equal(m.winner, 0); assert.deepEqual(m.score, [22, 20]);
  assert.deepEqual(point(m, 1), [], 'nothing counts after the match');
});
test('a plain 21-0 ends a one-set match; a short set goes to 11', () => {
  const m = createMatch(); const ev = win(m, 1, 21); assert.ok(ev.some((e) => e.type === 'matchEnd')); assert.equal(m.winner, 1);
  const s = createMatch({ to: 11 }); assert.equal(target(s), 11); win(s, 0, 11); assert.equal(s.over, true);
});
test('best of three: sets, the deciding set goes to 15 and changes ends every 5', () => {
  const m = createMatch({ sets: 3 });
  win(m, 0, 21); assert.equal(m.over, false); assert.deepEqual(m.won, [1, 0]); assert.equal(m.set, 2); assert.deepEqual(m.score, [0, 0]);
  win(m, 1, 21); assert.deepEqual(m.won, [1, 1]); assert.equal(m.set, 3); assert.equal(target(m), 15); assert.equal(interval(m), 5);
  const sw = []; for (let i = 0; i < 15; i++) sw.push(...point(m, i % 2 === 0 ? 0 : 1).filter((e) => e.type === 'sideSwitch'));
  assert.equal(sw.length, 3, 'ends change at 5, 10 and 15 points (8-7 does not end the set)');
});
test('teams change ends every 7 points and between sets', () => {
  const m = createMatch(); assert.equal(sideOf(m, 0), 1); assert.equal(sideOf(m, 1), -1);
  const ev = win(m, 0, 7); assert.equal(ev.filter((e) => e.type === 'sideSwitch').length, 1); assert.equal(sideOf(m, 0), -1);
  win(m, 1, 7); assert.equal(sideOf(m, 0), 1, 'and every 7 after that (14 in total)');
  const t = createMatch({ sets: 3 }); win(t, 0, 7); win(t, 0, 7); win(t, 0, 7); assert.equal(t.set, 2); assert.equal(sideOf(t, 0), -1, '7, 14, and the end of the set: three changes');
});
