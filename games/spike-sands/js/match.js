/* A whole match: the rules (rules.js) around a chain of rallies (rally.js). Pure and deterministic given a seed.
   step() returns the rally's events plus: score, setEnd, matchEnd, sideSwitch, serve (a new rally is ready) and over. */
import { createRally } from './rally.js';
import { createMatch, point, sideOf } from './rules.js';

/** athletes: [[statsA0, statsA1], [statsB0, statsB1]]; teams[i] may carry {human, bot, level}. */
export function createGame({ contacts, athletes, sets = 1, to = 21, seed = 1, human = [true, false], bot = null, level = 'pro', assist = 1, first = 0, flair = false, heatRate = 1 }) {
  const m = createMatch({ sets, to, first });
  const T = [0, 1].map((i) => ({ side: sideOf(m, i), human: human[i], bot: human[i] ? bot : null, level, assist: human[i] ? assist : 1, players: athletes[i].map((stats, k) => ({ stats, pos: [(k ? 1 : -1) * 1.5, sideOf(m, i) * 5.6] })) }));
  const rally = createRally({ contacts, teams: T, seed, flair, heatRate });
  const g = { m, rally, teams: T, clock: 0, wait: 0, pending: null, stats: { aces: 0, spikes: 0, errors: 0, points: [0, 0] } };
  const begin = (snap) => { for (let i = 0; i < 2; i++) T[i].side = sideOf(m, i); rally.start({ serving: m.serving, server: m.server[m.serving], snap }); g.pending = null; return { type: 'serve', team: m.serving, server: m.server[m.serving], sides: [T[0].side, T[1].side], snap }; };
  g.begin = begin;
  g.step = (dt, inputs = []) => {
    g.clock += dt; const out = [];
    if (m.over && !g.pending) return out;
    const ev = rally.step(dt, inputs); out.push(...ev);
    for (const e of ev) if (e.type === 'point') {
      g.stats.points[e.winner]++; if (e.reason === 'ace') g.stats.aces++; if (e.reason === 'out' || e.reason === 'net') g.stats.errors++;
      const rules = point(m, e.winner, e.reason); out.push(...rules); g.pending = rules;
    }
    if (g.pending && rally.done()) {
      const rules = g.pending; g.pending = null;
      if (m.over) out.push({ type: 'matchOver', winner: m.winner, score: [...m.score], won: [...m.won] });
      else out.push(begin(rules.some((x) => x.type === 'sideSwitch')));
    }
    return out;
  };
  return g;
}
