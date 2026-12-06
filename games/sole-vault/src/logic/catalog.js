/* Read-only helpers over data/sneakers.json. */

export const RARITY_ORDER = ['GR', 'QS', 'T0', 'COLLAB', 'SAMPLE', 'FNF', 'GRAIL'];
export const STATS = ['hype', 'heritage', 'comfort', 'craft'];
export const STAT_LABEL = { hype: 'HYPE', heritage: 'HERITAGE', comfort: 'COMFORT', craft: 'CRAFTSMANSHIP' };

export function indexCatalog(cat) {
  const bySku = new Map(cat.sneakers.map((s) => [s.sku, s]));
  const rarity = new Map(cat.rarities.map((r) => [r.id, r]));
  const pools = {};
  for (const s of cat.sneakers) {
    (pools[`${s.theme}:${s.rarity}`] ||= []).push(s.sku);
    (pools[`*:${s.rarity}`] ||= []).push(s.sku);
  }
  return Object.assign(cat, {
    bySku, rarityInfo: rarity, pools,
    get: (sku) => bySku.get(sku),
    rank: (id) => RARITY_ORDER.indexOf(id),
  });
}

export function rarityRank(id) {
  return RARITY_ORDER.indexOf(id);
}

export function atLeast(id, floor) {
  return rarityRank(id) >= rarityRank(floor);
}

export function brandName(cat, s) {
  return cat.brands[s.brand]?.name ?? s.brand;
}

export function fullName(s) {
  return `${s.name} “${s.colourway}”`;
}

/** Checks the catalogue the game depends on. Returns a list of problems (empty = fine). */
export function validateCatalog(cat, silhouettes) {
  const out = [];
  const skus = new Set();
  if (cat.sneakers.length < 40) out.push(`only ${cat.sneakers.length} sneakers`);
  for (const s of cat.sneakers) {
    if (skus.has(s.sku)) out.push(`duplicate sku ${s.sku}`);
    skus.add(s.sku);
    if (!/^[A-Z]{3}-[A-Z0-9]{4,6}-\d{3}$/.test(s.sku)) out.push(`bad sku ${s.sku}`);
    if (!cat.brands[s.brand]) out.push(`${s.sku}: unknown brand`);
    if (!cat.designers[s.designer]) out.push(`${s.sku}: unknown designer`);
    if (s.collab && !cat.collabs[s.collab]) out.push(`${s.sku}: unknown collab`);
    if (!RARITY_ORDER.includes(s.rarity)) out.push(`${s.sku}: unknown rarity`);
    if (!cat.synergies.includes(s.synergy)) out.push(`${s.sku}: unknown synergy`);
    if (silhouettes && !silhouettes.types[s.silhouette]) out.push(`${s.sku}: unknown silhouette`);
    for (const k of STATS) if (!(s.stats[k] >= 1 && s.stats[k] <= 99)) out.push(`${s.sku}: stat ${k}`);
    if (!cat.packs.some((p) => p.id === s.theme)) out.push(`${s.sku}: unknown theme`);
  }
  for (const p of cat.packs) {
    for (const r of RARITY_ORDER) {
      if (!cat.sneakers.some((s) => s.theme === p.id && s.rarity === r)) out.push(`pack ${p.id} has no ${r}`);
    }
  }
  return out;
}
