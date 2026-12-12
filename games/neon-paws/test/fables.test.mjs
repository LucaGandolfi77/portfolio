import test from 'node:test';
import assert from 'node:assert/strict';
import { FABLES, FABLE_IDS, storyId, isFable, fableOf, fableBeats, titleKey } from '../js/fables.js';
import { STORY_IDS, planStory, storyTitleKey, createBedtime } from '../js/bedtime.js';
import { STRINGS } from '../js/strings.js';

test('six fables, each with four beats and a moral, in both languages, and the reader plans them like a dream', () => {
  assert.equal(FABLES.length, 6); for (const id of FABLE_IDS) { const beats = fableBeats(id); assert.equal(beats.length, 5); assert.equal(beats.at(-1).kind, 'quote'); assert.ok(beats.slice(0, -1).every((b) => b.kind === 'told'));
    for (const l of ['en', 'it']) { assert.ok(STRINGS[l][titleKey(id)], `${l} title ${id}`); for (const b of beats) { const s = STRINGS[l][b.key]; assert.ok(s && s.length > 15 && s.length <= 140, `${l} ${b.key}`); } }
    const plan = planStory(storyId(id), (k) => STRINGS.en[k] || ''); assert.equal(plan.length, 5); assert.equal(plan.at(-1).credit, 'Aesop'); assert.ok(plan.every((p) => p.hold >= 7 && p.hold <= 26)); assert.equal(planStory(storyId(id), (k) => STRINGS.it[k] || '').at(-1).credit, 'Esopo'); }
  assert.ok(STRINGS.en['fable.credit'] && STRINGS.it['fable.credit']); assert.ok(STORY_IDS.includes('fable:hare') && STORY_IDS.length === 15);
});
test('fable ids are recognised strictly, titles resolve for dreams and fables, and an unknown story is the prologue', () => {
  assert.ok(isFable('fable:ant') && !isFable('fable:dragon') && !isFable('ant') && !isFable(null)); assert.equal(fableOf('fable:crow'), 'crow'); assert.equal(fableOf('rooftop'), null); assert.deepEqual(fableBeats('nope'), []);
  assert.equal(storyTitleKey('fable:wind'), 'fable.wind.title'); assert.equal(storyTitleKey('rooftop'), 'dream.rooftop.title'); assert.equal(storyTitleKey('nonsense'), 'dream.prologue.title'); assert.equal(storyTitleKey('fable:dragon'), 'dream.prologue.title');
  const q = createBedtime(planStory('fable:lion', (k) => STRINGS.en[k] || ''), 10); q.step(5); assert.equal(q.phase(), 'story'); assert.equal(q.index(), 0);
});
