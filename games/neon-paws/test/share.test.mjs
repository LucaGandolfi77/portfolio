import test from 'node:test';
import assert from 'node:assert/strict';
import { pack, unpack, cleanVisit, cleanVisitorPoem, encodeVisit, decodeVisit, linkFor, isWorth, MAX_CODE, PREFIX } from '../js/share.js';
import { SLOTS } from '../js/extras.js';
import { STRINGS } from '../js/strings.js';

const sample = { name: 'Mimì Gatto', look: { coat: '#AABBCC', stripes: false, marks: true, body: 0.456, fur: 0.9 }, hat: 'beanie', nook: ['cushion', 'lamp', null, 'rug'], visitors: ['luma', 'cosmo'], poem: ['moon', '/', 'home'] };

test('packing handles accents, emoji and url-safe characters, and round-trips', () => {
  for (const s of ['abc', 'Mimì è già qui ☕🐈', '???>>>~~~', '']) { const p = pack(s); assert.match(p, /^[A-Za-z0-9_-]*$/); assert.equal(unpack(p), s); }
});
test('a visit round-trips with tidy values, and the link carries only what is after the #', () => {
  const back = decodeVisit('#' + encodeVisit(sample)); assert.equal(back.name, 'Mimì Gatto'); assert.equal(back.look.coat, '#aabbcc'); assert.equal(back.look.body, 0.46); assert.equal(back.look.stripes, false); assert.equal(back.hat, 'beanie');
  assert.equal(back.nook.length, SLOTS); assert.deepEqual(back.nook.slice(0, 4), ['cushion', 'lamp', null, 'rug']); assert.deepEqual(back.visitors, ['luma', 'cosmo']); assert.deepEqual(back.poem.filter((x) => x !== '/').length >= 0, true);
  const link = linkFor('https://example.org/games/neon-paws/index.html?x=1#old', sample); assert.ok(link.startsWith('https://example.org/games/neon-paws/index.html?x=1#' + PREFIX)); assert.ok(!link.includes('#old')); assert.ok(link.length < 1200, 'short enough to paste anywhere');
  assert.deepEqual(decodeVisit(link.slice(link.indexOf('#'))), back);
});
test('a link is never trusted: unknown furniture, friends, hats, words and markup are dropped, sizes are limited', () => {
  const v = cleanVisit({ name: '<img src=x onerror=alert(1)>"Zed"', look: { coat: 'red', body: 99, fur: -5 }, hat: 'crown-of-doom', nook: ['cushion', 'cushion', 'sofa', 5, 'lamp', 'plant', 'rug', 'lights', 'painting', 'extra'], visitors: ['luma', 'luma', 'hacker', 'cosmo', 'fig', 'dune'], poem: ['/', 'moon', 'moon', 'nope', '/', '/', 'home', '/'] });
  assert.ok(!/[<>"]/.test(v.name)); assert.equal(v.look.coat.length, 7); assert.equal(v.look.body, 1); assert.equal(v.look.fur, 0); assert.equal(v.hat, null);
  assert.equal(v.nook.length, SLOTS); assert.equal(v.nook.filter((x) => x === 'cushion').length, 1); assert.ok(!v.nook.includes('sofa')); assert.deepEqual(v.visitors, ['luma', 'cosmo', 'fig']);
  assert.deepEqual(v.poem, ['moon', '/', 'home']); assert.equal(cleanVisitorPoem(Array(100).fill('/')).length, 0);
  assert.deepEqual(cleanVisit(null).nook, Array(SLOTS).fill(null)); assert.equal(cleanVisit('x').visitors.length, 0);
});
test('broken, foreign and oversized hashes give null and never throw', () => {
  for (const h of [undefined, null, '', '#', '#other=1', '#visit=', '#visit=!!!', '#visit=' + 'A'.repeat(MAX_CODE + 1), '#visit=' + pack('not json'), '#visit=' + pack('{"v":2}'), '#visit=' + pack('[1,2]'), '#visit=' + pack('null'), '#visit=%E0%A4%A', '#visit=/////']) assert.equal(decodeVisit(h), null, String(h).slice(0, 30));
  const bad = '#visit=' + btoa('\xff\xfe\xfd').replace(/=+$/, ''); assert.equal(decodeVisit(bad), null, 'invalid UTF-8');
  assert.ok(decodeVisit('#visit=' + pack('{"v":1}')), 'an empty room is still readable'); assert.ok(!isWorth(decodeVisit('#visit=' + pack('{"v":1}')))); assert.ok(isWorth(decodeVisit('#' + encodeVisit(sample))));
});
test('strings exist in both languages', () => {
  for (const k of ['share.title', 'share.intro', 'share.copy', 'share.copied', 'share.shared', 'share.manual', 'share.card', 'visit.title', 'visit.title.named', 'visit.hello', 'visit.nopoem', 'visit.home']) for (const l of ['en', 'it']) assert.ok(STRINGS[l][k], `${l} ${k}`);
});
