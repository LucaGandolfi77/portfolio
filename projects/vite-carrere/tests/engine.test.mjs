import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SAVE_KEY = 'vite-carrere-save-v1';
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear()
  };
}

/* Load the browser IIFE scripts in one VM script so their globals see each other. */
function boot(seed = {}) {
  const localStorage = memoryStorage(seed);
  const sandbox = {
    console,
    localStorage,
    navigator: { language: 'it-IT' },
    document: { documentElement: { setAttribute() {} } },
    setInterval: () => 0,
    clearInterval: () => {},
    setTimeout,
    clearTimeout
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  const src = ['js/data.js', 'js/data.en.js', 'js/i18n.js', 'js/engine.js'].map(read).join('\n')
    + '\nglobalThis.__DATA = DATA; globalThis.__DATA_EN = DATA_EN;';
  vm.runInContext(src, sandbox, { filename: 'vite-bundle.js' });
  sandbox.Engine.init();
  return { ...sandbox, localStorage };
}

test('boots on the title screen with a clean save', () => {
  const app = boot();
  const state = app.Engine.getState();
  assert.equal(state.screen, 'title');
  assert.equal(state.unlockedChapters.join(','), '0');
  assert.equal(state.stats.minigamesCompleted, 0);
  assert.equal(state.stats.puzzleBest, 999);
});

test('migrates a partial old save and repairs corrupt data', () => {
  const partial = boot({ [SAVE_KEY]: JSON.stringify({ screen: 'map', completedChapters: [0], stats: { chaptersCompleted: 1 } }) });
  const s = partial.Engine.getState();
  assert.equal(s.screen, 'map');
  assert.equal(s.stats.chaptersCompleted, 1);
  assert.equal(s.stats.minigamesCompleted, 0, 'missing stats get defaults');
  assert.equal(s.stats.puzzleBest, 999);
  assert.equal(s.unlockedChapters.join(','), '0');

  const corrupt = boot({ [SAVE_KEY]: '{not json' });
  assert.equal(corrupt.Engine.getState().screen, 'title');
  assert.equal(corrupt.Engine.getState().completedChapters.length, 0);
});

test('locks chapters until the previous one is completed', () => {
  const app = boot();
  app.Engine.openChapter(3);
  assert.equal(app.Engine.getState().currentChapter, -1);
  app.Engine.openChapter(0);
  assert.equal(app.Engine.getState().currentChapter, 0);
  assert.equal(app.Engine.getState().screen, 'chapter');
});

test('narrative advances and can be skipped', () => {
  const app = boot();
  const total = app.__DATA.CHAPTERS[0].narrative.length;
  app.Engine.openChapter(0);
  for (let i = 1; i < total; i++) {
    assert.equal(app.Engine.advanceNarrative(), true);
  }
  assert.equal(app.Engine.advanceNarrative(), false);
  assert.equal(app.Engine.getState().narrativeDone, true);

  app.Engine.openChapter(0);
  app.Engine.skipNarrative();
  assert.equal(app.Engine.getState().narrativeIndex, total - 1);
  assert.equal(app.Engine.getState().narrativeDone, true);
});

test('a completed minigame unlocks the next chapter, keeps the quote and tracks stats', () => {
  const app = boot();
  app.Engine.openChapter(0);
  app.Engine.completeMinigame({ moves: 12 });
  const s = app.Engine.getState();
  assert.ok(s.unlockedChapters.includes(1));
  assert.ok(s.completedChapters.includes(0));
  assert.ok(s.collectedQuotes.includes('kotelnitch'));
  assert.equal(s.stats.minigamesCompleted, 1);
  assert.equal(s.stats.puzzleBest, 12);
  assert.equal(s.minigameResults.kotelnitch.moves, 12);
});

test('skipping counts as a skip and blocks the no-skip achievement', () => {
  const app = boot();
  app.Engine.openChapter(0);
  app.Engine.completeMinigame({ skipped: true });
  const s = app.Engine.getState();
  assert.equal(s.stats.minigamesSkipped, 1);
  assert.ok(!s.achievements.includes('no_skip'));
});

test('finishing every chapter earns the finale and all-chapter achievements', () => {
  const app = boot();
  for (let i = 0; i < 8; i++) {
    app.Engine.openChapter(i);
    app.Engine.completeMinigame(i === 0 ? { moves: 12 } : { found: 5 });
  }
  let s = app.Engine.getState();
  assert.equal(s.completedChapters.length, 8);
  assert.ok(s.achievements.includes('all_chapters'));
  assert.ok(s.achievements.includes('all_quotes'));
  assert.ok(s.achievements.includes('puzzle_pro'));

  app.Engine.showFinale();
  s = app.Engine.getState();
  assert.equal(s.screen, 'finale');
  assert.ok(s.achievements.includes('finale'));
});

test('achievement titles are localised in both languages', () => {
  const app = boot();
  const it = app.Engine.getAchievements();
  assert.equal(it.length, 15);
  app.I18n.set('en');
  const en = app.Engine.getAchievements();
  assert.equal(en[0].title, 'First Chapter');
  assert.equal(it[0].title, 'Primo Capitolo');
});

test('reset returns to a fresh title state', () => {
  const app = boot();
  app.Engine.openChapter(0);
  app.Engine.completeMinigame({ moves: 12 });
  app.Engine.reset();
  const s = app.Engine.getState();
  assert.equal(s.screen, 'title');
  assert.equal(s.completedChapters.length, 0);
  assert.equal(s.stats.minigamesCompleted, 0);
});

test('Italian and English chapter data stay aligned', () => {
  const app = boot();
  const it = app.__DATA, en = app.__DATA_EN;
  assert.equal(it.CHAPTERS.length, 8);
  assert.equal(en.CHAPTERS.length, 8);
  assert.equal(it.FINALE.lines.length, en.FINALE.lines.length);
  assert.ok(it.GENTLE_WORDS.length && en.GENTLE_WORDS.length);
  it.CHAPTERS.forEach((c, i) => {
    const e = en.CHAPTERS[i];
    assert.equal(e.id, c.id);
    assert.equal(e.narrative.length, c.narrative.length, 'narrative length ' + c.id);
    assert.equal(e.minigame.type, c.minigame.type, 'minigame type ' + c.id);
    assert.ok(c.quote.text && c.quote.source, 'quote ' + c.id);
    assert.ok(e.quote.text && e.quote.source, 'quote en ' + c.id);
    if (c.minigame.fragments) assert.equal(e.minigame.fragments.length, c.minigame.fragments.length);
    if (c.minigame.cards) assert.equal(e.minigame.cards.length, c.minigame.cards.length);
    if (c.minigame.testimonies) assert.equal(e.minigame.testimonies.length, c.minigame.testimonies.length);
  });
});

test('chapter emblems and the hero image exist and are precached', () => {
  const app = boot();
  const sw = read('sw.js');
  assert.ok(fs.existsSync(path.join(ROOT, 'assets', 'hero-book.webp')));
  assert.ok(sw.includes('assets/hero-book.webp'));
  for (const c of app.__DATA.CHAPTERS) {
    assert.ok(fs.existsSync(path.join(ROOT, 'assets', `emblem-${c.id}.webp`)), c.id);
    assert.ok(sw.includes(`emblem-${c.id}.webp`), 'sw ' + c.id);
  }
  ['js/data.en.js', 'js/i18n.js'].forEach((f) => assert.ok(sw.includes(f), f + ' precached'));
});
