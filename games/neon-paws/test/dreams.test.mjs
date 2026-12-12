import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DREAMS, DREAM_IDS, COLLECTIBLE, dreamForNap, beatsOf, credit, createSequence, readTime, TYPE_CPS, allBookKeys, CONFIDENCE, confKey, seenCount } from '../js/dreams.js';
import { art, SCENE_IDS, focus } from '../js/dreamart.js';
import { createStory } from '../js/story.js';
import { NPCS } from '../js/dialogue.js';
import { STRINGS } from '../js/strings.js';
import { DEFS, profileOf, evaluate } from '../js/achievements.js';
import { COATS } from '../js/look.js';

const CHAPTERS = ['rooftop', 'alley', 'market', 'undercroft', 'tower', 'garden', 'cafe'];

test('every chapter has exactly one nap dream, plus a prologue and a goodnight', () => {
  for (const c of CHAPTERS) assert.ok(dreamForNap(c), c); assert.equal(dreamForNap('nowhere'), null); assert.equal(DREAMS.filter((d) => d.when === 'nap').length, CHAPTERS.length);
  assert.equal(new Set(DREAM_IDS).size, DREAM_IDS.length); assert.deepEqual(COLLECTIBLE.sort(), [...CHAPTERS, 'epilogue'].sort());
  assert.equal(DREAMS.find((d) => d.when === 'start').id, 'prologue'); assert.equal(DREAMS.find((d) => d.when === 'end').id, 'epilogue');
});
test('each dream tells three beats and (if it borrows a book) ends on a quote card with its credit', () => {
  for (const d of DREAMS) { const b = beatsOf(d.id); assert.deepEqual(b.slice(0, 3).map((x) => x.kind), ['told', 'told', 'told']); assert.equal(b.length, d.work ? 4 : 3, d.id); if (d.work) { assert.equal(b[3].kind, 'quote'); assert.ok(b[3].credit.includes(d.work.author) && b[3].credit.includes(String(d.work.year))); } }
  assert.equal(credit('rooftop'), 'Giacomo Leopardi, L’infinito (1819)'); assert.equal(credit('prologue'), ''); assert.deepEqual(beatsOf('nope'), []);
});
test('the books are old ones: every work is from before 1925 (public domain), with an author and a year', () => {
  for (const d of DREAMS.filter((x) => x.work)) { assert.ok(d.work.title && d.work.author); assert.ok(d.work.year < 1925, d.id); }
});
test('every dream and confidence text exists in English and Italian, and fits on the card', () => {
  for (const k of allBookKeys()) for (const l of ['en', 'it']) { const v = STRINGS[l][k]; assert.ok(typeof v === 'string' && v.length > 3, `${l} ${k}`); }
  for (const l of ['en', 'it']) {
    for (const d of DREAMS) { for (const b of beatsOf(d.id)) { const v = STRINGS[l][b.key]; assert.ok(v.length <= (b.kind === 'quote' ? 260 : 150), `${l} ${b.key} ${v.length}`); } assert.ok(STRINGS[l][`dream.${d.id}.title`].length <= 40); }
    for (const n of CONFIDENCE) assert.ok(STRINGS[l][confKey(n)].length <= 190, `${l} ${n}`);
    for (const k of ['book.dream', 'book.prologue', 'book.goodnight', 'book.skip', 'book.replay', 'book.locked', 'book.lockhint', 'book.lockend', 'journal.library', 'ach.reader', 'ach.reader.d', 'ach.library', 'ach.library.d', 'ach.confidant', 'ach.confidant.d']) assert.ok(STRINGS[l][k], `${l} ${k}`);
  }
  assert.deepEqual(CONFIDENCE, Object.keys(NPCS));                                                // every Tinker has one
  assert.ok(STRINGS.it['dream.alley.orig'] !== STRINGS.it['dream.alley.quote']);                    // the Italian card shows Carroll's own English underneath
});
test('every scene is drawn, well formed, with four cameras and only beats 1 to 4', () => {
  assert.deepEqual([...SCENE_IDS].sort(), [...DREAM_IDS].sort());
  for (const id of SCENE_IDS) {
    const a = art(id); assert.equal(a.cams.length, 4, id); assert.ok(a.svg.startsWith('<svg') && a.svg.endsWith('</svg>'));
    assert.ok(!/NaN|undefined|null|\[object/.test(a.svg), id + ' has a bad number');
    const stack = []; for (const m of a.svg.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) { const [, close, tag, , self] = m; if (self) continue; if (close) assert.equal(stack.pop(), tag, `${id} closes ${tag}`); else stack.push(tag); } assert.deepEqual(stack, [], id);
    for (const m of a.svg.matchAll(/data-b="([^"]+)"/g)) for (const n of m[1].split(' ')) assert.ok(['1', '2', '3', '4'].includes(n), id + ' beat ' + n);
    for (const c of a.cams) { assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y) && c.s >= 0.95 && c.s <= 3.8, `${id} ${JSON.stringify(c)}`); }
    assert.ok(a.svg.includes('class="cam"'));
  }
  assert.equal(art('nope').svg, ''); assert.deepEqual(focus(80, 50, 2), { x: 0, y: -13, s: 2 });
});
test('Pip is drawn in the player’s own coat colours', () => {
  const c = { coat: '#123abc', stripe: '#abc123', trim: '#fedcba' }; for (const id of ['prologue', 'alley', 'market', 'garden', 'cafe', 'epilogue']) { const s = art(id, c).svg; assert.ok(s.includes('#123abc') && s.includes('#abc123'), id); }
  for (const k of COATS) assert.ok(art('rooftop', { coat: k.hex, stripe: '#000', trim: '#fff' }).svg.includes(k.hex));
});
test('the sequencer types, holds, moves on by itself, and a press first finishes the line', () => {
  const beats = beatsOf('tower'), q = createSequence(beats), text = 'x'.repeat(60); q.start(text);
  assert.ok(q.typing()); q.tick(0.5); assert.equal(Math.floor(q.typed), Math.floor(0.5 * TYPE_CPS)); assert.equal(q.ready(), false);
  assert.equal(q.press(), 'typed'); assert.equal(q.typed, 60); assert.equal(q.press(), 'next'); assert.equal(q.i, 1);
  q.start(text); q.tick(3); q.tick(readTime(text) + 0.1); assert.ok(q.ready()); assert.equal(q.next(), true); assert.equal(q.i, 2);
  q.start('hi'); assert.equal(q.press(), 'typed'); assert.equal(q.press(), 'next'); q.start('hi'); q.press(); assert.equal(q.press(), 'done'); assert.ok(q.done); assert.equal(q.tick(1).done, true);
  const s = createSequence(beats); s.start('abc'); assert.equal(s.skip(), 'done'); assert.ok(s.done);
  const inst = createSequence(beats, { instant: true }); inst.start('hello'); assert.equal(inst.typing(), false);
  assert.ok(readTime('a'.repeat(100)) > readTime('a'.repeat(10))); assert.ok(readTime('a'.repeat(1000)) <= 11); assert.ok(readTime('x', true) > readTime('x'));
});
test('a friend with three hearts tells one more thought, once; favour givers only after their favour', () => {
  const s = createStory(); assert.ok(!s.talkLines('luma').includes(confKey('luma')));
  s.purred(25, 'luma'); const l = s.talkLines('luma'); assert.equal(l[l.length - 1], 'conf.luma'); assert.equal(l.length, 3);
  const ev = s.act('talk', 'luma'); assert.ok(ev.some((e) => e.type === 'confided' && e.id === 'luma')); assert.ok(s.conf.has('luma'));
  assert.ok(!s.talkLines('luma').includes('conf.luma')); assert.ok(!s.act('talk', 'luma').some((e) => e.type === 'confided'));
  s.purred(25, 'mabel'); assert.ok(!s.talkLines('mabel').includes('conf.mabel'), 'not while her favour is open'); assert.ok(!s.act('talk', 'mabel').some((e) => e.type === 'confided'));
  s.favours.musicbox = 'done'; assert.ok(s.talkLines('mabel').includes('conf.mabel'));
  const back = createStory(JSON.parse(JSON.stringify(s.snapshot()))); assert.ok(back.conf.has('luma')); assert.ok(!back.talkLines('luma').includes('conf.luma'));
});
test('dreams are remembered, count once, and earn the reader goals', () => {
  const s = createStory(); assert.equal(s.dreamed('rooftop'), true); assert.equal(s.dreamed('rooftop'), false); s.dreamed('alley'); s.dreamed('market');
  const back = createStory(JSON.parse(JSON.stringify(s.snapshot()))); assert.deepEqual([...back.dreams].sort(), ['alley', 'market', 'rooftop']); assert.equal(seenCount([...back.dreams, 'prologue']), 3);
  const ids = DEFS.map((d) => d.id); for (const id of ['reader', 'library', 'confidant']) assert.ok(ids.includes(id));
  const prof = profileOf({ chapter: 'market', favours: {}, collars: [], memories: [], stats: {}, dreams: [...back.dreams], conf: ['a', 'b', 'c', 'd', 'e'] }); const fresh = evaluate(prof);
  assert.ok(fresh.includes('reader') && fresh.includes('confidant') && !fresh.includes('library'));
  const all = profileOf({ chapter: 'cafe', favours: {}, collars: [], memories: [], stats: {}, dreams: COLLECTIBLE, conf: [] }); assert.ok(evaluate(all).includes('library'));
});
