import { news, tg } from './config.js';

const byId = new Map(news.map(item => [item.id, item]));
export const stories = state => state.ids.map(id => byId.get(id));
export const final = state => state.round === 6;
export const total = state => state.counts.reduce((sum, n) => sum + n, 0);
export const votes = n => n + (n === 1 ? ' voto' : ' voti');

function draw(excluded) {
  const pool = news.filter(item => !excluded.includes(item.id));
  const picks = [];
  while (picks.length < 3) {
    const index = Math.floor(Math.random() * pool.length);
    picks.push(pool.splice(index, 1)[0].id);
  }
  return picks;
}

function ballot(ids, round, past, finalists) {
  return { ids, round, past, finalists, counts: ids.map(() => 0), phase: 'vote', closedAt: null };
}

// 0 = edizione singola, 1–5 = selezioni, 6 = finale.
export function start(excluded = []) {
  return ballot(draw(excluded), 0, [], []);
}

export function valid(s) {
  if (!s || !['vote', 'pass', 'closed'].includes(s.phase)
      || !Number.isInteger(s.round) || s.round < 0 || s.round > 6) return false;
  const { ids, counts, past, finalists } = s;
  if (![ids, counts, past, finalists].every(Array.isArray)) return false;
  const played = Math.max(0, s.round - 1);
  if (past.length !== 3 * played || finalists.length < played || finalists.length > past.length) return false;
  if (![ids, past, finalists].every(list => new Set(list).size === list.length && list.every(id => byId.has(id)))) return false;
  if (!finalists.every(id => past.includes(id))) return false;
  for (let i = 0; i < past.length; i += 3) {
    if (!past.slice(i, i + 3).some(id => finalists.includes(id))) return false;
  }
  if (final(s) ? ids.length !== finalists.length || ids.some(id => !finalists.includes(id))
               : ids.length !== 3 || ids.some(id => past.includes(id))) return false;
  if (counts.length !== ids.length || !counts.every(n => Number.isSafeInteger(n) && n >= 0)
      || !Number.isSafeInteger(total(s)) || (s.phase !== 'vote' && !total(s))) return false;
  return s.phase === 'closed' ? Number.isFinite(s.closedAt) && !isNaN(new Date(s.closedAt)) : s.closedAt === null;
}

export function verdict(s) {
  if (s.phase !== 'closed' || !total(s)) throw new Error('Votazioni ancora aperte');
  const max = Math.max(...s.counts);
  const rows = stories(s).map((item, i) => ({
    ...item, count: s.counts[i], won: s.counts[i] === max,
    percent: Math.round(100 * s.counts[i] / total(s))
  })).sort((a, b) => b.count - a.count);
  const winners = rows.filter(row => row.won);
  const label = winners.length === 1 ? (final(s) ? tg.anno : tg.vincitore)
    : winners.length === 2 ? tg.pareggio : winners.length === 3 ? tg.triplo : 'Pari merito';
  const comment = winners.length === 1 ? winners[0].comment : tg.pari;
  return { rows, winners, label, comment, total: total(s), date: new Date(s.closedAt).toLocaleDateString('it-IT'), isFinal: final(s) };
}

export function move(s, action, index) {
  if (action === 'mode' && s.phase === 'vote' && s.round <= 1 && !total(s)) {
    return { ...s, round: s.round ? 0 : 1 };
  }
  if (action === 'vote' && s.phase === 'vote' && Number.isInteger(index) && index >= 0 && index < s.ids.length) {
    const counts = s.counts.slice();
    counts[index]++;
    return { ...s, counts, phase: 'pass' };
  }
  if (action === 'pass' && s.phase === 'pass') return { ...s, phase: 'vote' };
  if (action === 'close' && s.phase !== 'closed' && total(s)) {
    return { ...s, phase: 'closed', closedAt: Date.now() };
  }
  if (action === 'next' && s.phase === 'closed' && !final(s)) {
    if (!s.round) return start(s.ids);
    const past = [...s.past, ...s.ids];
    const finalists = [...s.finalists, ...verdict(s).winners.map(item => item.id)];
    return ballot(s.round === 5 ? finalists : draw(past), s.round + 1, past, finalists);
  }
  return s;
}
