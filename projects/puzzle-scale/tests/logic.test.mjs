import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');

// Storage module reads localStorage when imported: provide a mock first.
const storeMap = new Map();
globalThis.localStorage = {
  getItem(key) { return storeMap.has(key) ? storeMap.get(key) : null; },
  setItem(key, value) { storeMap.set(key, String(value)); },
  removeItem(key) { storeMap.delete(key); },
  clear() { storeMap.clear(); }
};

const { generate, gridSize, sameCell, solutionMap, keyOf, SHAPE_NAMES } = await import('../js/generator.js');
const { Game } = await import('../js/engine.js');
const { seeded, dailySeed, dateKey, dailyLevel, msUntilNextDaily, formatDuration } = await import('../js/rng.js');
const {
  MODES, DIFFICULTY, STR, MAX_LEVEL, PAGE_SIZE, PAGES, RANKS, ACHIEVEMENTS, MODE_IDS, SHAPES
} = await import('../js/config.js');
const { t, getLang, setLang, initLang, applyStatic, detect } = await import('../js/i18n.js');
const save = await import('../js/save.js');
const storage = await import('../js/storage.js');

function freshProfile() {
  storeMap.clear();
  return storage.resetAll();
}

function solve(game) {
  for (const cell of game.pattern.sequence) game.tap(cell);
}

test('generatore: griglia cresce ogni 8 livelli fino a 9', () => {
  assert.equal(gridSize(1), 3);
  assert.equal(gridSize(8), 3);
  assert.equal(gridSize(9), 4);
  assert.equal(gridSize(49), 9);
  assert.equal(gridSize(MAX_LEVEL), 9);
  assert.equal(SHAPES.length, SHAPE_NAMES.length);
  assert.equal(SHAPE_NAMES.length, 6);
});

test('generatore: pattern deterministico, valido e senza celle duplicate su tutti i livelli e modalità', () => {
  const modes = ['classic', 'memory', 'speed', 'zen', 'daily'];
  const seeds = [null, 12345, dailySeed(new Date(2026, 0, 15)), 0x7fffffff];
  for (let level = 1; level <= MAX_LEVEL; level++) {
    for (const mode of modes) {
      for (const seed of seeds) {
        const p = generate(level, seed, mode);
        assert.ok(p.length >= 3, `length ${level}/${mode}/${seed}`);
        assert.ok(p.length <= p.size * p.size);
        const seen = new Set();
        for (const cell of p.sequence) {
          assert.ok(cell.r >= 0 && cell.r < p.size && cell.c >= 0 && cell.c < p.size);
          const key = cell.r + '-' + cell.c;
          assert.equal(seen.has(key), false, `duplicato ${level}/${mode}/${seed}: ${key}`);
          seen.add(key);
        }
        for (let i = 1; i < p.sequence.length; i++) {
          assert.equal(sameCell(p.sequence[i - 1], p.sequence[i]), false);
        }
        if (level === 1 && seed !== null && mode === 'classic') {
          assert.equal(p.seed, seed);
          assert.equal(p.level, 1);
        }
      }
    }
  }
  const a = generate(5, 123);
  const b = generate(5, 123);
  assert.deepEqual(a, b);
  assert.equal(generate(10, 123, 'speed').length >= generate(10, 123, 'classic').length, true);
});

test('generatore: mappa soluzione 1-based, helper e seed giornaliero', () => {
  const p = generate(3, 42);
  const map = solutionMap(p);
  assert.equal(map.get(keyOf(p.sequence[0])), 1);
  assert.equal(map.get(keyOf(p.sequence[p.length - 1])), p.length);
  assert.equal(sameCell(p.sequence[0], p.sequence[0]), true);
  assert.equal(sameCell(null, p.sequence[0]), false);

  const d1 = new Date(2026, 0, 15, 12);
  const d2 = new Date(2026, 0, 16, 12);
  assert.notEqual(dailySeed(d1), dailySeed(d2));
  assert.equal(dailySeed(d1), dailySeed(new Date(2026, 0, 15, 23, 59)));
  assert.equal(dateKey(d1), '2026-01-15');
  const lvl = dailyLevel(d1);
  assert.ok(lvl >= 1 && lvl <= 30);
  assert.notEqual(dailyLevel(d1), dailyLevel(d2));
  assert.equal((dailyLevel(d1) % 30) + 1, dailyLevel(d2));
  const remain = msUntilNextDaily(new Date(2026, 0, 15, 23, 0, 0));
  assert.ok(remain > 0 && remain <= 3600000);
  assert.equal(formatDuration(3600000), '01:00');
  assert.equal(formatDuration(90000), '00:02');
  assert.equal(typeof seeded(1), 'function');
});

