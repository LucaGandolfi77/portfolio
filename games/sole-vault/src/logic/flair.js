/* Lace Swap: duplicates give lace points, lace points unlock flair, flair goes on any owned card. */

export function flairDef(cat, id) {
  return cat.flair.find((f) => f.id === id);
}

export function unlockFlair(state, cat, id) {
  const def = flairDef(cat, id);
  if (!def) return { ok: false, reason: 'unknown' };
  if (state.flairUnlocked.includes(id)) return { ok: false, reason: 'owned' };
  if (state.lacePoints < def.cost) return { ok: false, reason: 'points' };
  state.lacePoints -= def.cost;
  state.flairUnlocked.push(id);
  return { ok: true };
}

/** Turns a flair on or off for one card. Returns the new on/off value, or null if not allowed. */
export function toggleFlair(state, sku, id) {
  const entry = state.collection[sku];
  if (!entry || !state.flairUnlocked.includes(id)) return null;
  const i = entry.flair.indexOf(id);
  if (i >= 0) entry.flair.splice(i, 1);
  else entry.flair.push(id);
  return i < 0;
}

export function flairOf(state, sku) {
  return state.collection[sku]?.flair ?? [];
}
