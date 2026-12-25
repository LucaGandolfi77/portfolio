// Players: abilities, character, faces, value. Pure data, seeded.
import { FIRST, LAST, ABROAD } from '../data/names.js';
import { SHAPES, roleFit } from './tactics.js';

export const KEYS = ['pas', 'sho', 'dri', 'spd', 'def', 'hea', 'gk', 'com', 'sta'];
export const TRAITS = ['leader', 'freddo', 'testacalda', 'estroso', 'instancabile', 'timido', 'solare', 'studioso'];
const WEIGHTS = {
  GK: { gk: 0.72, com: 0.16, pas: 0.12 },
  DC: { def: 0.5, hea: 0.2, spd: 0.1, pas: 0.1, com: 0.1 },
  DL: { def: 0.38, spd: 0.24, pas: 0.18, dri: 0.1, sta: 0.1 }, DR: { def: 0.38, spd: 0.24, pas: 0.18, dri: 0.1, sta: 0.1 },
  MD: { def: 0.34, pas: 0.32, com: 0.16, sta: 0.18 },
  MC: { pas: 0.4, dri: 0.2, sho: 0.14, com: 0.14, sta: 0.12 },
  WL: { dri: 0.32, spd: 0.28, pas: 0.22, sho: 0.18 }, WR: { dri: 0.32, spd: 0.28, pas: 0.22, sho: 0.18 },
  ST: { sho: 0.46, spd: 0.16, hea: 0.16, dri: 0.12, com: 0.1 },
};
const SHAPE_OF = { // offset from the overall level, per role
  GK: { gk: 4, pas: -14, sho: -40, dri: -30, spd: -16, def: -30, hea: -16, com: 2, sta: -10 },
  DC: { gk: -52, pas: -7, sho: -24, dri: -13, spd: -5, def: 6, hea: 5, com: 0, sta: 0 },
  DL: { gk: -52, pas: -1, sho: -16, dri: -1, spd: 6, def: 2, hea: -7, com: -2, sta: 5 },
  MD: { gk: -52, pas: 2, sho: -12, dri: -3, spd: -4, def: 4, hea: 0, com: 2, sta: 5 },
  MC: { gk: -52, pas: 5, sho: -2, dri: 2, spd: -2, def: -7, hea: -6, com: 1, sta: 2 },
  WL: { gk: -52, pas: 0, sho: 0, dri: 5, spd: 7, def: -20, hea: -11, com: -3, sta: 0 },
  ST: { gk: -52, pas: -7, sho: 6, dri: 0, spd: 2, def: -30, hea: 4, com: 0, sta: -2 },
};
SHAPE_OF.DR = SHAPE_OF.DL; SHAPE_OF.WR = SHAPE_OF.WL;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function overall(p, role = p.role) {
  let s = 0; for (const [k, w] of Object.entries(WEIGHTS[role])) s += p.a[k] * w;
  return s;
}
export function makeLook(rng, foreign = false) {
  const skin = foreign ? rng.weighted([[0, 2], [1, 2], [2, 2], [3, 2], [4, 3], [5, 3]]) : rng.weighted([[0, 4], [1, 6], [2, 4], [3, 1], [4, 0.6], [5, 0.4]]);
  return { skin, hair: rng.weighted([['h_short', 5], ['h_side', 4], ['h_quiff', 4], ['h_curly', 3], ['h_afro', skin > 2 ? 2 : 0.4], ['h_long', 1.5], ['h_bun', 1.2], ['h_crest', 1.2], ['bald', 1.4]]),
    hairTone: skin > 2 ? rng.int(0, 1) : rng.weighted([[0, 3], [1, 4], [2, 4], [3, 2], [4, 1.6], [5, 0.8]]), beard: rng.weighted([[0, 6], [1, 4], [2, 2.6], [3, 1], [4, 0.8]]),
    eyeGap: rng.int(-1, 1), eyeOpen: rng.int(0, 1), eye: rng.pick(['#5b3a1e', '#5b3a1e', '#3d2a18', '#3d6b8a', '#4f7a45']), brow: Math.round(rng.next() * 4) / 4, stern: rng.int(0, 1), smile: rng.int(0, 2), freckles: rng.chance(0.1), boots: rng.pick(['#1a1a1a', '#1a1a1a', '#f4f4f0', '#d8372a', '#f2b632', '#2a7ab8']) };
}
let taken = null;
export const resetNames = (used = []) => { taken = new Set(used); };
export function makePlayer(rng, id, role, level, age = null) {
  taken ??= new Set();
  const foreign = rng.chance(0.12);
  let first, last, tries = 0;
  do { if (foreign && tries < 12) [first, last] = rng.pick(ABROAD); else { first = rng.pick(FIRST); last = rng.pick(LAST); } } while (taken.has(last) && tries++ < 400);
  taken.add(last);
  age ??= Math.round(clamp(rng.gauss(4.2) + 25.5, 17, 35));
  const a = {}; for (const k of KEYS) a[k] = Math.round(clamp(level + SHAPE_OF[role][k] + rng.gauss(4.5), 5, 97));
  const p = { id, first, last, role, age, a, pot: 0, trait: rng.pick(TRAITS), morale: 60, energy: 100, look: null, goals: 0, assists: 0, apps: 0, rating: 0, yellow: 0, ban: 0, hurt: 0, xp: 0 };
  p.look = makeLook(rng, foreign && last !== first);
  p.look.height = clamp(1.80 + rng.gauss(0.055) + (role === 'GK' || role === 'DC' ? 0.05 : role[0] === 'W' ? -0.035 : 0), 1.66, 1.97); p.look.build = clamp(1 + rng.gauss(0.05) + (role === 'DC' ? 0.03 : 0), 0.9, 1.13);
  p.look.height = Math.round(p.look.height * 100) / 100; p.look.build = Math.round(p.look.build * 100) / 100; p.look.age = age;
  if (age > 31 && rng.chance(0.4)) p.look.hairTone = 6;
  const now = overall(p); p.pot = Math.round(clamp(now + (age < 24 ? (24 - age) * rng.range(0.8, 2.6) + 2 : rng.range(0, 3)), now, 95));
  return p;
}
const SQUAD = ['GK', 'GK', 'DL', 'DR', 'DC', 'DC', 'DC', 'DC', 'MD', 'MD', 'MC', 'MC', 'MC', 'WL', 'WR', 'WL', 'ST', 'ST', 'ST'];
export function makeSquad(rng, club, level) {
  const squad = SQUAD.map((role, i) => makePlayer(rng, `${club}-${i}`, role, level + (i === 1 || i === 7 || i === 9 || i === 12 || i === 15 || i === 18 ? -6 : 0) + rng.gauss(2.4)));
  const nums = { GK: [1, 12], DL: [3], DR: [2], DC: [5, 6, 15, 16], MD: [4, 14], MC: [8, 10, 20], WL: [11, 17], WR: [7], ST: [9, 18, 19] }; const at = {};
  for (const p of squad) { at[p.role] = (at[p.role] ?? -1) + 1; p.num = nums[p.role][at[p.role]]; }
  return squad;
}
export const freeNumber = (squad) => { const u = new Set(squad.map((p) => p.num)); for (let n = 2; n < 99; n++) if (!u.has(n)) return n; return 99; };

