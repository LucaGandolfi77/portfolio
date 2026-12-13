/* The school calendar: real weekdays, American holidays, seasons, exam weeks. Pure functions, no DOM.
   Day 0 is the first day of the transfer student's first semester (Tue 8 Sep 2026). The campaign runs to graduation (Fri 4 Jun 2027);
   winter break is skipped by the story beat that closes the fall semester. */
export const START = '2026-09-08';
export const CAMPAIGN_END = '2027-06-04';
const MS = 86400000;
export const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const isoOf = (t) => new Date(t).toISOString().slice(0, 10);
export const dayOfISO = (s) => Math.round((parseISO(s) - parseISO(START)) / MS);
export const isoOfDay = (i) => isoOf(parseISO(START) + i * MS);
export const CAMPAIGN_DAYS = dayOfISO(CAMPAIGN_END) + 1;
export const DOW = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
export const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Holidays and school events by date. kind: 'holiday' (no school), 'event' (school open, something happens), 'half' (early dismissal). */
export const HOLIDAYS = {
  '2026-09-07': { id: 'labor', kind: 'holiday' },
  '2026-10-09': { id: 'homecoming_game', kind: 'event', icon: '🏈' },
  '2026-10-10': { id: 'homecoming_dance', kind: 'event', icon: '🪩' },
  '2026-10-12': { id: 'fall_break', kind: 'holiday' },
  '2026-10-31': { id: 'halloween', kind: 'event', icon: '🎃' },
  '2026-11-11': { id: 'veterans', kind: 'holiday' },
  '2026-11-25': { id: 'turkey_eve', kind: 'half' },
  '2026-11-26': { id: 'thanksgiving', kind: 'holiday', icon: '🦃' },
  '2026-11-27': { id: 'black_friday', kind: 'holiday' },
  '2026-12-12': { id: 'winter_formal', kind: 'event', icon: '❄️' },
  '2026-12-18': { id: 'last_day', kind: 'event', icon: '🔔' },
  '2026-12-24': { id: 'christmas_eve', kind: 'holiday' },
  '2027-01-01': { id: 'new_year', kind: 'holiday', icon: '🎆' },
  '2027-01-18': { id: 'mlk', kind: 'holiday' },
  '2027-02-14': { id: 'valentines', kind: 'event', icon: '💌' },
  '2027-02-15': { id: 'presidents', kind: 'holiday' },
  '2027-03-22': { id: 'spring_break', kind: 'holiday', icon: '🌴' },
  '2027-05-07': { id: 'prom', kind: 'event', icon: '👗' },
  '2027-06-04': { id: 'graduation', kind: 'event', icon: '🎓' },
};
export const EXAMS = {
  '2026-10-20': 'midterm', '2026-10-21': 'midterm', '2026-10-22': 'midterm',
  '2026-12-15': 'finals', '2026-12-16': 'finals', '2026-12-17': 'finals',
  '2027-03-09': 'midterm', '2027-03-10': 'midterm', '2027-03-11': 'midterm',
  '2027-06-01': 'finals', '2027-06-02': 'finals', '2027-06-03': 'finals',
};
export const BREAKS = [['2026-12-19', '2027-01-03'], ['2027-03-22', '2027-03-26']];   // winter break (skipped by a story beat) and spring break week

export function seasonOf(iso) {
  const m = Number(iso.slice(5, 7));
  if (m >= 9 && m <= 11) return 'fall';
  if (m === 12 || m <= 2) return 'winter';
  if (m <= 5) return 'spring';
  return 'summer';
}

export function weatherOf(iso, seed = 0) {
  let h = 2166136261 >>> 0; const s = iso + seed;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  const r = (h % 1000) / 1000, season = seasonOf(iso);
  if (season === 'winter') return r < 0.35 ? 'snow' : r < 0.6 ? 'cloudy' : 'clear';
  if (season === 'fall') return r < 0.22 ? 'rain' : r < 0.5 ? 'cloudy' : 'clear';
  return r < 0.15 ? 'rain' : r < 0.35 ? 'cloudy' : 'clear';
}

export function info(day, seed = 0) {
  const iso = isoOfDay(day), t = parseISO(iso), d = new Date(t);
  const dow = d.getUTCDay(), weekend = dow === 0 || dow === 6;
  const hol = HOLIDAYS[iso] || null;
  const inBreak = BREAKS.some(([a, b]) => iso >= a && iso <= b);
  const school = !weekend && !inBreak && !(hol && hol.kind === 'holiday');
  const free = !school;                      // weekend/holiday: three free slots
  const slots = free ? ['morning', 'afternoon', 'evening'] : (hol && hol.kind === 'half' ? ['afternoon', 'evening'] : ['after', 'evening']);
  return {
    day, iso, year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, date: d.getUTCDate(), dow, dowName: DOW[dow], weekend,
    school, free, holiday: hol, exam: school ? EXAMS[iso] || null : null, slots, season: seasonOf(iso), weather: weatherOf(iso, seed),
  };
}
export const isLastDay = (day) => day >= CAMPAIGN_DAYS - 1;

/** Month grid for the calendar screen: weeks of 7 cells (null for blanks). */
export function monthGrid(year, month) {
  const first = new Date(Date.UTC(year, month - 1, 1)), n = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells = []; for (let i = 0; i < first.getUTCDay(); i++) cells.push(null);
  for (let d = 1; d <= n; d++) cells.push(d);
  while (cells.length % 7) cells.push(null);
  return cells;
}
export const dayOfYMD = (y, m, d) => dayOfISO(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