test('engine: avvio, modalità preview, combo e vite', () => {
  const g = new Game();
  const classic = g.start(1, 'classic');
  assert.equal(classic.status, 'playing');
  assert.equal(classic.previewDuration, 3);
  const memory = g.start(1, 'memory', 'hard');
  assert.equal(memory.status, 'preview');
  assert.equal(memory.previewDuration, 2);
  g.beginPlay();
  assert.equal(g.status, 'playing');

  g.start(1, 'classic');
  const first = g.pattern.sequence[0];
  const r = g.tap(first);
  assert.equal(r.ok, true);
  assert.equal(g.progress, 1);
  assert.equal(g.combo, 1);
  assert.ok(g.score > 0);

  const wrong = { r: (g.pattern.sequence[1].r + 1) % g.pattern.size, c: g.pattern.sequence[1].c };
  const miss = g.tap(wrong);
  assert.equal(miss.ok, false);
  assert.equal(g.combo, 0);
  assert.equal(g.lives, 2);

  g.start(1, 'classic');
  for (let i = 0; i < 3; i++) {
    const bad = sameCell(g.pattern.sequence[0], { r: 0, c: 0 }) ? { r: 0, c: 1 } : { r: 0, c: 0 };
    g.tap(bad);
  }
  assert.equal(g.status, 'gameover');
  assert.equal(g.lives, 0);
});

test('engine: zen non perde vite e non finisce per errori', () => {
  const g = new Game();
  const events = [];
  g.hooks = { onMiss: d => events.push(d), onEnd: () => events.push('end') };
  g.start(2, 'zen');
  const bad = { r: 0, c: 0 };
  for (let i = 0; i < 6; i++) g.tap(bad);
  assert.equal(g.lives, 3);
  assert.equal(g.status, 'playing');
  assert.equal(events.length, 6);
  assert.ok(events.every(e => e.soft === true));
  g.tick(300);
  assert.equal(g.status, 'playing');
});

test('engine: completamento, stelle, bonus, undo e hint', () => {
  const g = new Game();
  g.start(1, 'classic');
  g.pattern.sequence.forEach(c => g.tap(c));
  assert.equal(g.status, 'complete');
  assert.equal(g.stars, 3);

  const g2 = new Game();
  g2.start(2, 'classic');
  g2.tap(g2.pattern.sequence[0]);
  const before = g2.score;
  assert.equal(g2.undo(), true);
  assert.equal(g2.progress, 0);
  assert.ok(g2.score <= before);
  const next = g2.hint();
  assert.deepEqual(next, g2.pattern.sequence[0]);
  assert.equal(g2.hints, 1);
  assert.equal(g2.hintUsed, 1);
  g2.hint();
  assert.equal(g2.hint(), null);
  assert.equal(g2.hintUsed, 2);

  const g3 = new Game();
  g3.start(3, 'classic');
  const bad = { r: 0, c: 0 };
  if (sameCell(g3.pattern.sequence[0], bad)) bad.c = 1;
  g3.tap(bad);
  g3.pattern.sequence.forEach(c => g3.tap(c));
  assert.equal(g3.status, 'complete');
  assert.ok(g3.stars >= 1 && g3.stars <= 2);

  const snap = g3.snapshot();
  for (const key of ['level', 'mode', 'difficulty', 'status', 'size', 'shape', 'sequence', 'length', 'progress',
    'moves', 'hits', 'misses', 'combo', 'maxCombo', 'score', 'lives', 'hints', 'hintUsed', 'elapsed', 'stars',
    'speedPatterns', 'previewDuration']) {
    assert.ok(key in snap, key);
  }
});

