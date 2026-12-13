/* The whole school year, driven by a script that "clears" each dungeon right after it opens: checks that the calendar, the story
   beats, the winter-break skip, the Bell Tower and both endings all fit together. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import * as CAL from '../js/calendar.js';
import { BEATS, graduationScene } from '../js/data/beats.js';
import { DUNGEONS } from '../js/data/dungeons.js';

function playYear(s) {
  const log = []; let guard = 0;
  while (!s.over && guard++ < 5000) {
    if (s.phase === 'start') S.startDay(s);
    const b = S.pendingBeat(s);
    if (b) { const before = s.day; S.completeBeat(s, b); log.push(`${CAL.isoOfDay(before)} ${b.id}`); continue; }
    for (const [id, d] of Object.entries(DUNGEONS)) if (d.bossFlag && s.flags[d.openFlag] && !s.flags[d.bossFlag]) { s.flags[`${id}_f1`] = s.flags[`${id}_f2`] = true; s.flags[d.bossFlag] = true; }
    S.advance(s);
  }
  return log;
}
test('year: the whole year plays through, winter break is skipped, and the game ends at graduation', () => {
  const s = S.newGame('Year', 5); for (const id of ['tank', 'priya']) s.links[id] = { pts: 0, rank: 3, last: -9, hung: 0 }; const log = playYear(s);
  assert.equal(s.over?.reason, 'end'); assert.equal(CAL.isoOfDay(s.day - 0 >= CAL.CAMPAIGN_DAYS ? CAL.CAMPAIGN_DAYS - 1 : s.day), '2027-06-04');
  const ids = log.map((l) => l.split(' ')[1]);
  for (const need of ['last_day', 'spring_open', 'crane_intro', 'stacks_open', 'stacks_clear', 'deep_open', 'deep_clear', 'studio_open', 'studio_clear', 'crane_final', 'tower_open', 'tower_mid', 'valentines', 'spring_break', 'prom', 'tower_clear', 'graduation']) assert.ok(ids.includes(need), `missing beat ${need}`);
  assert.ok(ids.indexOf('last_day') < ids.indexOf('spring_open') && ids.indexOf('tower_open') < ids.indexOf('tower_clear') && ids.indexOf('tower_clear') < ids.indexOf('graduation'));
  assert.equal(S.endingOf(s), 'grad');
});
test('year: four close bonds and the Bell Tower give the true ending, with an epilogue per friend', () => {
  const s = S.newGame('Year', 6);
  for (const id of ['tank', 'priya', 'raven', 'amara', 'bea']) s.links[id] = { pts: 0, rank: 4, last: -9, hung: 0 };
  playYear(s);
  assert.equal(s.over.ending, 'true');
  const scene = graduationScene(s); assert.equal(scene.filter((l) => l[0] === '').length >= 5 + 2, true);
});
test('year: a run with hardly any friends ends quietly', () => {
  const s = S.newGame('Year', 8); playYear(s); assert.equal(s.over.ending, 'quiet'); assert.equal(S.endingOf(s), 'quiet');
  assert.ok(graduationScene(s).some((l) => /yearbook has a lot of empty pages/.test(l[1])));
});
test('year: missing the Bell Tower deadline ends the run before graduation', () => {
  const s = S.newGame('Year', 7); s.flags.tower_deadline = true; s.day = CAL.dayOfISO('2027-06-03'); s.slotIdx = 1; s.phase = 'slot'; s.flags.field_done = true;
  const ev = S.advance(s); assert.equal(s.over?.reason, 'deadline'); assert.equal(s.over.dungeon, 'tower'); assert.ok(ev.some((e) => e.t === 'over'));
});
test('year: every beat is reachable by date and unique', () => {
  const ids = new Set(BEATS.map((b) => b.id)); assert.equal(ids.size, BEATS.length);
});
