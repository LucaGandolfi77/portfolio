import test from 'node:test';
import assert from 'node:assert/strict';
import { SYMBOLS, SIZES, DEFAULT_SIZE, pickSymbols, createGame, flip, resolve, cleanMemory, recordWin } from '../js/memory.js';
import { symbolArt, backArt } from '../js/memoryart.js';
import { wordsOwned } from '../js/poetry.js';
import { STRINGS } from '../js/strings.js';

test('eight emblems, each drawn and described in both languages', () => {
  assert.equal(SYMBOLS.length, 8); for (const s of SYMBOLS) { const svg = symbolArt(s); assert.ok(svg.startsWith('<svg') && svg.length > 120 && !svg.includes('NaN'), s); for (const l of ['en', 'it']) assert.ok(STRINGS[l]['memory.' + s].length > 20, `${l} ${s}`); }
  assert.ok(backArt.startsWith('<svg')); for (const k of ['title', 'intro', 'open', 'help', 'card', 'pairs', 'turns', 'best', 'again', 'won', 'record', 'words']) for (const l of ['en', 'it']) assert.ok(STRINGS[l]['memory.' + k], `${l} memory.${k}`);
});
test('a deck holds each chosen emblem twice, depends on the seed, and is the same for the same seed', () => {
  for (const n of SIZES) { const g = createGame(n, 5); assert.equal(g.deck.length, n * 2); const c = {}; for (const s of g.deck) c[s] = (c[s] || 0) + 1; assert.equal(Object.keys(c).length, n); assert.ok(Object.values(c).every((v) => v === 2)); assert.ok(g.deck.every((s) => SYMBOLS.includes(s))); }
  assert.deepEqual(createGame(6, 9).deck, createGame(6, 9).deck); assert.notDeepEqual(createGame(6, 9).deck, createGame(6, 10).deck); assert.equal(createGame(7, 1).pairs, DEFAULT_SIZE); assert.equal(pickSymbols(6, 3).length, 6);
});
test('flipping: a match stays, a miss waits until it is turned back, nothing breaks on clicks that make no sense, and a whole game can be won', () => {
  let g = createGame(6, 4); const frozen = JSON.stringify(g);
  const a = flip(g, 0); assert.equal(a.event, 'first'); assert.equal(JSON.stringify(g), frozen, 'never mutates'); assert.equal(flip(a.game, 0).event, 'none', 'same card twice'); assert.equal(flip(a.game, 99).event, 'none'); assert.equal(flip(a.game, -1).event, 'none');
  const other = g.deck.findIndex((s, i) => i !== 0 && s !== g.deck[0]), miss = flip(a.game, other); assert.equal(miss.event, 'miss'); assert.equal(miss.game.turns, 1); assert.ok(miss.game.pending && miss.game.up.length === 2); assert.equal(flip(miss.game, 1).event, 'none', 'locked until resolved');
  const back = resolve(miss.game); assert.deepEqual(back.up, []); assert.ok(!back.pending); assert.equal(resolve(back), back);
  g = createGame(8, 2); let turns = 0, last = null; const pairs = {}; g.deck.forEach((s, i) => { (pairs[s] = pairs[s] || []).push(i); });
  for (const [x, y] of Object.values(pairs)) { g = flip(g, x).game; const r = flip(g, y); g = r.game; last = r.event; turns++; } assert.equal(last, 'done'); assert.ok(g.done && g.matched.length === 16 && g.turns === 8 && turns === 8); assert.equal(flip(g, 0).event, 'none');
});
test('bests: a first win is a record, a better one is a record, a worse one is not; storage is repaired; three wins unlock two words', () => {
  const g6 = { pairs: 6, turns: 11 }; const a = recordWin(null, g6); assert.ok(a.record && a.memory.best[6] === 11 && a.memory.wins === 1); const b = recordWin(a.memory, { pairs: 6, turns: 14 }); assert.ok(!b.record && b.memory.best[6] === 11 && b.memory.wins === 2);
  const c = recordWin(b.memory, { pairs: 6, turns: 9 }); assert.ok(c.record && c.memory.best[6] === 9); assert.equal(recordWin(c.memory, { pairs: 8, turns: 12 }).memory.best[8], 12);
  assert.deepEqual(cleanMemory({ best: { 6: 3, 8: 'x', 9: 20 }, wins: -2, size: 5 }), { best: {}, wins: 0, size: 6 }); assert.deepEqual(cleanMemory(null), { best: {}, wins: 0, size: 6 });
  assert.ok(!wordsOwned({ memoryWins: 2 }).includes('lyre') && wordsOwned({ memoryWins: 3 }).includes('lyre') && wordsOwned({ memoryWins: 3 }).includes('owl'));
});
