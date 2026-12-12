/* Real seasons. Pure: which season it is (from the date, or chosen), the little colour shift it gives the outdoors,
   and what drifts through the air (petals, pollen, leaves, snow). Cosy places indoors never change. */
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const SEASON_SETTINGS = ['auto', 'off', ...SEASONS];
/** Months are 0-11. Northern hemisphere: March-May spring, June-August summer, September-November autumn, December-February winter. */
export function seasonOf(date = new Date()) { const m = date.getMonth(); return m >= 2 && m <= 4 ? 'spring' : m >= 5 && m <= 7 ? 'summer' : m >= 8 && m <= 10 ? 'autumn' : 'winter'; }
/** 'auto' follows the date, 'off' is the plain look (null), a name picks it. Anything else counts as auto. */
export function resolveSeason(setting, date = new Date()) { return setting === 'off' ? null : SEASONS.includes(setting) ? setting : seasonOf(date); }
/** The weeks around Christmas and New Year: warm gold sparkles join the snow. */
export const festive = (date = new Date()) => { const m = date.getMonth(), d = date.getDate(); return (m === 11 && d >= 15) || (m === 0 && d <= 6); };

/* tint: colour multiplier for sky and fog (kept gentle); kind: what drifts; rate: motes per second near Pip. */
export const LOOKS = {
  spring: { tint: [1.04, 1.0, 1.05], kind: 'blossom', rate: 6 },
  summer: { tint: [1.06, 1.03, 0.94], kind: 'pollen', rate: 4 },
  autumn: { tint: [1.08, 0.94, 0.83], kind: 'leaf', rate: 6 },
  winter: { tint: [0.91, 0.97, 1.09], kind: 'snow', rate: 14 },
};
/** The grade with the season's tint on top. Indoors it comes back untouched; a missing season too. Never mutates. */
export function seasonGrade(grade, season, indoor = null) {
  const L = season && LOOKS[season]; if (!grade || !L || indoor) return grade;
  return { ...grade, tint: grade.tint.map((v, i) => v * L.tint[i]) };
}
