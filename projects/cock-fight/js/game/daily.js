/* Daily challenge: the date picks your rooster, the rival and a modifier. Same for every player. */
import { makeRng, daySeed } from '../sim/rng.js';
import { PLAYABLE, byId } from '../content/roosters.js';
import { DIFFICULTY } from '../sim/fight.js';

export const MODIFIERS = {
  slippery: { key: 'modSlippery', fight: { modifiers: { dodgeBonus: 5 } } },
  hype: { key: 'modHype', fight: { modifiers: { meterMul: 2 } } },
  glass: { key: 'modGlass', fight: { modifiers: { dmgMul: 1.35 } } },
  marathon: { key: 'modMarathon', fight: { roundTicks: 60 * 60 } },
};

export function dailyFor(date = new Date()) {
  const day = daySeed(date);
  const rng = makeRng(day * 2654435761);
  const me = rng.pick(PLAYABLE).id;
  let rival = rng.pick(PLAYABLE).id;
  if (rival === me) rival = PLAYABLE[(PLAYABLE.findIndex((r) => r.id === me) + 3) % PLAYABLE.length].id;
  if (day % 7 === 6) rival = 'corona';          // Sunday-ish: the champion visits
  const modKey = rng.pick(Object.keys(MODIFIERS));
  return { day, me, rival, modKey, seed: day };
}

export function dailyConfig(d) {
  const mod = MODIFIERS[d.modKey];
  return {
    seed: d.seed, ...mod.fight,
    a: { id: d.me, name: byId(d.me).name, stats: { power: 3, speed: 3, guard: 3, stamina: 3, spirit: 3 } },
    b: { id: d.rival, name: byId(d.rival).name, stats: { power: 4, speed: 4, guard: 4, stamina: 4, spirit: 4 }, mods: DIFFICULTY.normal },
  };
}

/** Score: a win is worth 1000 plus remaining Grinta and speed; a loss still scores the damage dealt. */
export function dailyScore(f, side = 0) {
  const me = f.fighters[side];
  const won = f.winner === side;
  const roundsLost = f.roundWinners.filter((w) => w !== side).length;
  const secs = f.tick / 60;
  if (!won) return Math.round(me.stats.dmgDealt * 3);
  return Math.round(1000 + (me.hp / me.hpMax) * 400 + Math.max(0, 240 - secs) * 2 + (roundsLost === 0 ? 300 : 0) + me.stats.counters * 40);
}
