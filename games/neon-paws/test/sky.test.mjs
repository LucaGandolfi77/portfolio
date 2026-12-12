import test from 'node:test';
import assert from 'node:assert/strict';
import { W, H, CONSTELLATIONS, SKY_IDS, backdrop, createSky, tapSky, visibleEdges, cleanFound } from '../js/sky.js';
import { WORDS, wordsOwned } from '../js/poetry.js';
import { STRINGS } from '../js/strings.js';

test('six constellations: stars inside the field and apart, edges that make sense, names and myths in both languages', () => {
  assert.equal(SKY_IDS.length, 6);
  for (const id of SKY_IDS) {
    const { stars, edges } = CONSTELLATIONS[id]; assert.ok(stars.length >= 5 && stars.length <= 9, id);
    for (const [x, y] of stars) assert.ok(x > 20 && x < W - 20 && y > 20 && y < H - 20, id);
    for (let i = 0; i < stars.length; i++) for (let j = i + 1; j < stars.length; j++) assert.ok(Math.hypot(stars[i][0] - stars[j][0], stars[i][1] - stars[j][1]) > 45, `${id} ${i}-${j} apart`);
    for (const [a, b] of edges) assert.ok(a !== b && a >= 0 && b >= 0 && a < stars.length && b < stars.length, id); const used = new Set(edges.flat()); assert.equal(used.size, stars.length, id + ' uses every star');
    for (const l of ['en', 'it']) for (const k of ['name', 'myth']) assert.ok(STRINGS[l][`sky.${id}.${k}`]?.length >= 6, `${l} ${id} ${k}`);
    assert.ok(WORDS.filter((w) => w.need === 'star:' + id).length === 2, id + ' brings two words');
  }
  for (const k of ['sky.title', 'sky.intro', 'sky.open', 'sky.help', 'sky.count', 'sky.new', 'sky.canvas']) for (const l of ['en', 'it']) assert.ok(STRINGS[l][k], `${l} ${k}`);
});
test('the backdrop is seeded and keeps clear of the target stars', () => {
  for (const id of SKY_IDS) { const a = backdrop(id), b = backdrop(id); assert.deepEqual(a, b); assert.ok(a.length > 40); for (const s of a) for (const [x, y] of CONSTELLATIONS[id].stars) assert.ok(Math.hypot(s.x - x, s.y - y) >= 34); }
  assert.notDeepEqual(backdrop('lyra'), backdrop('argo'));
});
test('tapping: the next star only, misses are harmless, lines appear as you go, done at the last star', () => {
  const s = createSky('lyra'), st = CONSTELLATIONS.lyra.stars;
  assert.equal(tapSky(s, st[1][0], st[1][1]), 'miss', 'not the next star'); assert.equal(s.misses, 1); assert.equal(s.next, 0);
  assert.equal(tapSky(s, st[0][0] + 5, st[0][1] - 5), 'hit'); assert.deepEqual(visibleEdges(s), []);
  assert.equal(tapSky(s, st[1][0], st[1][1]), 'hit'); assert.deepEqual(visibleEdges(s), [[0, 1]]);
  tapSky(s, ...st[2]); tapSky(s, ...st[3]); assert.equal(tapSky(s, ...st[4]), 'done'); assert.ok(s.done && visibleEdges(s).length === CONSTELLATIONS.lyra.edges.length);
  assert.equal(tapSky(s, ...st[0]), 'ignored'); assert.equal(createSky('nonsense').id, 'bastet');
});
test('finding constellations unlocks their poetry words, and the found list is repaired', () => {
  assert.deepEqual(cleanFound(['lyra', 'lyra', 'x', 4]), ['lyra']); assert.deepEqual(cleanFound(null), []);
  const before = wordsOwned({}), after = wordsOwned({ sky: ['lyra', 'argo'] }); assert.equal(after.length, before.length + 4); assert.ok(after.includes('song') && after.includes('sail') && !after.includes('swan'));
});
