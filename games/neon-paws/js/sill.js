/* The windowsill garden: four pots, five flowers, real time. Seeds grow while you are away (a few minutes to a few hours) and nothing
   ever wilts: come back next week and there are simply flowers. Watering speeds things up a little. Pure: growth, watering, picking.
   The screen is sillui.js, the drawings are sillart.js. */
export const POTS = 4;
export const KINDS = ['daisy', 'lavender', 'mint', 'sunflower', 'tulip'];
export const SEEDS_AT = { daisy: 0, lavender: 1, mint: 3, sunflower: 6, tulip: 10 };       // flowers picked so far
const MIN = 60 * 1000;
export const STAGE_AT = [0, 10 * MIN, 60 * MIN, 180 * MIN];                                // seed, sprout, bud, bloom
export const STAGES = ['seed', 'sprout', 'bud', 'bloom'];
export const WATER_GAP = 30 * MIN, WATER_BONUS = 20 * MIN;
export const emptySill = () => ({ pots: Array(POTS).fill(null), picked: {} });

const num = (v, d = 0) => (Number.isFinite(v) && v >= 0 ? v : d);
/** A sill from storage, repaired: four pots, known flowers, sane times, counts as whole numbers. */
export function cleanSill(s) {
  const pots = Array(POTS).fill(null); (Array.isArray(s && s.pots) ? s.pots : []).slice(0, POTS).forEach((p, i) => { if (p && KINDS.includes(p.k)) pots[i] = { k: p.k, t: num(p.t), w: Math.min(50, Math.floor(num(p.w))), lw: num(p.lw) }; });
  const picked = {}; for (const k of KINDS) { const n = Math.floor(num(s && s.picked && s.picked[k])); if (n > 0) picked[k] = Math.min(9999, n); }
  return { pots, picked };
}
export const totalPicked = (s) => Object.values(cleanSill(s).picked).reduce((a, b) => a + b, 0);
export const kindsPicked = (s) => Object.keys(cleanSill(s).picked).length;
export const seedsOwned = (s) => { const n = totalPicked(s); return KINDS.filter((k) => n >= SEEDS_AT[k]); };
/** Minutes grown: real time since planting plus what watering gave, never negative (a clock set back counts as just planted). */
export const grown = (pot, now = Date.now()) => (pot ? Math.max(0, now - pot.t) + pot.w * WATER_BONUS : 0);
export const stageOf = (pot, now = Date.now()) => { if (!pot) return -1; const g = grown(pot, now); let st = 0; STAGE_AT.forEach((a, i) => { if (g >= a) st = i; }); return st; };
/** The time until the next stage, in ms, or 0 at full bloom. */
export const untilNext = (pot, now = Date.now()) => { const st = stageOf(pot, now); return st < 0 || st >= 3 ? 0 : Math.max(0, STAGE_AT[st + 1] - grown(pot, now)); };
/** Planting a seed you have in an empty pot: { sill, ok }. */
export function plant(s, i, kind, now = Date.now()) {
  const c = cleanSill(s); if (!(i >= 0 && i < POTS) || c.pots[i] || !seedsOwned(c).includes(kind)) return { sill: c, ok: false };
  c.pots[i] = { k: kind, t: now, w: 0, lw: 0 }; return { sill: c, ok: true };
}
export const canWater = (pot, now = Date.now()) => !!pot && stageOf(pot, now) < 3 && now - pot.lw >= WATER_GAP;
export function water(s, i, now = Date.now()) { const c = cleanSill(s), p = c.pots[i]; if (!canWater(p, now)) return { sill: c, ok: false }; p.w += 1; p.lw = now; return { sill: c, ok: true }; }
/** Picking a bloom: the pot is empty again and the flower is counted. */
export function pick(s, i, now = Date.now()) { const c = cleanSill(s), p = c.pots[i]; if (!p || stageOf(p, now) < 3) return { sill: c, ok: false, kind: null, first: false }; c.pots[i] = null; const first = !c.picked[p.k]; c.picked[p.k] = (c.picked[p.k] || 0) + 1; return { sill: c, ok: true, kind: p.k, first }; }
export const minutesText = (ms) => { const m = Math.ceil(ms / MIN); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? (m % 60) + ' min' : ''}`.trim() : `${m} min`; };
