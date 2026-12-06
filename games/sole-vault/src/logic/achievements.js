/* Achievements. Secret ones are listed as "???" until unlocked. */

export const ACHIEVEMENTS = [
  { id: 'first-rip', name: 'Fresh Out the Foil', about: 'Rip your first pack.' },
  { id: 'ten-rips', name: 'Foil Fingers', about: 'Rip ten packs.' },
  { id: 'first-crate', name: 'Lid Lifter', about: 'Open a crate.' },
  { id: 'first-collab', name: 'Two Names, One Shoe', about: 'Pull a Collab.' },
  { id: 'first-grail', name: 'One of One', about: 'Pull a 1-of-1 Grail.' },
  { id: 'half-binder', name: 'Half a Wall', about: 'Own 22 different sneakers.' },
  { id: 'full-binder', name: 'The Whole Vault', about: 'Own every sneaker.' },
  { id: 'first-win', name: 'Fit Check Passed', about: 'Win a Drip Battle.' },
  { id: 'week-sweep', name: 'Monday to Friday', about: 'Beat all five weekday rivals in one week.' },
  { id: 'wall-full', name: 'Lit Up', about: 'Fill all twelve cases on a wall.' },
  { id: 'flair', name: 'Lace Swap', about: 'Apply a flair.' },
  { id: 'raffle', name: 'Luck of the Draw', about: 'Win a card in a Raffle Pick.' },
  { id: 'archive', name: 'Footnotes', about: 'Read five Archive entries.' },
  { id: 'god-pack', name: 'Sirens', about: 'Open a god pack.', secret: true },
  { id: 'silica', name: 'Do Not Eat', about: 'Find the silica gel.', secret: true },
  { id: 'league-fine', name: 'Pay the Fine', about: 'Pull the shoe the league fined.', secret: true },
  { id: 'uv', name: 'Legit Check', about: 'Shine UV light on a card.', secret: true },
  { id: 'smell', name: 'Nose Knows', about: 'Smell-test a pair.', secret: true },
];

export function unlock(state, id, now = Date.now()) {
  if (state.achievements[id] || !ACHIEVEMENTS.some((a) => a.id === id)) return false;
  state.achievements[id] = now;
  return true;
}

/** Collection-driven achievements, checked after every pull. */
export function checkCollection(state, cat, now) {
  const owned = Object.keys(state.collection);
  const out = [];
  const has = (r) => owned.some((sku) => cat.get(sku)?.rarity === r);
  if (has('COLLAB') && unlock(state, 'first-collab', now)) out.push('first-collab');
  if (has('GRAIL') && unlock(state, 'first-grail', now)) out.push('first-grail');
  if (owned.length >= 22 && unlock(state, 'half-binder', now)) out.push('half-binder');
  if (owned.length >= cat.sneakers.length && unlock(state, 'full-binder', now)) out.push('full-binder');
  return out;
}
