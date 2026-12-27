// Finds "win in N" positions in games between our own opponents and writes js/puzzles.js.
// Kept only if exactly one move wins and every other move is proven NOT to win.
// node tools/make-puzzles.mjs            (runs its own workers, about a minute)
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import fs from 'node:fs';
import { newGame, play, legalMoves, fromCells } from '../js/core/rules.js';
import { analyse, isWin, WIN } from '../js/core/engine.js';
import { chooseMove, PERSONAS } from '../js/core/ai.js';
const WANT = { 2: 30, 3: 60, 4: 60, 5: 30 };
if (isMainThread) {
  const pool = { 2: [], 3: [], 4: [], 5: [] }, seen = new Set(); let live = 5;
  const done = () => {
    const out = []; const left = Object.fromEntries(Object.entries(pool).map(([k, v]) => [k, v.sort((a, b) => a.p - b.p)]));
    // week pattern: easier on Monday, harder towards Sunday
    const week = [2, 3, 3, 4, 3, 4, 5];
    for (let i = 0; ; i++) { const n = week[i % 7], q = left[n].shift(); if (!q) break; out.push([n, q.cells]); }
    fs.writeFileSync(new URL('../js/puzzles.js', import.meta.url), '// Made by tools/make-puzzles.mjs. [moves to win, board from the bottom row up]. Side 1 moves and wins.\nexport const PUZZLES = [\n' + out.map(p => `  [${p[0]}, '${p[1]}'],`).join('\n') + '\n];\n');
    console.log('puzzles', out.length, Object.entries(pool).map(([k, v]) => k + ':' + v.length).join(' ')); process.exit(0);
  };
  for (let k = 0; k < 5; k++) { const w = new Worker(new URL(import.meta.url), { workerData: k + 1 });
    w.on('message', q => { if (seen.has(q.cells) || pool[q.n].length >= WANT[q.n]) return; seen.add(q.cells); pool[q.n].push(q); if (Object.keys(WANT).every(n => pool[n].length >= WANT[n])) done(); });
    w.on('exit', () => { if (!--live) done(); }); }
} else {
  let seed = workerData * 9973; const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
  const end = Date.now() + 80000;
  while (Date.now() < end) {
    let s = newGame(); const a = PERSONAS[1 + (rnd() * 4 | 0)].id, b = PERSONAS[1 + (rnd() * 4 | 0)].id;
    while (!s.over) {
      s = play(s, s.moves.length < 2 ? legalMoves(s)[rnd() * 7 | 0] : chooseMove(s, s.turn === 1 ? a : b, { rnd, ms: 25 }).move);
      if (s.over || s.moves.length < 11 || legalMoves(s).length < 4) continue;
      const quick = analyse(s, { depth: 9, ms: 250 }).moves, best = quick[0]; if (!isWin(best.score) || (quick[1] && isWin(quick[1].score))) continue;
      const n = (WIN - best.score - s.moves.length + 1) / 2; if (!WANT[n]) continue;
      const full = analyse(s, { ms: 4000 }); if (!full.exact || full.moves.filter(m => isWin(m.score)).length !== 1) continue;
      const me = s.turn, cells = [...s.cells].map(v => v ? (v === me ? 1 : 2) : 0).join('');
      parentPort.postMessage({ n, cells, p: s.moves.length }); s = { ...s, over: true };
    }
  }
}
