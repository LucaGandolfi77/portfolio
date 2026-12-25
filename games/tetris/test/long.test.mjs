import test from 'node:test'; import assert from 'node:assert/strict';
import { Game, W, H } from '../js/core/game.js'; import { Rng } from '../js/core/rng.js'; import { autoplay } from './_play.mjs';
test('automatic player: long calm matches keep every rule', { timeout: 60000 }, () => {
  for (const seed of [1, 2]) { const g = new Game({ mode: 'calm', seed }); let last = 0; for (let k = 0; k < 10; k++) { autoplay(g, 40, 1); assert.equal(g.phase, 'fall'); assert.equal(g.board.bridges().length, 0); assert.equal(g.board.clone().fallStep(), null); assert.ok(g.score >= last); last = g.score; g.events.length = 0; } assert.equal(g.placed, 400); assert.ok(g.panes > 40); }
});
test('random input for many matches never breaks the engine', { timeout: 60000 }, () => {
  const r = new Rng('fuzz'); for (let m = 0; m < 60; m++) { const g = new Game({ mode: ['endless', 'daily', 'calm'][m % 3], seed: m, day: `2026-03-${m}`, level: 1 + (m % 12) }); for (let i = 0; i < 4000 && !g.done; i++) { const a = r.int(24); [() => g.rotate(1), () => g.rotate(-1), () => g.move(1), () => g.move(-1), () => g.drop(), () => g.melt(), () => g.cool(), () => g.undo(), () => { g.soft = !g.soft; }][a]?.(); g.step(); g.events.length = 0; assert.equal(g.board.c.length, W * H); if (g.piece && !g.done) assert.ok(g.board.fits(g.cellsOf(), g.piece.x, g.piece.y)); } }
});
