import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(ROOT, 'js/data.js'), 'utf8');
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(
  source + '\n;globalThis.__DATA = { SEASONS, FLOWERS, LETTERS, STORY_PATH, CHAPTERS, QUESTIONS, PURR_LEVELS, SKY_CONSTELLATIONS, CALENDAR_FLOWERS, MINIGAME_INFO, FAQ, ONBOARDING, CITATION_NOTE };',
  sandbox,
);
const D = sandbox.__DATA;

test('the garden has four seasons and eighteen flowers', () => {
  assert.equal(D.SEASONS.length, 4);
  assert.equal(D.FLOWERS.length, 18);
  assert.equal(D.SEASONS.map(s => s.id).join(','), 'primavera,estate,autunno,inverno');
  const bySeason = Object.fromEntries(D.SEASONS.map(s => [s.id, 0]));
  for (const f of D.FLOWERS) bySeason[f.season]++;
  assert.equal(JSON.stringify(bySeason), JSON.stringify({ primavera: 5, estate: 5, autunno: 5, inverno: 3 }));
});

test('flower ids, names and minigames are unique and complete', () => {
  const ids = D.FLOWERS.map(f => f.id);
  const names = D.FLOWERS.map(f => f.name);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(names).size, names.length);
  assert.equal(new Set(D.FLOWERS.map(f => f.minigame)).size, 18);
  for (const f of D.FLOWERS) {
    assert.ok(f.cat && f.catEmoji, `${f.id}: cat missing`);
    assert.ok(f.concept && f.formula && f.quote && f.quoteSource, `${f.id}: concept data missing`);
    assert.ok(['verified', 'attributed', 'paraphrase'].includes(f.quoteKind), `${f.id}: quoteKind invalid`);
    assert.ok(f.practical && f.philosophy && f.deep, `${f.id}: editorial fields missing`);
    assert.ok(Array.isArray(f.beats) && f.beats.length >= 2 && f.beats.length <= 4, `${f.id}: beats`);
    for (const b of f.beats) {
      assert.ok(b.text && b.text.length > 20, `${f.id}: empty beat`);
      assert.ok(['narrator', 'cat'].includes(b.who), `${f.id}: beat who`);
      assert.ok(b.mood, `${f.id}: beat mood`);
    }
    assert.ok(f.closing && f.seed, `${f.id}: closing/seed missing`);
    assert.ok(D.MINIGAME_INFO[f.minigame], `${f.id}: minigame info missing`);
  }
});

test('letters, story path and chapters agree', () => {
  assert.deepEqual(Object.keys(D.LETTERS), ['prologo', 'primavera', 'estate', 'autunno', 'inverno', 'finale']);
  for (const l of Object.values(D.LETTERS)) {
    assert.ok(l.text && l.from && l.emoji, 'letter field missing');
  }
  assert.match(D.LETTERS.finale.postscript, /busta/);
  assert.match(D.LETTERS.finale.postscript, /Gatta/);
  assert.equal(D.STORY_PATH.length, 24);
  const flowerIds = new Set(D.FLOWERS.map(f => f.id));
  const letterKeys = new Set(Object.keys(D.LETTERS));
  for (const step of D.STORY_PATH) {
    if (step.type === 'flower') assert.ok(flowerIds.has(step.id), `unknown flower ${step.id}`);
    else assert.ok(letterKeys.has(step.key), `unknown letter ${step.key}`);
  }
  assert.equal(D.CHAPTERS.length, 6);
  for (const ch of D.CHAPTERS) assert.ok(letterKeys.has(ch.letter), `chapter letter ${ch.letter}`);
});

test('calendar flowers are twelve valid monthly quizzes', () => {
  assert.equal(D.CALENDAR_FLOWERS.length, 12);
  assert.deepEqual([...new Set(D.CALENDAR_FLOWERS.map(f => f.month))].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.equal(new Set(D.CALENDAR_FLOWERS.map(f => f.name)).size, 12);
  for (const f of D.CALENDAR_FLOWERS) {
    assert.ok(f.day >= 1 && f.day <= 31, `${f.id}: day`);
    assert.equal(f.opts.length, 3, `${f.id}: options`);
    assert.ok(f.correct >= 0 && f.correct < 3, `${f.id}: correct`);
    assert.ok(f.q && f.expl && f.quote && f.quoteSource, `${f.id}: quiz missing`);
  }
});

test('the sky has seven constellations', () => {
  const keys = Object.keys(D.SKY_CONSTELLATIONS);
  assert.equal(keys.length, 7);
  for (const key of keys) {
    const c = D.SKY_CONSTELLATIONS[key];
    assert.ok(c.pts.length >= 5, `${key}: points`);
    assert.ok(['season', 'goal'].includes(c.kind), `${key}: kind`);
  }
});

test('FAQ, questions and onboarding are populated', () => {
  assert.ok(D.FAQ.length >= 10);
  assert.equal(D.QUESTIONS.length, 8);
  assert.equal(D.PURR_LEVELS.length, 5);
  assert.ok(D.ONBOARDING.text.includes('minigioco'));
  assert.match(D.CITATION_NOTE.text, /Besso/);
  assert.match(D.CITATION_NOTE.text, /Dickinson/);
});
