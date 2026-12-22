/* Two extra ways to play. King of the Beach: one short set after another against stronger and stronger pairs, until you lose.
   The Daily Challenge: the same match for everybody on a given day, with a twist and a score to share. Pure. */
import { rng } from './drill.js';
import { ATHLETES } from './roster.js';

const IDS = ATHLETES.map((a) => a.id), BEACHES = ['day', 'sunset', 'night'];
export const KING_TO = 5;
/** The n-th rival pair (n from 0): two athletes not on the player's team, a beach and a level that rises. */
export function kingRound(n, taken = []) {
  const free = IDS.filter((i) => !taken.includes(i)), a = free[n % free.length], b = free[(n + 1 + Math.floor(n / free.length)) % free.length];
  return { beach: BEACHES[n % 3], level: n < 2 ? 'rookie' : n < 5 ? 'pro' : 'legend', foes: a === b ? [a, free[(n + 2) % free.length]] : [a, b], to: KING_TO, round: n };
}

export const TWISTS = ['blaze', 'swift', 'giants', 'servers'];
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The challenge of a day ('YYYY-MM-DD'): athletes, beach, level, twist and seed all follow from the date. */
export function daily(key) {
  let h = 7; for (const c of key) h = (h * 31 + c.charCodeAt(0)) % 2147483647;
  const r = rng(h || 1), pool = [...IDS], draw = () => pool.splice(Math.floor(r() * pool.length), 1)[0]; for (let i = 0; i < 5; i++) r();
  const me = draw(), mate = draw(), foes = [draw(), draw()];
  return { key, me, mate, foes, beach: BEACHES[Math.floor(r() * 3)], level: r() < 0.6 ? 'pro' : 'legend', twist: TWISTS[Math.floor(r() * TWISTS.length)], to: 7, seed: 1 + (h % 60000) };
}
/** What a twist does to every athlete's stats. */
export function twistStats(stats, twist) {
  const up = (k, n) => Math.min(5, stats[k] + n);
  if (twist === 'swift') return { ...stats, speed: 5 };
  if (twist === 'giants') return { ...stats, power: up('power', 2), jump: 5 };
  if (twist === 'servers') return { ...stats, style: 'server' };
  return { ...stats };
}
export const heatRate = (twist) => (twist === 'blaze' ? 2.2 : 1);
/** The daily score: winning matters most, then the margin and the quality of play. Never below zero. */
export const dailyScore = ({ won, score, aces = 0, stuffs = 0, perfects = 0, fires = 0, errors = 0 }) => Math.max(0, (won ? 1000 : 0) + (score[0] - score[1]) * 50 + perfects * 10 + aces * 60 + stuffs * 60 + fires * 40 - errors * 15);