test('engine: velocità è una run continua da 60 secondi', () => {
  const events = { speed: [], end: [] };
  const g = new Game({
    onSpeed: d => events.speed.push(d),
    onEnd: (s, reason) => events.end.push({ s, reason })
  });
  g.start(1, 'speed');
  const first = g.pattern.sequence.slice();
  first.forEach(c => g.tap(c));
  assert.equal(g.status, 'playing');
  assert.equal(g.speedPatterns, 1);
  assert.equal(g.progress, 0);
  assert.equal(g.level, 2);
  assert.equal(events.speed.length, 1);
  assert.equal(events.speed[0].patternIndex, 1);
  assert.ok(g.score > 0);
  g.pattern.sequence.forEach(c => g.tap(c));
  g.pattern.sequence.forEach(c => g.tap(c));
  assert.equal(g.speedPatterns, 3);
  g.tick(30);
  assert.equal(g.status, 'playing');
  assert.ok(g.elapsed >= 30);
  g.tick(31);
  assert.equal(g.status, 'gameover');
  assert.equal(events.end.length, 1);
  assert.equal(events.end[0].reason, 'time');
  assert.equal(events.end[0].s.speedPatterns, 3);
});

test('engine: daily e memory usano la preview configurata', () => {
  const g = new Game();
  assert.equal(g.start(1, 'daily', 'easy').status, 'preview');
  assert.equal(g.snapshot().previewDuration, 4);
  g.beginPlay();
  assert.equal(g.status, 'playing');
});

test('save: normalizza e migra profili v1/v2, scarta dati corrotti', () => {
  const migrated = save.normalizeProfile({
    version: 1,
    settings: { mode: 'memory', difficulty: 'hard', sound: false },
    best: { classic: 120, bogus: 999 },
    stars: { 1: 3, 2: 9, bogus: 2, 0: 1, 999: 2 },
    unlocked: [1, 2],
    stats: { wins: 2, score: 100, moves: 30, hits: 25 },
    achievements: { 'combo-10': 123, 'BAD KEY': 1 },
    lastLevel: 2
  });
  assert.equal(migrated.version, 2);
  assert.equal(migrated.settings.mode, 'memory');
  assert.equal(migrated.settings.difficulty, 'hard');
  assert.equal(migrated.settings.sound, false);
  assert.equal(migrated.settings.volume, 0.7);
  assert.equal(migrated.settings.effects, true);
  assert.equal(migrated.best.classic, 120);
  assert.equal(migrated.best.bogus, undefined);
  assert.deepEqual(migrated.stars, { 1: 3, 2: 3 });
  assert.deepEqual(migrated.unlocked, [1, 2, 3]);
  assert.equal(migrated.stats.wins, 2);
  assert.equal(migrated.achievements['combo-10'], 123);
  assert.equal(migrated.achievements['BAD KEY'], undefined);
  assert.equal(migrated.xp, 0);
  assert.deepEqual(migrated.modesPlayed, []);
  assert.equal(migrated.lastLevel, 2);
  assert.deepEqual(migrated.daily, {});
  assert.equal(save.normalizeProfile({ version: 99 }).version, 2);
  assert.equal(save.normalizeProfile({ version: 99 }).lastLevel, 1);
  assert.equal(save.normalizeProfile(null).version, 2);
  assert.equal(save.normalizeProfile('x').xp, 0);
  assert.equal(save.normalizeProfile({ version: 2, settings: { mode: 'boh', difficulty: 'boh', volume: 5 } }).settings.mode, 'classic');
  assert.equal(save.normalizeProfile({ version: 2, settings: { volume: 5 } }).settings.volume, 1);
  assert.equal(save.normalizeProfile({ version: 2, xp: -10, lastLevel: 9999 }).lastLevel, MAX_LEVEL);
  assert.equal(save.parseProfile('{oops'), null);
  assert.equal(save.parseProfile('[]'), null);
  const round = save.parseProfile(save.serializeProfile(migrated));
  assert.deepEqual(round, migrated);
  assert.equal(save.loadProfile(null).version, 2);
  assert.equal(save.saveProfile(migrated, null), false);
});

