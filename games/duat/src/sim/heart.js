/* Heart Weight: what your deeds do to the heart that will be weighed against the Feather of Ma'at.
   A new Ba starts with a little weight (a whole life of small things); confessions lighten it,
   chaos spells and killing passive souls make it heavier. Pure logic. */

export const START_WEIGHT = 3;
export const DEEDS = {
  chaosSpell: 1,
  killPassive: 3,
  cruelWords: 2,
  stealScroll: 2,
  takeIsfetScroll: 1,
  confession: -0.25,
  mercy: -1,
  honestFare: -0.5,
  nameGiven: -0.35,
  freed: -0.75,
  abandon: 1.5,
};

export const LIGHTEST = -4;
export const FEATHER_MASS = 1;
export const BALANCE_TOLERANCE = 0.03;

export function addDeed(state, deed) {
  const w = DEEDS[deed];
  if (w === undefined) throw new Error(`unknown deed ${deed}`);
  /* kindness is not a purse: past a point it stops paying for what you do next */
  state.heart = Math.max(LIGHTEST, Math.round((state.heart + w) * 100) / 100);
  state.deeds = state.deeds || {};
  state.deeds[deed] = (state.deeds[deed] || 0) + 1;
  return state.heart;
}

/* 'light' hearts would pass the Weighing today; 'heavy' ones would feed Ammit. */
export function tier(weight) {
  if (weight <= 0.5) return 'light';
  if (weight <= 6) return 'clouded';
  return 'heavy';
}

export const heartMass = weight => Math.max(0.85, FEATHER_MASS + 0.06 * weight);

/* The verdict of the Weighing. `adjust` comes from amulets (the Feather Amulet lightens). */
export function weigh(weight, { spell30b = false, adjust = 0 } = {}) {
  const w = weight + adjust;
  if (spell30b) return { outcome: 'secret', heart: FEATHER_MASS, feather: FEATHER_MASS, weight: w };
  const heart = heartMass(w);
  const outcome = heart <= FEATHER_MASS + BALANCE_TOLERANCE ? 'aaru' : 'devoured';
  return { outcome, heart, feather: FEATHER_MASS, weight: w };
}
