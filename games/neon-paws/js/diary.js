/* Pip's diary: one short entry per day, written from what was done that day. No logging hooks: the game keeps a few running counters
   (cups of tea, games, cookies, riddles, flowers, letters, cats, dreams, hearts) and the diary compares them with the counters it saw
   the first time it was opened that day. Pure: counters, the day roll-over, and which lines make an entry (the screen is diaryui.js). */
export const KINDS = ['sips', 'games', 'cookies', 'riddles', 'picks', 'letters', 'cats', 'dreams', 'hearts'];
export const VARIANTS = 3, KEEP_DAYS = 30, MAX_LINES = 3;
const DAY = /^\d{4}-\d{2}-\d{2}$/, num = (v) => (Number.isFinite(v) && v > 0 ? Math.min(99999, Math.floor(v)) : 0);
export const dayOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The running counters, from whatever the game knows. Anything missing counts as 0. */
export function counters(x = {}) { const c = {}; for (const k of KINDS) c[k] = num(x[k]); return c; }
const cleanC = (c) => { const o = {}; for (const k of KINDS) if (num(c && c[k])) o[k] = num(c[k]); return o; };
export const emptyDiary = () => ({ base: null, days: {} });
export function cleanDiary(d) {
  const base = d && d.base && DAY.test(d.base.day) ? { day: d.base.day, c: counters(d.base.c) } : null, days = {};
  for (const [k, v] of Object.entries((d && d.days) || {}).filter(([k]) => DAY.test(k)).sort().slice(-KEEP_DAYS)) { const c = cleanC(v); if (Object.keys(c).length) days[k] = c; }
  return { base, days };
}
/** What grew since the base counters. */
export const deltaOf = (base, cur) => { const o = {}; for (const k of KINDS) { const d = num(cur && cur[k]) - num(base && base[k]); if (d > 0) o[k] = d; } return o; };
/** Opening the diary on a day: if the base is from an earlier day, that day's entry is saved and a new base is set. Never mutates. */
export function rollover(diary, today, cur) {
  const d = cleanDiary(diary), c = counters(cur);
  if (!DAY.test(today)) return d;
  if (!d.base) return { ...d, base: { day: today, c } };
  if (d.base.day === today) return d;
  const delta = deltaOf(d.base.c, c), days = { ...d.days }; if (Object.keys(delta).length) days[d.base.day] = delta;
  return cleanDiary({ base: { day: today, c }, days });
}
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
/** The lines of one entry: an opening, up to three things that happened (the biggest first), and a goodnight. [{ key, n }] */
export function compose(delta, day) {
  const h = hash(day), pick = (k, salt = 0) => `diary.${k}.${(h + salt) % VARIANTS}`;
  const done = KINDS.filter((k) => delta && delta[k] > 0).sort((a, b) => delta[b] - delta[a] || KINDS.indexOf(a) - KINDS.indexOf(b)).slice(0, MAX_LINES);
  if (!done.length) return [{ key: pick('open'), n: 0 }, { key: pick('quiet', 1), n: 0 }, { key: pick('end', 2), n: 0 }];
  return [{ key: pick('open'), n: 0 }, ...done.map((k, i) => ({ key: pick(k, i), n: delta[k] })), { key: pick('end', 2), n: 0 }];
}
/** The page: today first (written as it stands), then earlier days, newest first. [{ day, today, lines }] */
export function entries(diary, today, cur) {
  const d = rollover(diary, today, cur), live = deltaOf(d.base && d.base.c, counters(cur));
  return [{ day: today, today: true, lines: compose(live, today) }, ...Object.keys(d.days).sort().reverse().filter((k) => k !== today).map((k) => ({ day: k, today: false, lines: compose(d.days[k], k) }))];
}
export const dayLabel = (day, lang = 'en') => { const [y, m, dd] = String(day).split('-').map(Number); return new Date(y, m - 1, dd).toLocaleDateString(lang === 'it' ? 'it-IT' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); };
