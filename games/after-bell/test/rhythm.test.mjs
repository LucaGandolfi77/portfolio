import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rhythm-core.js';
import * as SIM from '../js/sim.js';

const play = (song, seed, err = 0, skip = () => false) => {
  const c = R.makeChart(song, seed); c.notes.forEach((n, i) => { if (!skip(i)) R.press(c, n.lane, n.t + err); }); R.sweep(c, c.end); return { c, tally: R.tally(c) };
};
test('rhythm: charts are deterministic, start after the count-in and get denser with the song', () => {
  const a = R.makeChart('battle', 4), b = R.makeChart('battle', 4); assert.deepEqual(a.notes.map((n) => [n.step, n.lane]), b.notes.map((n) => [n.step, n.lane]));
  assert.ok(a.notes[0].step >= 16, 'first note is after the empty count-in bar');
  assert.ok(R.makeChart('warmup', 4).notes.length < R.makeChart('street', 4).notes.length && R.makeChart('street', 4).notes.length < a.notes.length);
  for (const n of a.notes) assert.ok(n.lane >= 0 && n.lane < R.LANES);
});
test('rhythm: perfect play is an S, sloppy play is a lower grade, no play is a D', () => {
  assert.equal(play('street', 2).tally.grade, 'S');
  assert.ok(['B', 'C'].includes(play('street', 2, 0.07).tally.grade));            // always 70 ms late: "good" at best
  assert.ok(['C', 'D'].includes(play('street', 2, 0.12).tally.grade));            // always 120 ms late: all "ok"
  const none = play('street', 2, 0, () => true).tally; assert.equal(none.grade, 'D'); assert.equal(none.miss, none.total);
  const half = play('street', 2, 0, (i) => i % 2).tally; assert.ok(['C', 'D'].includes(half.grade));
});
test('rhythm: a key press far from any note does nothing, a late note is swept as a miss', () => {
  const c = R.makeChart('warmup', 1), n = c.notes[0];
  assert.equal(R.press(c, n.lane, n.t + 0.5), null); assert.equal(R.sweep(c, n.t + 0.5) >= 1, true); assert.equal(n.hit, 'miss');
});
test('rhythm: rewards scale with the grade and the Battle of the Bands can be won or lost', () => {
  const win = SIM.newGame('B', 1), lose = SIM.newGame('B', 2); win.links.bea = { pts: 0, rank: 1, last: -9, hung: 0 };
  assert.equal(SIM.rhythmReward(win, 'gig', { grade: 'A' }).won, true); assert.equal(win.items.headphones, 1); assert.ok(win.money > 60 && win.links.bea.pts === 3 && win.flags.gig_won);
  assert.equal(SIM.rhythmReward(lose, 'gig', { grade: 'D' }).won, false); assert.equal(lose.items.headphones, undefined);
  const a = SIM.newGame('B', 3), b = SIM.newGame('B', 4); SIM.rhythmReward(a, 'busk', { grade: 'S' }); SIM.rhythmReward(b, 'busk', { grade: 'D' }); assert.ok(a.money > b.money);
  const c = SIM.newGame('B', 5); SIM.rhythmReward(c, 'band', { grade: 'A' }); assert.ok(c.stats.charm > 0 && c.stats.cool > 0);
});
