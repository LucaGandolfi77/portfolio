/* The cookie jar: one little fortune a day, from the classics (all public domain, short, translated freely). No streaks: skip a week and
   nothing is lost, you simply find the next one. Pure: which fortune for which day, what you have kept, and the repair of the saved state. */
export const FORTUNES = [
  { id: 'horace', year: -23 }, { id: 'seneca', year: 65 }, { id: 'marcus', year: 170 }, { id: 'heraclitus', year: -500 },
  { id: 'epictetus', year: 108 }, { id: 'virgil', year: -19 }, { id: 'ovid', year: 12 }, { id: 'sappho', year: -600 },
  { id: 'aesop', year: -550 }, { id: 'homer', year: -720 }, { id: 'cicero', year: -46 }, { id: 'plato', year: -380 },
  { id: 'aristotle', year: -340 }, { id: 'catullus', year: -55 }, { id: 'dante', year: 1320 }, { id: 'dickinson', year: 1861 },
  { id: 'keats', year: 1818 }, { id: 'carroll', year: 1865 }, { id: 'shakespeare', year: 1611 }, { id: 'thoreau', year: 1854 },
  { id: 'basho', year: 1686 }, { id: 'lao', year: -500 }, { id: 'leopardi', year: 1819 }, { id: 'wilde', year: 1891 },
];
export const FORTUNE_IDS = FORTUNES.map((f) => f.id);
export const textKey = (id) => 'fortune.' + id, whoKey = (id) => 'fortune.' + id + '.who';
export const emptyJar = () => ({ day: '', got: [] });
/** A local calendar day as "YYYY-MM-DD". */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The jar from storage, repaired: a real day or empty, known ids, no repeats. */
export function cleanJar(j) {
  const got = [...new Set(Array.isArray(j && j.got) ? j.got : [])].filter((id) => FORTUNE_IDS.includes(id));
  return { day: j && typeof j.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(j.day) ? j.day : '', got };
}
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
/** Today's fortune: always the same for the same day and collection, a new one first, then any once you have them all. */
export function pickFor(day, got) {
  const have = new Set(got || []), fresh = FORTUNE_IDS.filter((id) => !have.has(id)), pool = fresh.length ? fresh : FORTUNE_IDS;
  return pool[hash(String(day)) % pool.length];
}
export const canBreak = (jar, today = dayKey()) => cleanJar(jar).day !== today;
/** Breaking today's cookie. { jar, id, fresh }; a second try the same day changes nothing. Never mutates. */
export function breakCookie(jar, today = dayKey()) {
  const cur = cleanJar(jar); if (cur.day === today) return { jar: cur, id: null, fresh: false };
  const id = pickFor(today, cur.got), fresh = !cur.got.includes(id);
  return { jar: { day: today, got: fresh ? [...cur.got, id] : cur.got }, id, fresh };
}
export const foundCount = (jar) => cleanJar(jar).got.length;
export const yearText = (y, lang = 'en') => (y < 0 ? `${-y} ${lang === 'it' ? 'a.C.' : 'BC'}` : `${y}`);
