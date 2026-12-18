import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function loadGame() {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(
    read('js/data.js') + '\n;globalThis.__DATA = { SEASONS, FLOWERS, LETTERS, STORY_PATH, CHAPTERS, QUESTIONS, PURR_LEVELS, SKY_CONSTELLATIONS, CALENDAR_FLOWERS, MINIGAME_INFO, FAQ, ONBOARDING, CITATION_NOTE };',
    sandbox,
  );
  return sandbox;
}

const sandbox = loadGame();
const D = sandbox.__DATA;

test('the garden has four seasons and twenty flowers, five per season', () => {
  assert.equal(D.SEASONS.length, 4);
  assert.equal(D.FLOWERS.length, 20);
  assert.equal(D.SEASONS.map(s => s.id).join(','), 'primavera,estate,autunno,inverno');
  const bySeason = Object.fromEntries(D.SEASONS.map(s => [s.id, 0]));
  for (const f of D.FLOWERS) bySeason[f.season]++;
  assert.equal(JSON.stringify(bySeason), JSON.stringify({ primavera: 5, estate: 5, autunno: 5, inverno: 5 }));
  const winter = D.FLOWERS.filter(f => f.season === 'inverno').map(f => f.id);
  assert.equal(JSON.stringify(winter), JSON.stringify(['leopardi', 'einstein', 'godel', 'turing', 'lorenz']));
});

test('flower ids, names, cats and minigames are unique and complete', () => {
  const ids = D.FLOWERS.map(f => f.id);
  const names = D.FLOWERS.map(f => f.name);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(names).size, names.length);
  assert.equal(new Set(D.FLOWERS.map(f => f.cat)).size, 20);
  assert.equal(new Set(D.FLOWERS.map(f => f.minigame)).size, 20);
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
  assert.ok(/Gödel/.test(D.FLOWERS.find(f => f.id === 'godel').name));
  assert.ok(/Turing/.test(D.FLOWERS.find(f => f.id === 'turing').name));
});

