import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import * as CAL from '../js/calendar.js';
import { BEATS, graduationScene } from '../js/data/beats.js';
import { CLUES, cluesFound, nextDig } from '../js/data/clues.js';
import { DUNGEONS } from '../js/data/dungeons.js';
import { SPECIES } from '../js/data/echoes.js';
import { genFloor } from '../js/dungeon.js';

test('spring: side places are soft - a missed deadline closes them, it does not end the run', () => {
  const s = S.newGame('Soft', 3); s.flags.stacks_deadline = true; s.flags.field_done = true; s.flags.afterhours = true;
  s.day = CAL.dayOfISO('2027-02-26'); s.slotIdx = 0; s.phase = 'slot';
  assert.ok(S.availableActivities(s).some((a) => a.dungeon === 'stacks'));
  s.day = CAL.dayOfISO('2027-02-27'); S.advance(s);
  assert.equal(s.over, null); assert.ok(!S.availableActivities(s).some((a) => a.dungeon === 'stacks'));
  s.flags.stacks_boss = true; assert.ok(S.availableActivities(s).some((a) => a.dungeon === 'stacks'));    // a place you beat stays open to revisit
});
test('spring: every side place has floors, a boss and species that exist', () => {
  for (const id of ['stacks', 'deep', 'studio']) {
    const d = DUNGEONS[id]; assert.ok(d.soft && d.deadline && d.bossFlag);
    for (const sp of [...d.enemies, d.elite, d.boss]) assert.ok(SPECIES[sp], `${id}: ${sp}`);
    for (let f = 1; f <= d.floors; f++) { const F = genFloor(id, f, 11); assert.ok(F.enemies.length >= 3); assert.equal(!!F.bossdoor, f === d.floors); }
  }
});
test('spring: the library archive hands out three clues, one per visit, then disappears', () => {
  const s = S.newGame('Dig', 4); s.day = CAL.dayOfISO('2027-02-01'); s.slotIdx = 0; s.phase = 'slot';
  assert.ok(!S.availableActivities(s).some((a) => a.id === 'free:archive'), 'hidden until the bell is heard');
  s.flags.bell_heard = true;
  for (let i = 0; i < 3; i++) { assert.ok(S.availableActivities(s).some((a) => a.id === 'free:archive')); const c = nextDig(s); assert.ok(c); s.flags['clue_' + c.id] = true; }
  assert.ok(!S.availableActivities(s).some((a) => a.id === 'free:archive')); assert.equal(cluesFound(s).length, 3);
});
test('spring: clear scenes pay out, and every clue has text', () => {
  const s = S.newGame('Fx', 5); s.links.priya = { pts: 0, rank: 2, last: -9, hung: 0 };
  const b = BEATS.find((x) => x.id === 'stacks_clear'); assert.equal(b.when({ flags: {} }), undefined);
  const m0 = s.money; S.completeBeat(s, b); assert.ok(s.money > m0 && s.flags.clue_stacks && s.links.priya.pts === 3 && s.items.glasses === 1);
  for (const c of CLUES) assert.ok(c.title && c.text.length > 40);
});
test('spring: graduation tells about the side places, chapters, clues and Everett', () => {
  const s = S.newGame('Grad', 6); for (const id of ['tank', 'priya', 'raven', 'amara']) s.links[id] = { pts: 0, rank: 4, last: -9, hung: 0 };
  s.flags.tower_boss = true; const base = graduationScene(s).length;
  Object.assign(s.flags, { stacks_boss: true, deep_boss: true, studio_boss: true, crane_met: true, crane_ally: true, bea_ch: true, clue_band: true, clue_clipping: true, clue_memo: true, clue_stacks: true, clue_deep: true, clue_studio: true });
  const full = graduationScene(s); assert.ok(full.length >= base + 3 + 1 + 1 + 2);
  assert.ok(full.some((l) => /brass plaque/.test(l[1]))); assert.ok(full.some((l) => /open-mic/.test(l[1])));
  s.flags.crane_ally = false; s.flags.crane_foe = true; assert.ok(graduationScene(s).some((l) => /took the boxes down/.test(l[1])));
});
