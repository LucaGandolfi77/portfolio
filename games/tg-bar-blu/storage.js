import { start, valid } from './game.js';

const legacy = 'tg-bar-blu:serata:v1';
export const key = 'tg-bar-blu:serata:v2';

export function decode(raw, old = false) {
  let s = JSON.parse(raw);
  if (old && s) {
    s = { phase: s.phase, counts: s.counts, ids: ['giacca', 'giro', 'conto'],
      round: 0, past: [], finalists: [], closedAt: s.phase === 'closed' ? Date.now() : null };
  }
  if (!valid(s)) throw new Error('Dati della serata non validi');
  return s;
}

let snapshot;
export function load() {
  snapshot = localStorage.getItem(key);
  if (snapshot !== null) return decode(snapshot);
  const previous = localStorage.getItem(legacy);
  const state = previous === null ? start() : decode(previous, true);
  save(state);
  if (previous !== null) localStorage.removeItem(legacy);
  return state;
}

export function save(state) {
  if (!valid(state)) throw new Error('Dati della serata non validi');
  if (localStorage.getItem(key) !== snapshot) return false;
  const raw = JSON.stringify(state);
  localStorage.setItem(key, raw);
  snapshot = raw;
  return true;
}