test('letters, story path and chapters agree', () => {
  assert.deepEqual(Object.keys(D.LETTERS), ['prologo', 'primavera', 'estate', 'autunno', 'inverno', 'finale']);
  for (const l of Object.values(D.LETTERS)) {
    assert.ok(l.text && l.from && l.emoji, 'letter field missing');
  }
  assert.match(D.LETTERS.finale.postscript, /busta/);
  assert.match(D.LETTERS.finale.postscript, /Gatta/);
  assert.equal(D.STORY_PATH.length, 26);
  const flowerIds = new Set(D.FLOWERS.map(f => f.id));
  const letterKeys = new Set(Object.keys(D.LETTERS));
  for (const step of D.STORY_PATH) {
    if (step.type === 'flower') assert.ok(flowerIds.has(step.id), `unknown flower ${step.id}`);
    else assert.ok(letterKeys.has(step.key), `unknown letter ${step.key}`);
  }
  const pathIds = D.STORY_PATH.filter(s => s.type === 'flower').map(s => s.id);
  assert.equal(pathIds.length, 20);
  for (const id of ['godel', 'turing']) assert.ok(pathIds.includes(id), `story path missing ${id}`);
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

test('the sky has seven constellations and twelve thought stars', () => {
  const keys = Object.keys(D.SKY_CONSTELLATIONS);
  assert.equal(keys.length, 7);
  for (const key of keys) {
    const c = D.SKY_CONSTELLATIONS[key];
    assert.ok(c.pts.length >= 5, `${key}: points`);
    assert.ok(['season', 'goal'].includes(c.kind), `${key}: kind`);
  }
  assert.equal(D.SKY_CONSTELLATIONS.pensieri.pts.length, D.QUESTIONS.length);
  assert.equal(D.QUESTIONS.length, 12);
});

test('FAQ, questions and onboarding are populated', () => {
  assert.equal(D.FAQ.length, 14);
  assert.match(D.FAQ[12].q, /Gödel/);
  assert.match(D.FAQ[13].q, /Turing/);
  assert.equal(D.QUESTIONS.length, 12);
  assert.equal(D.PURR_LEVELS.length, 5);
  assert.ok(D.ONBOARDING.text.includes('minigioco'));
  assert.match(D.CITATION_NOTE.text, /Besso/);
  assert.match(D.CITATION_NOTE.text, /Dickinson/);
  assert.ok(D.QUESTIONS.some(q => /dimostrare/.test(q.q)));
  assert.ok(D.QUESTIONS.some(q => /calcolare/.test(q.q)));
});

test('the English overlay mirrors every Italian structure and restores cleanly', () => {
  const box = loadGame();
  vm.runInContext(read('js/data-en.js'), box);
  vm.runInContext(read('js/i18n.js'), box);
  const get = expr => vm.runInContext(expr, box);
  const itSnapshot = get('JSON.stringify({ SEASONS, FLOWERS, LETTERS, ONBOARDING, CITATION_NOTE, CHAPTERS, QUESTIONS, PURR_LEVELS, SKY_CONSTELLATIONS, CALENDAR_FLOWERS, MINIGAME_INFO, FAQ })');

  const overlay = box.window.DATA_EN;
  assert.ok(overlay, 'window.DATA_EN missing');
  assert.equal(overlay.SEASONS.length, 4);
  assert.equal(overlay.FLOWERS.length, 20);
  for (let i = 0; i < 20; i++) {
    const src = get(`FLOWERS[${i}]`);
    const en = overlay.FLOWERS[i];
    for (const key of ['name', 'cat', 'concept', 'formula', 'quote', 'quoteSource', 'practical', 'philosophy', 'deep', 'closing', 'seed']) {
      assert.ok(typeof en[key] === 'string' && en[key].trim().length > 0, `FLOWERS[${i}].${key} missing`);
    }
    assert.equal(en.beats.length, src.beats.length, `FLOWERS[${i}] beat count`);
    for (const b of en.beats) assert.ok(typeof b.text === 'string' && b.text.trim().length > 20, `FLOWERS[${i}] beat text`);
  }
  assert.deepEqual(Object.keys(overlay.LETTERS), ['prologo', 'primavera', 'estate', 'autunno', 'inverno', 'finale']);
  for (const key of Object.keys(overlay.LETTERS)) {
    for (const field of ['from', 'place', 'text']) assert.ok(overlay.LETTERS[key][field], `LETTERS.${key}.${field}`);
  }
  assert.ok(overlay.LETTERS.finale.postscript);
  assert.ok(overlay.ONBOARDING.from && overlay.ONBOARDING.text);
  assert.ok(overlay.CITATION_NOTE.title && overlay.CITATION_NOTE.text);
  assert.equal(overlay.CHAPTERS.length, 6);
  assert.equal(overlay.QUESTIONS.length, 12);
  assert.equal(overlay.PURR_LEVELS.length, 5);
  assert.deepEqual(Object.keys(overlay.SKY_CONSTELLATIONS), ['primavera', 'estate', 'autunno', 'inverno', 'gatta', 'lettere', 'pensieri']);
  for (const key of Object.keys(overlay.SKY_CONSTELLATIONS)) {
    assert.ok(overlay.SKY_CONSTELLATIONS[key].name && overlay.SKY_CONSTELLATIONS[key].short, `sky ${key}`);
  }
  assert.equal(overlay.CALENDAR_FLOWERS.length, 12);
  for (const f of overlay.CALENDAR_FLOWERS) {
    for (const key of ['name', 'blurb', 'quote', 'quoteSource', 'q', 'expl']) assert.ok(f[key], `calendar ${key}`);
    assert.equal(f.opts.length, 3);
  }
  assert.deepEqual(Object.keys(overlay.MINIGAME_INFO).sort(), Object.keys(get('MINIGAME_INFO')).sort());
  for (const [id, info] of Object.entries(overlay.MINIGAME_INFO)) {
    assert.ok(info.title && info.sub, `minigame ${id}`);
  }
  assert.equal(overlay.FAQ.length, 14);
  for (const f of overlay.FAQ) assert.ok(f.q && f.a && f.ref);

  assert.equal(get('I18n.setLang("en")'), 'en');
  assert.match(get('FLOWERS.find(f => f.id === "godel").name'), /Gödel/);
  assert.match(get('FLOWERS.find(f => f.id === "turing").name'), /Turing/);
  assert.match(get('LETTERS.prologo.text'), /Garden of the Universe|garden/i);
  assert.notEqual(get('FLOWERS[0].name'), 'Il Girasole di Fibonacci');
  assert.ok(get('FLOWERS[0].beats.every(b => !/[àèéìòù]|«/.test(b.text))'));
  assert.equal(get('QUESTIONS.length'), 12);
  assert.equal(get('CALENDAR_FLOWERS[0].opts.length'), 3);
  assert.equal(get('MINIGAME_INFO.incompletezza.title').length > 3, true);
  assert.ok(get('Object.keys(MINIGAME_INFO).length') === 20);

  assert.equal(get('I18n.setLang("it")'), 'it');
  assert.equal(get('JSON.stringify({ SEASONS, FLOWERS, LETTERS, ONBOARDING, CITATION_NOTE, CHAPTERS, QUESTIONS, PURR_LEVELS, SKY_CONSTELLATIONS, CALENDAR_FLOWERS, MINIGAME_INFO, FAQ })'), itSnapshot);
  assert.equal(get('LETTERS.prologo.text === ' + JSON.stringify(D.LETTERS.prologo.text)), true);
  assert.equal(get('I18n.L("ciao", "hello")'), 'ciao');
  assert.equal(get('(I18n.setLang("en"), I18n.L("ciao", "hello"))'), 'hello');
});
