// Saved data. Everything of this version lives under one key; the keys of the old
// "Forza 4" are read once and never deleted.
export const KEY = 'quota4.save.v1';
const num = v => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };
const read = (ls, k) => { try { const v = JSON.parse(ls.getItem(k)); return v && typeof v === 'object' ? v : null; } catch { return null; } };

export const blank = () => ({
  v: 1, lang: null, settings: { sound: true, music: true, quality: 'auto', calm: false },
  stars: {}, played: {}, stats: { win: 0, loss: 0, draw: 0, two: 0 }, turnFirst: 1,
  daily: { done: {}, last: 0, streak: 0, best: 0 }, extra: 0, old: null, match: null, seen: {},
});

/** Totals of the old game, from whichever old key exists. */
export function readOld(ls) {
  const s = read(ls, 'forza4_state_v2'), flat = read(ls, 'forza4_scores'), camp = read(ls, 'forza4.campaign.v1');
  if (!s && !flat && !camp) return null;
  const out = { win: 0, loss: 0, draw: 0, best: 0, rating: camp ? num(camp.rating) : 0 };
  if (s?.stats) { for (const k of ['easy', 'medium', 'hard']) { const r = s.stats[k] || {}; out.win += num(r.win); out.loss += num(r.loss); out.draw += num(r.draw); } out.best = num(s.bestStreak); }
  else if (flat) { out.win = num(flat.player); out.loss = num(flat.ai); out.draw = num(flat.draws); }
  return out;
}

export function load(ls) {
  const raw = read(ls, KEY), base = blank();
  if (!raw) {
    base.old = readOld(ls); const s = read(ls, 'forza4_state_v2');
    if (s?.settings) { base.settings.sound = s.settings.sound !== false; base.settings.calm = !!s.settings.reduceMotion; }
    return base;
  }
  const d = { ...base, ...raw };
  for (const k of ['settings', 'stats', 'daily']) d[k] = { ...base[k], ...(raw[k] && typeof raw[k] === 'object' ? raw[k] : {}) };
  for (const k of ['stars', 'played', 'seen']) if (!d[k] || typeof d[k] !== 'object') d[k] = {};
  if (!d.daily.done || typeof d.daily.done !== 'object') d.daily.done = {};
  for (const k of ['win', 'loss', 'draw', 'two']) d.stats[k] = num(d.stats[k]);
  return d;
}
export function save(ls, d) { try { ls.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } }

/** Miraggio Pass looks at these two old keys to know that the game has been played. */
export function tellMiraggio(ls, lang, outcome) {
  try {
    ls.setItem('forza4_lang', lang); if (!outcome) return;
    const s = read(ls, 'forza4_scores') || {}, k = { win: 'player', loss: 'ai', draw: 'draws' }[outcome];
    ls.setItem('forza4_scores', JSON.stringify({ ...s, player: num(s.player), ai: num(s.ai), draws: num(s.draws), [k]: num(s[k]) + 1 }));
  } catch { /* storage full or blocked */ }
}

export const dayNumber = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
export function solveDaily(d, day) {
  if (d.daily.done[day]) return false;
  d.daily.done[day] = 1; d.daily.streak = d.daily.last === day - 1 ? d.daily.streak + 1 : 1; d.daily.last = day; d.daily.best = Math.max(d.daily.best, d.daily.streak);
  const keys = Object.keys(d.daily.done).sort((a, b) => a - b); while (keys.length > 400) delete d.daily.done[keys.shift()];
  return true;
}
export const streakNow = (d, day) => d.daily.last >= day - 1 ? d.daily.streak : 0;

/** Three snowflakes per hut: a classic win, a thaw win, a win without undo or hints. */
export function award(d, id, { variant, helped }) {
  const s = d.stars[id] ||= [0, 0, 0], before = s.slice(); s[variant === 'thaw' ? 1 : 0] = 1; if (!helped) s[2] = 1;
  return s.map((v, i) => v && !before[i] ? i : -1).filter(i => i >= 0);
}
export const wonAt = (d, id) => !!d.stars[id]?.some(Boolean);