/** Best eleven for a shape: greedy by value in the slot, keeper first. */
export function pickEleven(squad, shape, { fresh = true } = {}) {
  const left = squad.filter((p) => !p.ban && !p.hurt), out = Array(11).fill(null);
  const val = (p, slot) => overall(p, slot) * roleFit(slot, p.role) * (fresh ? 0.75 + 0.25 * (p.energy / 100) : 1);
  const slots = SHAPES[shape].map((s, i) => [s[0], i]);
  for (const [slot, i] of slots.sort((a, b) => 'GDSWM'.indexOf(a[0][0]) - 'GDSWM'.indexOf(b[0][0]))) {
    let best = null, bv = -1; for (const p of left) { const v = val(p, slot); if (v > bv) { bv = v; best = p; } }
    if (best) { out[i] = best.id; left.splice(left.indexOf(best), 1); }
  }
  return out;
}
export function teamLevel(squad, lineup, shape) {
  let s = 0; lineup.forEach((id, i) => { const p = squad.find((q) => q.id === id); if (p) { const r = SHAPES[shape][i][0]; s += overall(p, r) * roleFit(r, p.role); } });
  return s / 11;
}
export function price(p) { // thousands of florins
  const o = overall(p), age = p.age < 23 ? 1.35 : p.age < 28 ? 1.15 : p.age < 31 ? 0.8 : 0.45;
  return Math.max(8, Math.round((Math.exp((o - 40) / 9.5) * 9 + Math.max(0, p.pot - o) * 5) * age));
}
