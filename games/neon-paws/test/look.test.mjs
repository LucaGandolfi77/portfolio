import test from 'node:test';
import assert from 'node:assert/strict';
import { COATS, DEFAULT_LOOK, normalizeLook, deriveColors, morphWeights, randomLook, bodyWord, furWord } from '../js/look.js';
import { STRINGS } from '../js/strings.js';

test('normalizeLook repairs anything: junk, missing keys, out-of-range numbers, bad colours', () => {
  assert.deepEqual(normalizeLook(null), DEFAULT_LOOK); assert.deepEqual(normalizeLook('x'), DEFAULT_LOOK); assert.deepEqual(normalizeLook({}), DEFAULT_LOOK);
  const l = normalizeLook({ coat: '#ABCDEF', body: 9, fur: -3, stripes: 0, marks: 'yes' });
  assert.equal(l.coat, '#abcdef'); assert.equal(l.body, 1); assert.equal(l.fur, 0); assert.equal(l.stripes, false); assert.equal(l.marks, true);
  assert.equal(normalizeLook({ coat: 'red' }).coat, DEFAULT_LOOK.coat); assert.equal(normalizeLook({ body: NaN }).body, 0); assert.equal(normalizeLook({ coat: '#fff' }).coat, DEFAULT_LOOK.coat);
  assert.deepEqual(normalizeLook(normalizeLook({ coat: '#123456', body: 0.3 })), normalizeLook({ coat: '#123456', body: 0.3 }), 'idempotent');
});
test('every coat is a valid colour with a deeper stripe colour and a lighter marking colour', () => {
  const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return 0.299 * r + 0.587 * g + 0.114 * b; };
  assert.equal(COATS.length, 8); assert.equal(new Set(COATS.map((c) => c.hex)).size, 8);
  for (const c of COATS) {
    assert.match(c.hex, /^#[0-9a-f]{6}$/); const d = deriveColors(c.hex);
    assert.match(d.stripe, /^#[0-9a-f]{6}$/); assert.match(d.trim, /^#[0-9a-f]{6}$/);
    assert.ok(lum(d.stripe) < lum(c.hex), c.id + ': stripes are deeper'); assert.ok(lum(d.trim) > lum(c.hex), c.id + ': markings are lighter');
  }
  assert.ok(COATS.some((c) => c.hex === DEFAULT_LOOK.coat));
});
test('morph weights: body slides between Slim and Chonk, fur drives Fluff', () => {
  assert.deepEqual(morphWeights({ body: 0, fur: 0 }), { Slim: 0, Chonk: 0, Fluff: 0 });
  assert.deepEqual(morphWeights({ body: -0.5, fur: 1 }), { Slim: 0.5, Chonk: 0, Fluff: 1 });
  assert.deepEqual(morphWeights({ body: 1, fur: 0.25 }), { Slim: 0, Chonk: 1, Fluff: 0.25 });
  for (let i = 0; i < 50; i++) { const w = morphWeights(randomLook()); assert.ok(w.Slim === 0 || w.Chonk === 0, 'never both'); for (const v of Object.values(w)) assert.ok(v >= 0 && v <= 1); }
});
test('randomLook is always valid, varied, and uses the injected random source', () => {
  const seen = new Set(); for (let i = 0; i < 40; i++) { const l = randomLook(); assert.deepEqual(l, normalizeLook(l)); seen.add(l.coat + l.body + l.fur); }
  assert.ok(seen.size > 20);
  const mk = () => { let n = 0; return () => [0.1, 0.5, 0.5, 0.5, 0.5, 0.9][n++ % 6]; };
  assert.deepEqual(randomLook(mk()), randomLook(mk()));
});
test('the words under the sliders cover the whole range and exist in both languages', () => {
  const bodies = new Set([-1, -0.7, -0.4, 0, 0.4, 0.8, 1].map(bodyWord)), furs = new Set([0, 0.4, 1].map(furWord));
  assert.equal(bodies.size, 5); assert.equal(furs.size, 3);
  for (const lang of ['en', 'it']) {
    for (const w of bodies) assert.ok(STRINGS[lang]['body.' + w], `${lang} body.${w}`);
    for (const w of furs) assert.ok(STRINGS[lang]['fur.' + w], `${lang} fur.${w}`);
    for (const c of COATS) assert.ok(STRINGS[lang]['coat.' + c.id], `${lang} coat.${c.id}`);
    for (const k of ['closet', 'closet.title', 'closet.coat', 'closet.body', 'closet.fur', 'closet.slim', 'closet.chubby', 'closet.short', 'closet.long', 'closet.stripes', 'closet.marks', 'closet.random', 'closet.reset', 'closet.done', 'closet.custom', 'closet.preview']) assert.ok(STRINGS[lang][k], `${lang} ${k}`);
  }
});
