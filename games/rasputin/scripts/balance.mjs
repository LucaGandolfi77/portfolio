/** node scripts/balance.mjs [place] [runs] [diff] [zones 0,3]: how the three ways to play compare. One process per style. */
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Sim } from '../src/sim/sim.js';
import { Bot, play } from '../test/_bot.mjs';
const [place = 'palazzo', runs = '8', diff = 'normale', zones = '0,3', only] = process.argv.slice(2);
if (!only) for (const s of ['mix', 'guns', 'spells']) fork(fileURLToPath(import.meta.url), [place, runs, diff, zones, s]);
else for (const zone of zones.split(',').map(Number)) { let w = 0, t = 0, h = 0, r = 0, pr = 0, v = 0; const stuck = new Set(), n = +runs; for (let s = 1; s <= n; s++) { const S = new Sim({ place, zone, run: { ...JSON.parse(process.env.KIT || "{}"), diff, depth: +(process.env.DEPTH || 0), up: JSON.parse(process.env.UP || "{}") }, seed: s * 7 }), o = play(S, new Bot(S, { style: only, seed: s })); w += o.win ? 1 : 0; t += o.t; h += S.stats.hurt; r += S.refused; pr += S.stats.prodigies; v += S.stats.visions; if (o.stuck) stuck.add(o.stuck); } console.log(`${place} zone ${zone} ${diff} ${only.padEnd(7)} wins ${w}/${n}  time ${(t / n).toFixed(0)}s  hurt ${(h / n).toFixed(0)}  refused ${(r / n).toFixed(1)}  prodigies ${(pr / n).toFixed(1)}  visions ${(v / n).toFixed(1)}${[...stuck].slice(0, 3).map((x) => `\n   STUCK ${x}`).join('')}`); }
