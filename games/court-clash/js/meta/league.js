/* Shadow League: invented clubs, simulated by the real match engine. The player may predict results
 * with in-game coins. A round is played after the player finishes ROUND_EVERY of their own matches,
 * so league coins are always tied to playing, and there is no clock to chase. */

import { LEAGUE_TEAMS } from '../data/bots.js';
import { LEAGUE_P } from '../data/league-odds.js';
import { runMatch, coachSide } from '../sim/headless.js';
import { hashSeed } from '../core/rng.js';
import { oddsFor, maxStake, clampStake, settleStake } from './economy.js';

export const ROUND_EVERY = 2;
export const ROUNDS = LEAGUE_TEAMS.length - 1;

export function teamSide(id) {
  const t = LEAGUE_TEAMS.find(x => x.id === id);
  return { ...coachSide(t.coach, t.level), difficulty: 'normale' };
}

/** circle-method round robin */
export function fixturesFor(round) {
  const ids = LEAGUE_TEAMS.map(t => t.id);
  const n = ids.length; const r = round % (n - 1);
  const rot = [ids[0], ...ids.slice(1).slice(r), ...ids.slice(1).slice(0, r)];
  const out = [];
  for (let i = 0; i < n / 2; i++) { const a = rot[i], b = rot[n - 1 - i]; out.push(i % 2 === r % 2 ? [a, b] : [b, a]); }
  return out;
}

export function probability(a, b) {
  const k = `${a}|${b}`; if (LEAGUE_P[k] != null) return LEAGUE_P[k];
  const k2 = `${b}|${a}`; if (LEAGUE_P[k2] != null) return 1 - LEAGUE_P[k2];
  return 0.5;
}

export function ensureLeague(state) {
  if (state.league && state.league.fixtures) return state.league;
  const prev = state.league || {};
  state.league = { season: prev.season || 1, round: prev.round || 0, progress: 0, table: prev.table || emptyTable(), picks: {}, last: prev.last || null, fixtures: null };
  openRound(state);
  return state.league;
}

function emptyTable() { return Object.fromEntries(LEAGUE_TEAMS.map(t => [t.id, { w: 0, l: 0, d: 0, pf: 0, pa: 0 }])); }

function openRound(state) {
  const L = state.league;
  L.fixtures = fixturesFor(L.round).map(([a, b]) => { const p = probability(a, b); return { a, b, p, oa: oddsFor(p), ob: oddsFor(1 - p) }; });
  L.picks = {}; L.progress = 0;
}

export function roundStakeTotal(L) { return Object.values(L.picks).reduce((a, p) => a + p.stake, 0); }

/** Place or change a prediction. Coins are reserved (removed) now and settled when the round is played. */
export function pick(state, idx, side, stake) {
  const L = ensureLeague(state);
  if (!state.settings.staking) return { ok: false, why: 'off' };
  const f = L.fixtures[idx]; if (!f || (side !== 'a' && side !== 'b')) return { ok: false, why: 'bad' };
  const prev = L.picks[idx]; if (prev) { state.coins += prev.stake; delete L.picks[idx]; }
  const budget = maxStake(state.coins + roundStakeTotal(L)) - roundStakeTotal(L);
  const s = Math.min(clampStake(stake, state.coins + roundStakeTotal(L)), budget);
  if (s <= 0) return { ok: false, why: 'cap' };
  state.coins -= s;
  L.picks[idx] = { side, stake: s, odds: side === 'a' ? f.oa : f.ob };
  return { ok: true, stake: s };
}

export function unpick(state, idx) {
  const L = ensureLeague(state); const p = L.picks[idx]; if (!p) return false;
  state.coins += p.stake; delete L.picks[idx]; return true;
}

/** Called after each of the player's own matches. Returns a round report when a round was played. */
export function advance(state) {
  const L = ensureLeague(state);
  L.progress++;
  if (L.progress < ROUND_EVERY) return null;
  const report = { round: L.round, season: L.season, games: [], net: 0 };
  L.fixtures.forEach((f, i) => {
    const seed = hashSeed(`league-${L.season}-${L.round}-${i}`);
    const r = runMatch(teamSide(f.a), teamSide(f.b), seed);
    const outcome = r.winner === null ? 'draw' : r.winner === 0 ? 'a' : 'b';
    const ta = L.table[f.a], tb = L.table[f.b];
    ta.pf += r.score[0]; ta.pa += r.score[1]; tb.pf += r.score[1]; tb.pa += r.score[0];
    if (outcome === 'a') { ta.w++; tb.l++; } else if (outcome === 'b') { tb.w++; ta.l++; } else { ta.d++; tb.d++; }
    const p = L.picks[i]; let net = 0;
    if (p) {
      const res = outcome === 'draw' ? 'draw' : outcome === p.side ? 'win' : 'loss';
      net = settleStake(p.stake, p.odds, res);
      state.coins += p.stake + net; state.stats.leagueNet = (state.stats.leagueNet || 0) + net; report.net += net;
    }
    report.games.push({ ...f, score: r.score, outcome, seed, pick: p || null, net });
  });
  L.last = report;
  L.round++;
  if (L.round >= ROUNDS) { L.round = 0; L.season++; L.champion = standings(L)[0]?.id; L.table = emptyTable(); }
  openRound(state);
  return report;
}

export function standings(L) {
  return Object.entries(L.table).map(([id, r]) => ({ id, ...r, pts: r.w * 2 + r.d })).sort((a, b) => b.pts - a.pts || (b.pf - b.pa) - (a.pf - a.pa));
}
