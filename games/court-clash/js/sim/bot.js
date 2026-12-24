/* Bot controller: reads match state, calls play(). Seeded, so headless runs are reproducible. */

import { makeRng } from '../core/rng.js';
import { CARD_BY_ID } from '../data/cards.js';
import { play, canPlay, unitById, ownHoop, MAX_ON_COURT, COURT } from './match.js';

export const DIFFICULTY = {
  facile: { think: 0.8, charge: 0.6, mistake: 0.3 },
  normale: { think: 0.45, charge: 1.0, mistake: 0.1 },
  difficile: { think: 0.28, charge: 1.45, mistake: 0.03 }
};

/** style: { save, roles:{role:weight}, tactics:0..1, deep:0..1 (0 = deploy near midline, 1 = near own hoop), lob:bool } */
export function createBot(team, style, difficulty = 'normale', seed = 7) {
  const d = DIFFICULTY[difficulty] || DIFFICULTY.normale;
  return { team, style, d, rng: makeRng(seed ^ (team * 7919)), timer: 0.8, target: style.save ?? 5 };
}

export function botThink(bot, m, dt) {
  bot.timer -= dt;
  if (bot.timer > 0 || m.over) return null;
  bot.timer = bot.d.think * (0.8 + bot.rng() * 0.4);
  const t = bot.team, st = bot.style, rng = bot.rng;
  const hand = m.hands[t].hand;
  const charge = m.charge[t];
  const mineOn = m.units.filter(u => u.team === t && !u.captain).length;
  const weHave = m.poss === t;
  const theyHave = m.poss === 1 - t;
  if (charge < Math.min(bot.target, 9.5) && !(theyHave && charge >= 3 && mineOn === 0)) return null;
  if (rng() < bot.d.mistake) { bot.target = 2 + rng() * 6; return null; }
  // score each card
  let best = null, bestScore = -1;
  hand.forEach((id, i) => {
    const c = CARD_BY_ID[id]; if (!c || c.cost > charge) return;
    let s = 1 + rng() * 0.6;
    if (c.kind === 'player') {
      s += (st.roles?.[c.role] ?? 0.5);
      if (mineOn >= MAX_ON_COURT) s -= 0.8;
      if (theyHave && (c.role === 'mastino' || c.role === 'pivot')) s += 0.6;
      if (weHave && (c.role === 'cecchino' || c.role === 'fulmine' || c.role === 'regista')) s += 0.5;
      s += c.cost * 0.12;
    } else {
      s += (st.tactics ?? 0.3) * 1.5 - 0.6;
      if (c.effect === 'lob') s += weHave && mineOn > 0 ? 1.2 : -9;
      if (c.effect === 'press') s += theyHave ? 0.7 : -1;
      if (c.effect === 'speed') s += weHave ? 0.4 : -0.3;
      if (c.effect === 'screen') s += weHave ? 0.5 : -0.4;
      if (c.effect === 'timeout') s += weHave && m.shotClock < 4 ? 1 : mineOn >= 2 ? 0 : -0.8;
    }
    if (s > bestScore) { bestScore = s; best = { i, c }; }
  });
  if (!best) return null;
  const pos = placeFor(bot, m, best.c);
  const r = play(m, t, best.i, pos.x, pos.y);
  bot.target = (st.save ?? 5) + (rng() - 0.5) * 2;
  return r.ok ? { card: best.c.id, ...pos } : null;
}

function placeFor(bot, m, c) {
  const t = bot.team, rng = bot.rng;
  const hoop = ownHoop(t); const dirIn = t === 0 ? 1 : -1;
  const holder = unitById(m, m.ball.holder);
  if (c.kind === 'tactic') {
    if (c.effect === 'press' && holder) return { x: holder.x, y: holder.y };
    return { x: 7.5, y: COURT.h / 2 };
  }
  const deep = bot.style.deep ?? 0.5;
  let x = 2 + rng() * 11;
  let y = hoop.y + dirIn * (2 + (1 - deep) * 9 + rng() * 2);
  if (holder && holder.team !== t && (c.role === 'mastino' || c.role === 'pivot')) {
    // step in front of the carrier, inside our half
    x = holder.x; y = holder.y - dirIn * 1.2;
  }
  if (c.role === 'cecchino') x = rng() < 0.5 ? 1.5 : 13.5;
  const half = COURT.h / 2;
  y = t === 0 ? Math.min(y, half - 0.7) : Math.max(y, half + 0.7);
  y = Math.max(0.6, Math.min(COURT.h - 0.6, y));
  return { x: Math.max(0.6, Math.min(14.4, x)), y };
}

export { canPlay };
