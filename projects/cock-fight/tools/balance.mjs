/* Balance by simulation. node tools/balance.mjs [--n=200] [--json]
   1. round robin of the playable roosters, same CPU on both sides (target: every matchup 40-60%)
   2. degenerate tactics vs the Normal CPU (target: <= 35% wins)
   3. a fixed reference bot vs the three difficulty levels (target: >= 15 points between steps) */
import { runFight, DIFFICULTY } from '../js/sim/fight.js';
import { makeAI, POLICIES } from '../js/sim/ai.js';
import { PLAYABLE, ROOSTERS, GEAR } from '../js/content/roosters.js';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? Number(a.split('=')[1]) : d; };
const N = arg('n', 200);
const ROUND = 40 * 60;

export function matchup(aId, bId, n = N, opts = {}) {
  let winsA = 0, ticks = 0;
  for (let i = 0; i < n; i++) {
    const seed = 1000 + i * 7919;
    // swap sides on odd seeds so side 0 has no advantage
    const swap = i % 2 === 1;
    const A = { id: aId, ...(opts.a || {}) }, B = { id: bId, ...(opts.b || {}) };
    const srcA = (opts.srcA || (() => makeAI({ skill: opts.skillA || 'normal', seed: seed + 1 })))();
    const srcB = (opts.srcB || (() => makeAI({ skill: opts.skillB || 'normal', seed: seed + 2 })))();
    const f = swap
      ? runFight({ seed, a: B, b: A, gearDefs: GEAR }, srcB, srcA)
      : runFight({ seed, a: A, b: B, gearDefs: GEAR }, srcA, srcB);
    const aWon = swap ? f.winner === 1 : f.winner === 0;
    if (aWon) winsA++;
    ticks += f.tick;
  }
  return { rate: winsA / n, avgSec: ticks / n / 60 };
}

export function roundRobin(n = N) {
  const ids = PLAYABLE.map((r) => r.id);
  const table = {}; let worst = 0;
  for (const a of ids) {
    table[a] = {};
    for (const b of ids) {
      if (a === b) continue;
      if (table[b]?.[a] != null) { table[a][b] = 1 - table[b][a]; continue; }
      table[a][b] = matchup(a, b, n).rate;
      worst = Math.max(worst, Math.abs(table[a][b] - 0.5));
    }
  }
  return { table, worst };
}

export function tactics(n = N) {
  const out = {};
  for (const [name, mk] of Object.entries(POLICIES)) {
    if (name === 'idle') continue;
    let sum = 0;
    for (const r of PLAYABLE) sum += matchup(r.id, 'pepe', Math.ceil(n / PLAYABLE.length), { srcA: mk }).rate;
    out[name] = sum / PLAYABLE.length;
  }
  return out;
}

export function difficulty(n = N) {
  const out = {};
  for (const level of ['easy', 'normal', 'hard']) {
    let sum = 0;
    for (const r of PLAYABLE) {
      const opp = PLAYABLE[(PLAYABLE.indexOf(r) + 3) % PLAYABLE.length].id;
      sum += matchup(r.id, opp, Math.ceil(n / PLAYABLE.length), { skillA: 'normal', skillB: level, b: { mods: DIFFICULTY[level] } }).rate;
    }
    out[level] = sum / PLAYABLE.length;
  }
  return out;
}

export function boss(n = N) {
  let sum = 0;
  for (const r of PLAYABLE) sum += matchup(r.id, 'corona', Math.ceil(n / PLAYABLE.length)).rate;
  return sum / PLAYABLE.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const t0 = Date.now();
  const rr = roundRobin();
  const pct = (x) => `${Math.round(x * 100)}%`.padStart(4);
  console.log('Round robin (row wins vs column), n =', N);
  const ids = Object.keys(rr.table);
  console.log('          ' + ids.map((i) => i.slice(0, 6).padStart(7)).join(''));
  for (const a of ids) console.log(a.padEnd(10) + ids.map((b) => (a === b ? '    —  ' : pct(rr.table[a][b]).padStart(7))).join(''));
  for (const a of ids) { const v = Object.values(rr.table[a]); console.log(`  ${a.padEnd(9)} overall ${pct(v.reduce((s, x) => s + x, 0) / v.length)}`); }
  console.log('worst deviation from 50%:', pct(rr.worst));
  const one = matchup('pepe', 'bruno', 40); console.log('avg fight length (s):', one.avgSec.toFixed(1));
  console.log('Tactics vs Normal CPU:', Object.fromEntries(Object.entries(tactics()).map(([k, v]) => [k, pct(v)])));
  console.log('Reference bot vs levels:', Object.fromEntries(Object.entries(difficulty()).map(([k, v]) => [k, pct(v)])));
  console.log('Playable vs Re Corona (normal):', pct(boss()));
  console.log('time', ((Date.now() - t0) / 1000).toFixed(1), 's');
}
