/** The little shop: what the money of the odd jobs is for. Only looks and sounds: nothing here makes anyone faster. */
const SHOP = {
  coat: [['ochre', 0xb5822c, 12], ['brick', 0x9c3a2c, 12], ['navy', 0x26385c, 12], ['teal', 0x2f8a86, 18], ['cream', 0xd8ccb0, 18]],
  ride: [['cherry', 0xa3201f, 10], ['milk', 0xd9cfb6, 10], ['night', 0x22335e, 10], ['lemon', 0xd6b32e, 15]],
  car: [['cherry', 0xa3201f, 15], ['taxi', 0xd9a520, 15], ['bottle', 0x1f4d3a, 15], ['sky', 0x6fa5c4, 20], ['mandarin', 0xd06a1e, 20], ['plum', 0x5a2a5c, 30]],
  horn: [['duo', null, 20], ['brass', null, 35]],
};
export const KINDS = Object.keys(SHOP), GOODS = KINDS.flatMap((kind) => SHOP[kind].map(([name, color, price]) => ({ id: `${kind}.${name}`, kind, name, color, price })));
/** Notes of each horn: [seconds from now, pitch]. */
export const HORNS = { duo: [[0, 1.12], [0.24, 0.89]], brass: [[0, 0.89], [0.16, 0.89], [0.32, 1.12], [0.52, 1.33]] };
/** What is being worn or used of this kind, or null for the ordinary one. */
export const worn = (s, kind) => GOODS.find((g) => g.id === s.wear?.[kind] && s.own.includes(g.id)) || null;
/** Choose something: bought if it is not yours yet and the purse allows. id null: back to the ordinary one. Says what happened. */
export function choose(s, kind, id) {
  if (id === null) { delete s.wear[kind]; return 'worn'; } const g = GOODS.find((v) => v.id === id && v.kind === kind); if (!g) return 'no'; const mine = s.own.includes(id); if (!mine) { if (!(s.purse >= g.price)) return 'poor'; s.purse -= g.price; s.own.push(id); } s.wear[kind] = id; return mine ? 'worn' : 'bought';
}
/** A saved game may be old or broken: keep only what exists. */
export function tidy(s) { s.own = Array.isArray(s.own) ? [...new Set(s.own)].filter((id) => GOODS.some((g) => g.id === id)) : []; const w = s.wear && typeof s.wear === 'object' && !Array.isArray(s.wear) ? s.wear : {}; s.wear = {}; for (const k of KINDS) if (s.own.includes(w[k]) && w[k].startsWith(k + '.')) s.wear[k] = w[k]; return s; }
