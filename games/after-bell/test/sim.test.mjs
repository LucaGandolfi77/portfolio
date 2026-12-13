import test from 'node:test';
import assert from 'node:assert/strict';
import * as CAL from '../js/calendar.js';
import * as S from '../js/sim.js';
import { BEATS } from '../js/data/beats.js';
import { LINKS, LINK_SCENES, THRESH } from '../js/data/cast.js';
import { statLevel } from '../js/data/stats.js';

test('calendar: day 0 is Tuesday 8 Sep 2026, campaign ends on Friday 18 Dec', () => {
  const a = CAL.info(0); assert.equal(a.dowName, 'tue'); assert.equal(a.iso, '2026-09-08'); assert.equal(a.season, 'fall'); assert.deepEqual(a.slots, ['after', 'evening']);
  const e = CAL.info(CAL.CAMPAIGN_DAYS - 1); assert.equal(e.iso, '2027-06-04'); assert.equal(e.dowName, 'fri'); assert.equal(CAL.CAMPAIGN_DAYS, 270);
});
test('calendar: weekends and holidays have three free slots; school days two', () => {
  assert.deepEqual(CAL.info(CAL.dayOfISO('2026-09-12')).slots, ['morning', 'afternoon', 'evening']);   // Saturday
  assert.equal(CAL.info(CAL.dayOfISO('2026-10-12')).school, false);                                      // fall break (Monday)
  assert.equal(CAL.info(CAL.dayOfISO('2026-11-26')).holiday.id, 'thanksgiving');
  assert.deepEqual(CAL.info(CAL.dayOfISO('2026-11-25')).slots, ['afternoon', 'evening']);               // half day
  assert.equal(CAL.info(CAL.dayOfISO('2026-10-21')).exam, 'midterm');
  assert.equal(CAL.info(CAL.dayOfISO('2026-12-16')).exam, 'finals');
});
test('calendar: Thanksgiving 2026 is the fourth Thursday of November', () => {
  const d = new Date(CAL.parseISO('2026-11-26')); assert.equal(d.getUTCDay(), 4); assert.equal(Math.ceil(d.getUTCDate() / 7), 4);
});
test('calendar: spring break, prom and graduation exist for the later semester', () => {
  assert.equal(CAL.info(CAL.dayOfISO('2027-03-23')).school, false); assert.equal(CAL.HOLIDAYS['2027-05-07'].id, 'prom'); assert.equal(CAL.HOLIDAYS['2027-06-04'].id, 'graduation');
  assert.equal(CAL.seasonOf('2027-04-10'), 'spring');
});
test('stats: levels follow the thresholds', () => { assert.equal(statLevel(0), 1); assert.equal(statLevel(12), 2); assert.equal(statLevel(104), 4); assert.equal(statLevel(105), 5); });
test('sim: the first story beat fires at the start of day 0, the lost-and-found after school', () => {
  const s = S.newGame('Sam', 1);
  assert.equal(S.pendingBeat(s).id, 'first_day'); S.completeBeat(s, S.pendingBeat(s)); S.startDay(s);
  assert.equal(S.pendingBeat(s).id, 'lost_found');
  assert.equal(S.slotOf(s), 'after');
});
test('sim: advancing the clock walks through the slots and then the days', () => {
  const s = S.newGame('Sam', 2); S.startDay(s);
  S.advance(s); assert.equal(S.slotOf(s), 'evening');
  const out = S.advance(s); assert.equal(s.day, 1); assert.ok(out.some((e) => e.t === 'newday'));
});
test('sim: studying raises Smarts and prep; a job pays money', () => {
  const s = S.newGame('Sam', 3); S.startDay(s);
  const m0 = s.money, sm0 = s.stats.smarts;
  S.perform(s, 'free:study_library'); assert.ok(s.stats.smarts > sm0); assert.equal(s.prep, 1);
  S.perform(s, 'job:diner'); assert.ok(s.money > m0);
});
test('sim: links need points and stat levels to rank up, then play their scene', () => {
  const s = S.newGame('Sam', 4); S.meet(s, 'priya'); const sc = S.hangoutScene(s, 'priya');
  assert.equal(sc.kind, 'chat'); S.finishHangout(s, sc, 1); S.finishHangout(s, { ...sc, id: 'priya' }, 1);
  assert.ok(S.linkInfo(s, 'priya').ready); const r = S.hangoutScene(s, 'priya'); assert.equal(r.kind, 'rank'); assert.equal(r.rank, 2);
  S.finishHangout(s, r, 2); assert.equal(s.links.priya.rank, 2);
  s.links.priya.pts = 30; assert.ok(!S.linkInfo(s, 'priya').ready || S.linkInfo(s, 'priya').reqMet);
});
test('sim: a stat requirement can block a rank-up even with enough points', () => {
  const s = S.newGame('Sam', 5); S.meet(s, 'tank'); s.links.tank.rank = 2; s.links.tank.pts = 20; s.stats.guts = 2;
  const li = S.linkInfo(s, 'tank'); assert.equal(li.ready, false); assert.equal(li.blockedByStat, true);
  s.stats.guts = 40; assert.equal(S.linkInfo(s, 'tank').ready, true);
});
test('sim: every link has an intro and four rank scenes, and every perk has a rank', () => {
  for (const id of Object.keys(LINKS)) { assert.ok(LINK_SCENES[id].intro); for (const r of [2, 3, 4, 5]) { assert.ok(LINK_SCENES[id][r], id + r); assert.ok(LINKS[id].perks[r]); } }
  assert.equal(THRESH.length, 6);
});
test('sim: exams give hints from prep and a grade on the last day', () => {
  const s = S.newGame('Sam', 6); s.day = CAL.dayOfISO('2026-10-20'); s.prep = 9;
  const qs = S.examQuestions(s); assert.equal(qs.length, 3); assert.equal(qs.filter((q) => q.hide !== null).length, 3);
  S.finishExam(s, 3); s.day++; S.finishExam(s, 3); s.day++; const r = S.finishExam(s, 3);
  assert.equal(r.result.grade, 'A'); assert.ok(s.stats.smarts > 3);
});
test('sim: failing an exam causes detention that costs the next day\'s afternoon', () => {
  const s = S.newGame('Sam', 7); s.day = CAL.dayOfISO('2026-12-17'); s.stats.smarts = 0; s.examScores = [10, 10]; S.finishExam(s, 0); assert.equal(s.detention, true);
  s.slotIdx = 1; s.phase = 'slot'; s.day = CAL.dayOfISO('2026-12-17'); s.slotIdx = 1; S.advance(s); assert.equal(s.slotIdx, 1);   // Friday: skipped the first slot
});
test('sim: beats refer to valid dates and unique ids', () => {
  const ids = new Set(); for (const b of BEATS) { assert.ok(!ids.has(b.id)); ids.add(b.id); assert.ok(CAL.dayOfISO(b.date) >= 0 && CAL.dayOfISO(b.date) < CAL.CAMPAIGN_DAYS, b.id); assert.ok(typeof b.scene === 'function' || b.scene.length >= 2); }
});
test('sim: missing a dungeon deadline ends the run', () => {
  const s = S.newGame('Sam', 8); s.flags.afterhours = true; s.day = CAL.dayOfISO('2026-10-03'); s.slotIdx = 2; s.phase = 'slot';
  const out = S.advance(s); assert.ok(out.some((e) => e.t === 'over')); assert.equal(s.over.reason, 'deadline');
});
test('sim: shopping honours the Bea discount perk', () => {
  const s = S.newGame('Sam', 9); s.money = 100; S.meet(s, 'bea'); s.links.bea.rank = 2; const p = S.shopPrice(s, 'sub'); assert.ok(p < 22); assert.ok(S.buy(s, 'sub')); assert.equal(s.items.sub, 1);
});
test('sim: a beat that fired on day 0 never fires again', () => {
  const s = S.newGame('Sam', 10); const b = S.pendingBeat(s); assert.equal(b.id, 'first_day'); S.completeBeat(s, b); S.startDay(s);
  assert.notEqual(S.pendingBeat(s)?.id, 'first_day');
});
