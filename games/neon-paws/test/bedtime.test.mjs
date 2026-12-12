import test from 'node:test';
import assert from 'node:assert/strict';
import { storyTitleKey, STORY_IDS, MINUTES, LULL_AFTER, FADE_SECS, holdFor, planStory, storySeconds, totalSeconds, createBedtime } from '../js/bedtime.js';
import { STRINGS } from '../js/strings.js';

const text = (lang) => (k) => STRINGS[lang][k] || '';
test('fifteen stories (the prologue, the eight dreams and six fables), each readable in both languages with a title', () => {
  assert.equal(STORY_IDS.length, 15); assert.equal(STORY_IDS[0], 'prologue');
  for (const id of STORY_IDS) for (const l of ['en', 'it']) { assert.ok(STRINGS[l][storyTitleKey(id)], `${l} title ${id}`); const b = planStory(id, text(l)); assert.ok(b.length >= 3 && b.every((x) => x.text.length > 10 && x.hold >= 7 && x.hold <= 26), `${l} ${id}`); }
  for (const k of ['menu.bedtime', 'bed.title', 'bed.help', 'bed.story', 'bed.length', 'bed.rain', 'bed.start', 'bed.min', 'bed.storyonly', 'bed.left', 'bed.good', 'bed.tap']) for (const l of ['en', 'it']) assert.ok(STRINGS[l][k], `${l} ${k}`);
  assert.deepEqual(planStory('nonsense', text('en')).map((b) => b.key), planStory('prologue', text('en')).map((b) => b.key), 'an unknown story falls back to the prologue');
});
test('holding time is slow but bounded, and the evening is never shorter than the story plus a little lullaby', () => {
  assert.equal(holdFor('hi'), 7); assert.equal(holdFor('x'.repeat(1000)), 26); assert.ok(holdFor('x'.repeat(100), true) > holdFor('x'.repeat(100)));
  const beats = planStory('cafe', text('en')), st = storySeconds(beats);
  assert.equal(totalSeconds(beats, 20), Math.max(1200, st + 30)); assert.equal(totalSeconds(beats, 0), st + LULL_AFTER); assert.ok(totalSeconds(beats, 10) >= st + 30);
  assert.deepEqual(MINUTES, [10, 20, 30, 0]);
});
test('the state machine walks the beats, goes on into the lullaby, dims slowly, fades the sound and ends in the dark', () => {
  const beats = planStory('alley', text('en')), q = createBedtime(beats, 10);
  assert.equal(q.phase(), 'story'); assert.equal(q.index(), 0); assert.ok(q.dim() < 0.2 && q.volume() === 1);
  q.step(beats[0].hold + 0.1); assert.equal(q.index(), 1); let prev = q.dim();
  for (let i = 0; i < 9; i++) { q.step(60); assert.ok(q.dim() >= prev, 'only darker'); prev = q.dim(); }
  assert.equal(q.phase(), 'lull'); assert.equal(q.index(), -1); assert.ok(q.volume() < 1 && q.volume() > 0, 'fading in the last minute');
  assert.ok(q.remaining() > 0 && q.remaining() <= FADE_SECS); q.step(1000); assert.equal(q.phase(), 'done'); assert.equal(q.dim(), 1); assert.equal(q.volume(), 0); assert.equal(q.remaining(), 0);
  assert.equal(q.step(5).t, q.total, 'stays at the end'); const s = createBedtime(beats, 30).skip(); assert.ok(s.done && s.volume() === 0);
  assert.equal(createBedtime(beats, 10).step(-5).t, 0, 'time never runs backwards');
});