test('storage: stelle sbloccano livelli, record, statistiche, XP e rango', () => {
  freshProfile();
  assert.deepEqual(storage.profile.unlocked, [1]);
  assert.equal(storage.setStars(1, 3), true);
  assert.equal(storage.profile.stars[1], 3);
  assert.deepEqual(storage.profile.unlocked, [1, 2]);
  assert.equal(storage.setStars(1, 2), false);
  assert.equal(storage.profile.stars[1], 3);
  storage.unlock(5);
  assert.deepEqual(storage.profile.unlocked, [1, 2]);
  storage.unlock(3);
  assert.deepEqual(storage.profile.unlocked, [1, 2, 3]);
  assert.equal(storage.setBest('classic', 500), true);
  assert.equal(storage.setBest('classic', 100), false);
  assert.equal(storage.setBest('invalid', 1000), false);
  assert.equal(storage.profile.best.classic, 500);
  storage.addStats({ wins: 2, score: 500, unknown: 9 });
  assert.equal(storage.profile.stats.wins, 2);
  assert.equal(storage.profile.stats.score, 500);
  storage.recordMode('classic', { played: 1, wins: 1, score: 500, best: 500 });
  assert.equal(storage.profile.modesPlayed.includes('classic'), true);
  assert.equal(storage.profile.modeStats.classic.best, 500);
  assert.equal(storage.achievement('combo-10'), true);
  assert.equal(storage.achievement('combo-10'), false);
  assert.equal(storage.profile.achievements['combo-10'] > 0, true);
  storage.addXp(300);
  assert.equal(storage.profile.xp, 300);
  assert.equal(storage.rankFor().key, 'rank_apprentice');
  assert.equal(storage.rankFor(0).key, 'rank_novice');
  assert.equal(storage.rankFor(3600).key, 'rank_master');
  assert.equal(storage.rankFor(3600).next, null);
  assert.equal(storage.rankFor(1800).key, 'rank_prism');
  assert.equal(typeof storage.rankFor(100).progress, 'number');
  assert.equal(RANKS.length, 5);
});

test('storage: impostazioni, daily, streak, reset e migrazione v1', () => {
  freshProfile();
  storage.setSettings({ sound: false, volume: 0.5, mode: 'zen', difficulty: 'easy' });
  assert.equal(storage.profile.settings.sound, false);
  assert.equal(storage.profile.settings.volume, 0.5);
  storage.setSettings({ volume: 9, mode: 'nope' });
  assert.equal(storage.profile.settings.volume, 1);
  assert.equal(storage.profile.settings.mode, 'zen');

  const day = new Date(2026, 4, 10, 12);
  const first = storage.setDaily({ level: 4, seed: 20260510, stars: 2, score: 300 }, day);
  assert.equal(first.firstToday, true);
  assert.equal(first.record.score, 300);
  assert.equal(storage.profile.streak.count, 1);
  const better = storage.setDaily({ level: 4, seed: 20260510, stars: 3, score: 450 }, day);
  assert.equal(better.isNewBest, true);
  assert.equal(better.record.stars, 3);
  assert.equal(storage.getDaily(day).score, 450);
  const nextDay = new Date(2026, 4, 11, 12);
  storage.setDaily({ level: 5, seed: 20260511, stars: 1, score: 100 }, nextDay);
  assert.equal(storage.profile.streak.count, 2);
  const gapDay = new Date(2026, 4, 13, 12);
  storage.setDaily({ level: 7, seed: 20260513, stars: 1, score: 80 }, gapDay);
  assert.equal(storage.profile.streak.count, 1);

  // Legacy key migration on reload.
  const legacy = {
    settings: { mode: 'classic', difficulty: 'normal', sound: true },
    best: { classic: 77 }, stars: { 1: 2 }, unlocked: [1, 2],
    stats: { score: 77, played: 1, wins: 1, moves: 3, hits: 3, misses: 0 },
    achievements: {}, lastLevel: 2
  };
  storeMap.delete(save.SAVE_KEY);
  storeMap.set(save.LEGACY_KEY, JSON.stringify(legacy));
  const migrated = storage.reloadProfile();
  assert.equal(migrated.version, 2);
  assert.equal(migrated.lastLevel, 2);
  assert.equal(migrated.stars[1], 2);
  assert.equal(storeMap.has(save.LEGACY_KEY), false);
  assert.ok(storeMap.has(save.SAVE_KEY));

  storage.resetAll();
  assert.deepEqual(storage.profile.unlocked, [1]);
  assert.equal(storage.profile.xp, 0);
  assert.equal(storage.profile.settings.mode, 'classic');
  assert.equal(storage.profile.settings.sound, true);
});

