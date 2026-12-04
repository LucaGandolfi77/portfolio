import test from 'node:test';
import assert from 'node:assert/strict';
import { createCutscene, sampleShot, eventsBetween, smooth } from '../js/cutscene.js';
import { DEFS, STATS, profileOf, evaluate, progressOf } from '../js/achievements.js';
import { createStory } from '../js/story.js';
import { createSave } from '../js/save.js';
import { STRINGS } from '../js/strings.js';

const SHOTS = [{ t: 0, pos: [0, 0, 0], look: [0, 0, -1], fov: 50 }, { t: 4, pos: [4, 2, 0], look: [0, 4, -1], fov: 70 }, { t: 8, pos: [4, 2, 4], look: [0, 8, -1], fov: 60 }];
const EVENTS = [{ t: 1, id: 'a' }, { t: 4, id: 'b' }, { t: 7, id: 'c' }, { t: 8, id: 'credits' }];
const types = (ev) => ev.map((e) => e.type);

test('shots blend smoothly between keyframes and hold at both ends', () => {
  assert.deepEqual(sampleShot(SHOTS, -5).pos, [0, 0, 0]); assert.deepEqual(sampleShot(SHOTS, 99).pos, [4, 2, 4]);
  const mid = sampleShot(SHOTS, 2); assert.deepEqual(mid.pos, [2, 1, 0]); assert.equal(mid.fov, 60); assert.equal(smooth(0.5), 0.5);
  const quarter = sampleShot(SHOTS, 1).pos[0]; assert.ok(quarter < 1, 'ease-in: slower than linear at the start');
  assert.equal(sampleShot([], 1), null);
  assert.deepEqual(eventsBetween(EVENTS, 0, 4), ['a']); assert.deepEqual(eventsBetween(EVENTS, 4, 8), ['b', 'c']);
});

test('a cutscene fires every event once and in order, then finishes', () => {
  const c = createCutscene({ shots: SHOTS, events: EVENTS, duration: 8 }), seen = [];
  for (let i = 0; i < 20; i++) { const r = c.update(0.5); seen.push(...r.fired); if (r.done) break; }
  assert.deepEqual(seen, ['a', 'b', 'c', 'credits']); assert.equal(c.done, true); assert.deepEqual(c.update(1).fired, [], 'nothing fires twice');
  const big = createCutscene({ shots: SHOTS, events: EVENTS, duration: 8 }); assert.deepEqual(big.update(30).fired, ['a', 'b', 'c', 'credits'], 'a long frame still fires them all');
});

test('skipping fires whatever is left (so the hatch, the sky and the credits still happen)', () => {
  const c = createCutscene({ shots: SHOTS, events: EVENTS, duration: 8 }); c.update(2.0);
  const r = c.skip(); assert.deepEqual(r.fired, ['b', 'c', 'credits']); assert.equal(r.done, true); assert.equal(c.skipped, true); assert.deepEqual(r.cam.pos, [4, 2, 4]);
  assert.deepEqual(c.skip().fired, []);
});

const snap = (o = {}) => ({ chapter: 'market', favours: {}, collars: [], memories: [], stats: {}, ...o });
test('each achievement unlocks on its own rule, once, and shows progress before that', () => {
  assert.equal(DEFS.length, 10); const ids = new Set(DEFS.map((d) => d.id)); assert.equal(ids.size, 10);
  const p = profileOf(snap({ stats: { meows: 1, knocks: 2, naps: 3 } })); const first = evaluate(p); assert.deepEqual(first.sort(), ['meow', 'naps']); assert.deepEqual(evaluate(p), [], 'idempotent');
  assert.ok(progressOf(p).find((a) => a.id === 'pots').progress > 0.6 && !progressOf(p).find((a) => a.id === 'pots').done);
  const q = profileOf(snap({ favours: { a: 'done', b: 'done', c: 'done' }, collars: ['1', '2', '3', '4', '5'], memories: Array.from({ length: 12 }, (_, i) => 'm' + i), stats: { uvs: 5 } }));
  assert.deepEqual(evaluate(q).sort(), ['collector', 'fashion', 'helper', 'uv']);
  const tw = profileOf(snap({ chapter: 'tower', stats: { caught: 0 } })); assert.deepEqual(evaluate(tw), ['nibbleFree']);
  assert.deepEqual(evaluate(profileOf(snap({ chapter: 'tower', stats: { caught: 2 } }))), [], 'caught once or more loses it');
  const done = profileOf(snap({ chapter: 'tower', stats: { finished: 1, gusts: 0, caught: 0 } })); assert.deepEqual(evaluate(done).sort(), ['finished', 'gustless', 'nibbleFree']);
  assert.deepEqual(evaluate(profileOf(snap({ chapter: 'tower', stats: { finished: 1, gusts: 1 } }))).sort(), ['finished', 'nibbleFree']);
  assert.equal(Object.keys(STATS).includes('gusts'), true);
});

