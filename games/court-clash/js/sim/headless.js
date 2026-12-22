/* Run whole bot-vs-bot matches without rendering: used for odds, the Shadow League and tests. */

import { createMatch, step, DT, drainEvents } from './match.js';
import { createBot, DIFFICULTY } from './bot.js';
import { COACH_BY_ID } from '../data/bots.js';
import { hashSeed } from '../core/rng.js';

export function levelsFor(deck, level) { return Object.fromEntries(deck.map(id => [id, level])); }

/** side: { deck, style, level, difficulty } */
export function runMatch(a, b, seed = 1, keepEvents = false) {
  const diffA = DIFFICULTY[a.difficulty || 'normale'], diffB = DIFFICULTY[b.difficulty || 'normale'];
  const m = createMatch({
    seed, decks: [a.deck, b.deck],
    levels: [a.levels || levelsFor(a.deck, a.level || 1), b.levels || levelsFor(b.deck, b.level || 1)],
    captainLevel: [a.level || 1, b.level || 1], chargeMult: [diffA.charge, diffB.charge]
  });
  const bots = [createBot(0, a.style, a.difficulty, seed + 11), createBot(1, b.style, b.difficulty, seed + 23)];
  const events = [];
  let guard = 0;
  while (!m.over && guard++ < 20000) {
    bots[0] && botTick(bots[0], m); bots[1] && botTick(bots[1], m);
    step(m);
    const ev = drainEvents(m); if (keepEvents) events.push(...ev);
  }
  return { score: m.score.slice(), winner: m.winner, ot: m.ot, stats: m.stats, events, t: m.t, log: m.log };
}

import { botThink } from './bot.js';
function botTick(bot, m) { botThink(bot, m, DT); }

export function coachSide(coachId, level = 1, difficulty = 'normale') {
  const c = COACH_BY_ID[coachId];
  return { deck: c.deck, style: c.style, level, difficulty };
}

/** Monte Carlo win probability for side a vs side b. Draws count half. */
export function estimate(a, b, n = 40, salt = 'est') {
  let w = 0, pts = [0, 0];
  for (let i = 0; i < n; i++) {
    // alternate sides to cancel any home bias
    const flip = i % 2 === 1;
    const r = flip ? runMatch(b, a, hashSeed(`${salt}-${i}`)) : runMatch(a, b, hashSeed(`${salt}-${i}`));
    const winA = flip ? r.winner === 1 : r.winner === 0;
    const draw = r.winner === null;
    w += winA ? 1 : draw ? 0.5 : 0;
    pts[0] += flip ? r.score[1] : r.score[0]; pts[1] += flip ? r.score[0] : r.score[1];
  }
  return { p: w / n, avg: [pts[0] / n, pts[1] / n] };
}