test('i18n: dizionari EN/IT allineati, chiavi usate presenti e interpolazione', () => {
  const en = Object.keys(STR.en).sort();
  const it = Object.keys(STR.it).sort();
  assert.deepEqual(en, it);
  assert.ok(en.length >= 130, `chiavi: ${en.length}`);
  for (const key of en) {
    assert.ok(String(STR.en[key]).trim().length > 0, key);
    assert.ok(String(STR.it[key]).trim().length > 0, key);
    const pa = [...String(STR.en[key]).matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
    const pb = [...String(STR.it[key]).matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
    assert.deepEqual(pa, pb, key);
  }
  initLang('en');
  assert.equal(getLang(), 'en');
  assert.match(t('xpGain', { n: 7 }), /7/);
  assert.equal(t('missing_key_xyz'), 'missing_key_xyz');
  setLang('it');
  assert.match(t('titleHint'), /Frecce/);
  setLang('en');
  assert.match(t('titleHint'), /Arrows/);

  const html = readFileSync(join(APP, 'index.html'), 'utf8');
  const used = new Set();
  for (const m of html.matchAll(/data-i18n(?:-aria|-title)?="([^"]+)"/g)) used.add(m[1]);
  for (const file of ['main.js', 'ui.js', 'i18n.js', 'config.js']) {
    const src = readFileSync(join(APP, 'js', file), 'utf8');
    for (const m of src.matchAll(/\bt\(\s*['"]([A-Za-z][\w-]*)['"]/g)) {
      if (!m[1].endsWith('_')) used.add(m[1]);
    }
  }
  for (const key of Object.keys(DIFFICULTY)) used.add(key);
  for (const key of RANKS.map(r => r.key)) used.add(key);
  for (const name of SHAPE_NAMES) used.add('shape_' + name);
  for (const ach of ACHIEVEMENTS) { used.add(ach.nameKey); used.add(ach.descKey); }
  for (const key of used) {
    assert.ok(key in STR.en, `EN mancante: ${key}`);
    assert.ok(key in STR.it, `IT mancante: ${key}`);
  }
  assert.ok(used.size >= 110, `chiavi verificate: ${used.size}`);
});

test('i18n: applyStatic preserva nodi annidati, attributi e titolo', () => {
  setLang('it');
  const child = { nodeType: 1, textContent: '×0' };
  const textNode = { nodeType: 3, textContent: 'Combo' };
  const combo = { dataset: { i18n: 'combo' }, childNodes: [textNode, child], textContent: '' };
  const aria = { dataset: { i18nAria: 'backToTitle' }, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } };
  const title = { dataset: { i18nTitle: 'close' }, title: '' };
  const root = {
    querySelectorAll(sel) {
      if (sel === '[data-i18n]') return [combo];
      if (sel === '[data-i18n-aria]') return [aria];
      if (sel === '[data-i18n-title]') return [title];
      return [];
    }
  };
  applyStatic(root);
  assert.equal(textNode.textContent, 'Combo');
  assert.equal(combo.childNodes.includes(child), true);
  assert.equal(aria.attrs['aria-label'], 'Torna al titolo');
  assert.equal(title.title, 'Chiudi');
  setLang('en');
  applyStatic(root);
  assert.equal(aria.attrs['aria-label'], 'Back to title');
  assert.equal(title.title, 'Close');
});

test('i18n: detect legge le chiavi della Project Shell', () => {
  storeMap.clear();
  localStorage.setItem('pf.lang', 'en');
  assert.equal(detect(), 'en');
  localStorage.clear();
  localStorage.setItem('lang', 'it');
  assert.equal(detect(), 'it');
  assert.equal(MODE_IDS.length, 5);
  assert.equal(PAGES * PAGE_SIZE, MAX_LEVEL);
  assert.equal(Object.keys(DIFFICULTY).length, 3);
});
