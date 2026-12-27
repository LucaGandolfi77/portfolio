import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as S from '../js/store.js';
import { DICT } from '../js/i18n.js';
import { PERSONAS } from '../js/core/ai.js';
const mem = (o = {}) => { const m = new Map(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])); return { m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)) }; };

test('old saves are read once and left untouched', () => {
  const old = { v: 2, games: 9, stats: { easy: { win: 2, loss: 1, draw: 0 }, medium: { win: 3, loss: 1, draw: 1 }, hard: { win: 0, loss: 1, draw: 0 } }, bestStreak: 4, settings: { sound: false, reduceMotion: true } };
  const ls = mem({ forza4_state_v2: old, forza4_scores: { player: 99, ai: 1, draws: 1 }, 'forza4.campaign.v1': { rating: 1100, wins: 3, games: 4 } });
  const d = S.load(ls); assert.deepEqual(d.old, { win: 5, loss: 3, draw: 1, best: 4, rating: 1100 }); assert.equal(d.settings.sound, false); assert.equal(d.settings.calm, true);
  S.save(ls, d); S.tellMiraggio(ls, 'it', 'win');
  assert.deepEqual(JSON.parse(ls.getItem('forza4_state_v2')), old); assert.deepEqual(JSON.parse(ls.getItem('forza4.campaign.v1')), { rating: 1100, wins: 3, games: 4 });
  assert.equal(S.load(ls).old.win, 5, 'not imported twice');
});
test('the oldest score key is enough, and broken data does not stop the game', () => {
  assert.equal(S.load(mem({ forza4_scores: { player: 7, ai: 2, draws: 1 } })).old.win, 7);
  for (const bad of ['', '{', 'null', '[]', '5', '{"stats":null,"daily":7,"stars":3}']) { const d = S.load(mem({ [S.KEY]: bad, forza4_scores: bad, forza4_state_v2: bad })); assert.equal(d.stats.win, 0); assert.deepEqual(d.daily.done, {}); S.award(d, 'ghiro', { variant: 'classic' }); }
  assert.equal(S.load(mem()).old, null);
});
test('Miraggio Pass sees the game after one match', () => { const ls = mem(); S.tellMiraggio(ls, 'en', 'draw'); assert.equal(ls.getItem('forza4_lang'), 'en'); assert.deepEqual(JSON.parse(ls.getItem('forza4_scores')), { player: 0, ai: 0, draws: 1 }); });
test('snowflakes: classic, thaw, unaided; each counted once', () => {
  const d = S.blank(); assert.deepEqual(S.award(d, 'volpe', { variant: 'classic', helped: true }), [0]); assert.deepEqual(S.award(d, 'volpe', { variant: 'classic', helped: false }), [2]);
  assert.deepEqual(S.award(d, 'volpe', { variant: 'thaw', helped: false }), [1]); assert.deepEqual(S.award(d, 'volpe', { variant: 'thaw', helped: false }), []); assert.equal(S.wonAt(d, 'gufo'), false);
});
test('daily streak grows on consecutive days only', () => {
  const d = S.blank(); assert.ok(S.solveDaily(d, 100)); assert.ok(!S.solveDaily(d, 100)); S.solveDaily(d, 101); assert.equal(d.daily.streak, 2); assert.equal(S.streakNow(d, 102), 2); assert.equal(S.streakNow(d, 103), 0); S.solveDaily(d, 104); assert.equal(d.daily.streak, 1); assert.equal(d.daily.best, 2);
});
test('both languages have the same texts, for every opponent', () => {
  const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => v && typeof v === 'object' && !Array.isArray(v) ? keys(v, p + k + '.') : [p + k + ':' + (Array.isArray(v) ? v.length : [...String(v).matchAll(/\{\w\w*\}/g)].map(m => m[0]).sort().filter((x, i, a) => a.indexOf(x) === i).join())]);
  assert.deepEqual(keys(DICT.it).sort(), keys(DICT.en).sort()); for (const p of PERSONAS) assert.ok(DICT.it.who[p.id]);
});
test('the offline list holds every file the game needs', () => {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), list = [...sw.matchAll(/^ {2}'(.+)',$/gm)].map(m => m[1]);
  for (const f of list) assert.ok(fs.existsSync(path.join(root, f)), f);
  const walk = d => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap(e => e.name.startsWith('.') ? [] : e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]);
  for (const d of ['js', 'css', 'assets', 'icons', 'vendor']) for (const f of walk(d)) if (!f.endsWith('package.json')) assert.ok(list.includes('./' + f), 'missing offline: ' + f);
});

test('the page loads no script name the 0.1.0 worker still has in its cache', () => {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8').replace(/<!--.*?-->/gs, '');
  for (const f of ['ai', 'effects', 'main', 'rules', 'state', 'ui']) { assert.ok(!html.includes(`./js/${f}.js`), f); assert.ok(!fs.existsSync(path.join(dir, 'js', f + '.js')), f); }
});
