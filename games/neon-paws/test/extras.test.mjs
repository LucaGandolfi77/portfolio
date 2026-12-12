import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeName, NAME_MAX, HATS, hatsOwned, cleanHat, FURNITURE, SLOTS, furnitureOwned, cleanNook, placeFurniture, removeFurniture, visitors, diaryPages, DIARY_KEYS } from '../js/extras.js';
import { frameSpec, inner, stickerAt, FRAME_IDS, STICKER_IDS, GLYPH, MAX_STICKERS, stamp } from '../js/photo.js';
import { STRINGS } from '../js/strings.js';

const fresh = { chapter: 'rooftop', flags: {}, favours: {}, collars: [], memories: [], dreams: [], conf: [], friends: {} };
const late = { chapter: 'cafe', flags: { finished: true }, favours: { musicbox: 'done', jukebox: 'done', mural: 'done' }, collars: ['violet', 'mint', 'gold'], memories: [1], dreams: ['rooftop', 'alley', 'market', 'cafe'], conf: [1, 2, 3], friends: { luma: 25, cosmo: 12, fig: 3 }, case: { solved: true }, riddles: 12 };

test('names are tidy and short', () => {
  assert.equal(sanitizeName('  Mimi   Gatto  '), 'Mimi Gatto'); assert.equal(sanitizeName('<b>"x"</b>&'), 'bx/b'); assert.equal(sanitizeName(null), ''); assert.equal(sanitizeName('a'.repeat(40)).length, NAME_MAX); assert.equal(sanitizeName('x\u0000y\n'), 'xy');
});
test('hats unlock with play, never more than are real, and a hat you do not own is removed', () => {
  assert.deepEqual(hatsOwned(fresh), ['beanie']); assert.equal(hatsOwned(late).length, Object.keys(HATS).length); assert.equal(cleanHat('crown', fresh), null); assert.equal(cleanHat('crown', late), 'crown'); assert.equal(cleanHat('nope', late), null); assert.equal(cleanHat(null, late), null);
  for (const h of Object.keys(HATS)) for (const l of ['en', 'it']) assert.ok(STRINGS[l]['hat.' + h], `${l} hat.${h}`);
});
test('furniture: only what you own, no repeats, at most eight, order kept', () => {
  assert.deepEqual(furnitureOwned(fresh, {}), ['cushion']); const all = furnitureOwned(late, { games: { fireflies: 1, fishing: 2, piano: 1, yarn: 1 }, picks: 3 }); assert.equal(all.length, Object.keys(FURNITURE).length);
  assert.deepEqual(cleanNook(['lamp', 'cushion', 'cushion', 'ghost', 5], late, {}), ['lamp', 'cushion', null, null, null, null, null, null]);
  assert.equal(cleanNook('x', fresh, {}).length, SLOTS); assert.deepEqual(cleanNook(null, fresh, {}), Array(SLOTS).fill(null));
  let p = []; for (const f of all) p = placeFurniture(p, f, late, { games: { fireflies: 1, fishing: 1, piano: 1, yarn: 1 }, picks: 3 }); assert.equal(p.filter(Boolean).length, SLOTS);
  assert.deepEqual(placeFurniture(['cushion'], 'cushion', late, {}), ['cushion', ...Array(SLOTS - 1).fill(null)]); assert.deepEqual(placeFurniture([], 'jar', late, {}), Array(SLOTS).fill(null));
  assert.deepEqual(removeFurniture(['lamp', 'cushion'], 'lamp', late, {}).slice(0, 2), [null, 'cushion']);
  for (const f of Object.keys(FURNITURE)) for (const l of ['en', 'it']) assert.ok(STRINGS[l]['furn.' + f], `${l} furn.${f}`);
});
test('visitors are the three-heart friends, closest first, at most three', () => {
  assert.deepEqual(visitors(late), ['luma']); assert.deepEqual(visitors({ friends: { a: 30, b: 40, c: 21, d: 25 } }), ['b', 'a', 'd']); assert.deepEqual(visitors(null), []);
});
test('Dot keeps a page for each dream and each handful of confidences', () => {
  assert.deepEqual(diaryPages(fresh), []); assert.deepEqual(diaryPages(late), ['diary.rooftop', 'diary.alley', 'diary.market', 'diary.cafe', 'diary.conf1', 'diary.conf3']);
  for (const k of DIARY_KEYS) for (const l of ['en', 'it']) assert.ok(STRINGS[l][k] && STRINGS[l][k].length < 220, `${l} ${k}`);
  assert.equal(STRINGS.en['journal.diary'] && STRINGS.it['journal.diary'] ? 1 : 0, 1);
});
test('photo frames and stickers', () => {
  assert.deepEqual(FRAME_IDS, ['none', 'polaroid', 'hearts', 'stars', 'film']); assert.equal(frameSpec('none').top, 0); assert.equal(frameSpec('nope').top, 0);
  const i = inner('polaroid', 1000, 600); assert.ok(i.x > 0 && i.w < 1000 && i.h < 600 && i.h > 300); assert.deepEqual(inner('none', 1000, 600), { x: 0, y: 0, w: 1000, h: 600 });
  assert.equal(inner('film', 1000, 600).x, 0);
  let l = []; l = stickerAt(l, 'heart', 0.5, 0.5); l = stickerAt(l, 'star', -4, 9); assert.deepEqual(l[1], { k: 'star', x: 0.03, y: 0.97 }); assert.equal(stickerAt(l, 'nope', 0.5, 0.5).length, 2);
  for (let k = 0; k < 40; k++) l = stickerAt(l, 'note', 0.5, 0.5); assert.equal(l.length, MAX_STICKERS);
  for (const s of STICKER_IDS) { assert.ok(GLYPH[s]); for (const lang of ['en', 'it']) assert.ok(STRINGS[lang]['sticker.' + s]); }
  for (const f of FRAME_IDS) for (const lang of ['en', 'it']) assert.ok(STRINGS[lang]['frame.' + f]); assert.match(stamp(new Date(2026, 0, 5)), /^2026-01-05$/);
});
