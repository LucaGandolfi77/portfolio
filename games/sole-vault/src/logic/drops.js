/* Pack and crate rolls. Pure: give it the catalogue and an rng. */
import { weighted } from './rng.js';
import { RARITY_ORDER } from './catalog.js';

function table(cat, ref) {
  return typeof ref === 'string' ? cat.dropTables[ref] : ref;
}

export function pickSneaker(cat, rarity, theme, rng) {
  const share = cat.dropTables.themeShare ?? 1;
  const themed = theme ? cat.pools[`${theme}:${rarity}`] : null;
  const pool = themed?.length && rng() < share ? themed : cat.pools[`*:${rarity}`];
  return pool[Math.floor(rng() * pool.length)];
}

/** Opens one pack. `bentCorner` is accepted and deliberately ignored: the superstition has no effect. */
export function openPack(cat, packId, rng, { bentCorner = false } = {}) {
  void bentCorner;
  const dt = cat.dropTables;
  const god = rng() < dt.godPack.chance;
  const slots = god ? Array(5).fill(dt.godPack.table) : dt.packSlots.map((ref) => table(cat, ref));
  const cards = slots.map((t) => pickSneaker(cat, weighted(rng, t), packId, rng));
  return { cards, god, packId };
}

export function openCrate(cat, crateId, rng) {
  const crate = cat.crates.find((c) => c.id === crateId);
  if (!crate) throw new Error(`unknown crate ${crateId}`);
  const silica = rng() < (crate.silicaChance ?? 0);
  const cards = crate.slots.map((ref) => pickSneaker(cat, weighted(rng, table(cat, ref)), null, rng));
  return { cards, silica, crateId };
}

export function normalise(t) {
  const total = Object.values(t).reduce((s, w) => s + w, 0);
  return Object.fromEntries(RARITY_ORDER.map((r) => [r, (t[r] ?? 0) / total]));
}

/** Exact probabilities per slot (god pack included), for the odds screen and the tests. */
export function slotOdds(cat) {
  const dt = cat.dropTables;
  const g = dt.godPack.chance;
  const god = normalise(dt.godPack.table);
  return dt.packSlots.map((ref) => {
    const n = normalise(table(cat, ref));
    return Object.fromEntries(RARITY_ORDER.map((r) => [r, (1 - g) * n[r] + g * god[r]]));
  });
}

/** Expected number of cards of each rarity per pack. */
export function expectedPerPack(cat) {
  const out = Object.fromEntries(RARITY_ORDER.map((r) => [r, 0]));
  for (const slot of slotOdds(cat)) for (const r of RARITY_ORDER) out[r] += slot[r];
  return out;
}

/** Probability that a pack holds at least one card of `rarity`. */
export function chanceAtLeastOne(cat, rarity) {
  const dt = cat.dropTables;
  const g = dt.godPack.chance;
  const godP = normalise(dt.godPack.table)[rarity];
  const normalMiss = dt.packSlots.reduce((p, ref) => p * (1 - normalise(table(cat, ref))[rarity]), 1);
  const godMiss = (1 - godP) ** 5;
  return 1 - ((1 - g) * normalMiss + g * godMiss);
}
