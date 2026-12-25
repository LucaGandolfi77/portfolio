import test from 'node:test'; import assert from 'node:assert/strict';
import { Board, CLEAR, FROST, LEAD } from '../js/core/board.js';
import { ROT, SHAPE_IDS } from '../js/core/pieces.js';
import { Game, W, H, dayKey, fallInterval, hotTicks } from '../js/core/game.js';
import { Rng } from '../js/core/rng.js';
import { autoplay } from './_play.mjs';
const board = (...rows) => { const b = new Board(W, H); rows.forEach((r, k) => [...r].forEach((c, x) => { b.c[(H - rows.length + k) * W + x] = c === '.' ? 0 : +c; })); return b; };
const rows = (b, n) => Array.from({ length: n }, (_, k) => [...b.c.slice((H - n + k) * W, (H - n + k + 1) * W)].map((v) => v || '.').join(''));
const game = (rs, pieces, goal = { type: 'empty' }) => new Game({ mode: 'puzzle', puzzle: { id: 'x', board: rs, pieces, goal } });
const rest = (g) => { let n = 0; while (!g.done && g.phase !== 'fall') { g.step(); assert.ok(++n < 3000); } };

test('no piece has four cells, and four turns bring each one back', () => {
  for (const id of SHAPE_IDS) { assert.notEqual(ROT[id][0].cells.length, 4); const n = id === 'duo' || id === 'elbow' ? 2 : 3; assert.deepEqual(ROT[id][3].cells.map(([x, y]) => [n - 1 - y, x]), ROT[id][0].cells); }
});
test('one colour from wall to wall lights; two colours or a corner contact do not', () => {
  assert.equal(board('1111111').bridges().length, 1); assert.equal(board('1112111').bridges().length, 0); assert.equal(board('111....', '...1111').bridges().length, 0);
  assert.equal(board('1111...', '...1111').bridges()[0].cells.length, 8);
});
test('light paths are measured from the left wall', () => { const p = board('1111111').bridges()[0]; assert.equal(Math.max(...p.dist), 6); });
test('clear glass carries every colour, but does not weld to colours', () => {
  assert.equal(board('1116111').bridges().length, 1); assert.equal(board('6666666').bridges().length, 1); assert.equal(board('1116222').bridges().length, 0); assert.equal(board('16').bodies().n, 2);
});
test('two colours through the same clear glass both light and are removed once', () => {
  const b = board('1111...', '...6...', '...1111', '2226222'); const r = b.resolve(); assert.ok(r.panes >= 2); assert.ok(b.isEmpty());
});
test('splinters up to three cells go with the pane, larger bodies stay', () => {
  const b = board('222.333', '1111111'); assert.equal(b.splinters(b.bridges()).length, 6); const c = board('2222...', '1111111'); assert.equal(c.splinters(c.bridges()).length, 0); c.resolve(); assert.deepEqual(rows(c, 1), ['2222...']);
});
test('frost stops light and is polished by a lit neighbour; lead stays', () => {
  assert.equal(board('1117111').bridges().length, 0); const b = board('7.....8', '1111111'); b.resolve(); assert.deepEqual(rows(b, 2), ['......8', '6......']); assert.equal(b.count(FROST), 0); assert.equal(b.count(LEAD), 1); assert.equal(b.count(CLEAR), 1);
});
test('fused bodies fall as one and hang on whatever holds them', () => {
  const b = board('11.....', '1......', '.......', '.2.....'); b.settle(); assert.deepEqual(rows(b, 3), ['.......', '11.....', '12.....']);
  const l = board('.8.....', '.......'); assert.equal(l.settle(), 0);
});
test('interlocked bodies fall together', () => { const b = board('1111...', '1..1...', '12.1...', '.2.....', '22.....', '.......'); const n = b.settle(); assert.equal(n, 1); assert.deepEqual(rows(b, 5), ['1111...', '1..1...', '12.1...', '.2.....', '22.....']); });
test('pouring sends each cell down its own column and loses none', () => {
  const g = game(['1.1.111'], [{ shape: 'rod', a: 1 }], { type: 'panes', n: 1 }); g.move(-1); g.drop(); assert.equal(g.phase, 'hot'); assert.ok(g.melt()); assert.deepEqual(rows(g.board, 2), ['..1....', '1111111']); rest(g); assert.equal(g.phase, 'won');
});
test('without a touch the glass keeps its shape', () => { const g = game(['1.1.111'], [{ shape: 'rod', a: 1 }], { type: 'panes', n: 1 }); g.move(-1); g.drop(); for (let i = 0; i < 120; i++) g.step(); assert.deepEqual(rows(g.board, 2), ['.111...', '1.1.111']); assert.equal(g.phase, 'lost'); });
test('a piece with nothing to pour skips the molten pause', () => { const g = game(['8888888'], [{ shape: 'rod', a: 1 }, { shape: 'duo', a: 1 }], { type: 'panes', n: 1 }); g.drop(); assert.equal(g.phase, 'settle'); });
test('turning near a wall and near glass always lands in a free place, and turns back', () => {
  for (const shape of SHAPE_IDS) for (let side = -1; side <= 1; side += 2) for (let r = 0; r < 4; r++) {
    const g = new Game({ mode: 'calm', seed: 3 }); g.piece = { shape, a: 1, r: 0, x: 2, y: 4 }; for (let k = 0; k < r; k++) g.rotate(1); while (g.move(side)); const before = g.piece.r;
    assert.ok(g.rotate(1), `${shape} ${side} ${r}`); assert.ok(g.board.fits(g.cellsOf(), g.piece.x, g.piece.y)); assert.ok(g.rotate(-1)); assert.equal(g.piece.r, before);
  }
});
test('all four sides are reachable at the top of the grid', () => { for (const shape of SHAPE_IDS) { const g = game(['8888888'], [{ shape, a: 1 }], { type: 'panes', n: 1 }); for (let k = 0; k < 4; k++) assert.ok(g.rotate(1), `${shape} ${k}`); } });
test('score: ten a cell, thickness and chains count more', () => {
  const g = game(['1111...'], [{ shape: 'rod', a: 1 }]); g.move(1); g.move(1); g.drop(); rest(g); assert.equal(g.score, 70);
  const h = game(['11111..', '11111..'], [{ shape: 'flag', a: 1 }], { type: 'panes', n: 1 }); while (h.move(1)); h.drop(); h.cool(); rest(h); assert.equal(h.panes, 1); assert.equal(h.score, 15 * 10 + 8 * 10);
});
test('chain: a pane completed by the fall lights as the second of the chain', () => {
  const b = board('2222...', '1111..2', '...1222', '...1111'), r = b.resolve(); assert.equal(r.chain, 2); assert.equal(r.panes, 2); assert.ok(b.isEmpty());
});
test('grace period: half a second on the ground, renewed by moves but not for ever', () => {
  const g = new Game({ mode: 'endless', seed: 1 }); g.piece.y = g.landingY(); for (let i = 0; i < 29; i++) g.step(); assert.equal(g.phase, 'fall'); g.move(1) || g.move(-1); for (let i = 0; i < 29; i++) g.step(); assert.equal(g.phase, 'fall');
  let n = 0; while (g.phase === 'fall' && n++ < 2000) { if (n % 5 === 0) g.move(n % 2 ? 1 : -1); g.step(); } assert.ok(n < 600);
});
test('fair order: each bag holds every shape once; one piece in ten is clear', () => {
  const g = new Game({ mode: 'calm', seed: 9 }); const seq = []; for (let i = 0; i < 700; i++) seq.push(g.draw()); assert.ok(Math.abs(seq.filter((p) => p.a === CLEAR).length - 70) <= 1);
  const col = seq.filter((p) => p.a !== CLEAR), cnt = {}; col.forEach((p) => { cnt[p.shape] = (cnt[p.shape] || 0) + 1; }); assert.ok(Math.max(...Object.values(cnt)) - Math.min(...Object.values(cnt)) <= 2);
  for (const s of SHAPE_IDS) { let gap = 0, worst = 0; for (const p of col) { gap++; if (p.shape === s) { worst = Math.max(worst, gap); gap = 0; } } assert.ok(worst <= 13); }
});
test('speed and molten time change smoothly and stay playable', () => { for (let l = 1; l < 40; l++) { assert.ok(fallInterval(l + 1) <= fallInterval(l)); assert.ok(fallInterval(l) - fallInterval(l + 1) <= 7); assert.ok(fallInterval(l) >= 5 && hotTicks(l) >= 30); } });
test('daily: same date, same pieces and grid; another date differs', () => {
  const s = (d, seed) => { const g = new Game({ mode: 'daily', day: d, seed }); return JSON.stringify([g.twist, [...g.board.c], g.piece, g.queue, Array.from({ length: 30 }, () => g.draw())]); };
  assert.equal(s('2026-12-25', 1), s('2026-12-25', 999)); assert.notEqual(s('2026-12-25', 1), s('2026-12-26', 1)); assert.equal(dayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  const seen = new Set(); for (let i = 1; i < 29; i++) { const g = new Game({ mode: 'daily', day: `2026-02-${i}` }); seen.add(g.twist); assert.equal(g.board.bridges().length, 0); } assert.equal(seen.size, 4);
});
test('daily ends after 45 pieces', () => { const g = new Game({ mode: 'daily', day: '2026-12-25' }); autoplay(g, 60, 2); assert.equal(g.phase, 'over'); assert.ok(g.placed <= 45); });
test('calm never ends: a full grid drains', () => { const g = new Game({ mode: 'calm', seed: 2 }); for (let i = 0; i < 150; i++) { g.drop(); g.cool(); rest(g); assert.equal(g.phase, 'fall'); } assert.ok(g.drains > 0); });
test('undo in calm goes back exactly, piece order included', () => {
  const g = new Game({ mode: 'calm', seed: 5 }), a = [...g.board.c], q = JSON.stringify([g.piece, g.queue]); assert.equal(g.canUndo, false); for (let i = 0; i < 3; i++) { g.move(1); g.drop(); g.cool(); rest(g); } const later = JSON.stringify(g.queue);
  for (let i = 0; i < 3; i++) assert.ok(g.undo()); assert.deepEqual([...g.board.c], a); assert.equal(JSON.stringify([g.piece, g.queue]), q); assert.equal(g.undo(), false); for (let i = 0; i < 3; i++) { g.move(1); g.drop(); g.cool(); rest(g); } assert.equal(JSON.stringify(g.queue), later);
});
test('undo works while glass is molten and after a lost puzzle', () => { const g = game(['1.1.111'], [{ shape: 'rod', a: 1 }]); g.drop(); assert.equal(g.phase, 'hot'); g.undo(); assert.equal(g.phase, 'fall'); assert.equal(g.placed, 0); g.drop(); g.cool(); rest(g); assert.equal(g.phase, 'lost'); assert.ok(g.undo()); assert.equal(g.phase, 'fall'); assert.equal(g.queue.length, 0); assert.ok(g.piece); });
test('a saved match continues exactly like the original', () => {
  const g = new Game({ mode: 'endless', seed: 77 }); autoplay(g, 12, 2); const l = Game.load(JSON.parse(JSON.stringify(g.save()))); assert.ok(l); autoplay(g, 10, 2); autoplay(l, 10, 2); assert.deepEqual([...l.board.c], [...g.board.c]); assert.equal(l.score, g.score); assert.deepEqual(l.queue, g.queue);
});
test('broken or foreign saves are refused without errors', () => { for (const d of [null, {}, { v: 1 }, { v: 1, mode: 'endless', state: '{}' }, { v: 1, mode: 'endless', state: 'x' }, { v: 9, mode: 'endless', state: '{}' }, { v: 1, mode: 'puzzle', state: '{}' }]) assert.equal(Game.load(d), null); });
test('same seed and same actions give the same match', () => { const run = () => { const g = new Game({ seed: 4 }), r = new Rng(8); for (let i = 0; i < 6000 && !g.done; i++) { const a = r.int(60); if (a === 0) g.rotate(1); if (a === 1) g.move(1); if (a === 2) g.move(-1); if (a === 3) g.drop(); if (a === 4) g.melt(); g.step(); } return JSON.stringify([[...g.board.c], g.score, g.tick]); }; assert.equal(run(), run()); });
