/** Measures hunts with the pretend human: node scripts/hunts.mjs [kinds] */
import { buildCity } from '../src/data/city.js';
import { World } from '../src/sim/world.js';
import { MACHINES } from '../src/data/machines.js';
import { hunt, yard } from '../test/_bot.mjs';
const L = buildCity(), W = new World(L); W.buildNav();
const kinds = process.argv[2] ? process.argv[2].split(',') : Object.keys(MACHINES).filter((k) => !MACHINES[k].boss);
const Y = yard(24), YW = new World(Y); YW.buildNav();
const N = +(process.argv[3] || 24);
for (const kind of kinds) for (const [name, o] of [['reads cold', { reads: true, plan: 'cold' }], ['reads hot', { reads: true, plan: 'hot' }], ['mashes', { reads: false }], ['story', { reads: true, difficulty: 'storia', aimErr: 0.04, timing: 0.2, dodges: 0.4 }]]) {
  const boss = MACHINES[kind].boss, r = []; for (let s = 1; s <= N; s++) r.push(boss ? hunt(Y, YW, { seed: s, ...o, keep: 11, limit: 420, at: { x: 0, y: 0, z: 18, yaw: 3.1 }, setup: (sim) => { sim.bossFight(kind, { x: 0, z: -8, yaw: 0, adds: kind === 'organo' ? [[['lampionaia', 10, 4]], [['staffetta', -10, 4]]] : [] }); sim.ammo.tisana = 5; } }) : hunt(L, W, { kind, seed: s, ...o }));
  const med = (f) => { const a = r.map(f).sort((x, y) => x - y); return a[a.length >> 1]; }, res = {}; for (const q of r) res[q.result] = (res[q.result] || 0) + 1;
  console.log(kind.padEnd(13), name.padEnd(11), `t ${med((q) => q.t)}s`.padEnd(9), `hurt ${Math.round(med((q) => q.dmg))}`.padEnd(9), `shots ${med((q) => q.shots)} tuned ${med((q) => q.tuned)} breaks ${med((q) => q.breaks)}`.padEnd(34), JSON.stringify(res));
}