test('every achievement and credits line has English and Italian text', () => {
  for (const d of DEFS) for (const k of [`ach.${d.id}`, `ach.${d.id}.d`]) { assert.ok(STRINGS.en[k], k); assert.ok(STRINGS.it[k], k); }
  for (const k of ['credits.title', 'credits.l1', 'credits.l2', 'credits.l3', 'credits.l4', 'credits.l5', 'credits.l6', 'credits.end', 'credits.close', 'journal.ach', 'ach.got', 'fin.skip', 'dot.fin1', 'dot.fin2', 'dot.fin3', 'mem.mem9.title', 'mem.mem12.text', 'ctx.breaker', 'ctx.hatch']) { assert.ok(STRINGS.en[k] && STRINGS.it[k], k); }
  assert.ok(!/stray/i.test(JSON.stringify(STRINGS)), 'no use of the inspiration title in the game text');
});

test('tower story: the roof hint, the breaker before the hatch, the finale, finishing and the saved stats', () => {
  const s = createStory({ chapter: 'tower' });
  assert.equal(s.hint(), 'hint.tower'); assert.deepEqual(types(s.trigger('tower_top')), ['say']); assert.equal(s.hint(), 'hint.tower.breaker'); assert.deepEqual(s.trigger('tower_top'), []);
  assert.deepEqual(s.act('hatch', 'hatch').map((e) => e.key), ['hatch.needPower'], 'the hatch needs power off');
  assert.deepEqual(types(s.act('breaker', 'breaker')), ['breaker', 'say']); assert.equal(s.hint(), 'hint.tower.hatch'); assert.deepEqual(types(s.act('breaker', 'breaker')), ['say']);
  assert.deepEqual(types(s.act('hatch', 'hatch')), ['finale']); assert.equal(s.flags.hatchOpen, true);
  assert.deepEqual(s.gust().map((e) => e.key), ['dot.gust']); assert.deepEqual(s.gust().map((e) => e.key), ['dot.gust2']);
  const ev = s.finish(); assert.ok(ev.some((e) => e.id === 'finished') && !ev.some((e) => e.id === 'gustless'), 'two gusts: no steady-paws'); assert.equal(s.flags.finished, true);
  const save = createSave({ persist: false }); save.write(s.snapshot(), null); const again = createStory(save.data);
  assert.equal(again.stats.gusts, 2); assert.equal(again.stats.finished, 1); assert.ok(again.unlocks.includes('finished')); assert.deepEqual(again.check(), [], 'nothing is awarded twice after a reload');
});

test('the undercroft exit leads to the tower, and counters tick for naps, knocks and being caught', () => {
  const u = createStory({ chapter: 'undercroft', flags: { valve1: true } }); u.trigger('chase2'); const end = u.trigger('exit'); assert.equal(end.find((e) => e.type === 'chapter').to, 'tower');
  const s = createStory({ chapter: 'rooftop', flags: { dotAwake: true } }); s.act('nap', 'nap1'); s.act('knock', 'pot1'); s.retry();
  assert.deepEqual([s.stats.naps, s.stats.knocks, s.stats.caught], [1, 1, 1]);
  assert.deepEqual(createStory({ chapter: 'market' }).stats, STATS, 'M4 saves load with empty stats');
});
