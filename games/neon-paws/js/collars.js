/* Cosmetic collars for Pip. Pure. */
export const COLLARS = {
  violet: { color: '#9b5de5', how: 'favour' }, mint: { color: '#3de0a0', how: 'favour' }, gold: { color: '#ffcc33', how: 'favour' },
  rose: { color: '#ff5d8f', how: 'shop', needMemories: 3 }, star: { color: '#7cf6ff', how: 'memories', needMemories: 4 },
  daisy: { color: '#fff3a8', how: 'garden' }, heart: { color: '#ffb3c6', how: 'friends' }, moon: { color: '#b9a8ff', how: 'cafe' },
  crust: { color: '#e0a45a', how: 'bakery' }, ink: { color: '#7a6aff', how: 'library' }, ripple: { color: '#7fd3ff', how: 'canal' },
};
export function createWardrobe(saved = {}) {
  const owned = new Set((saved.collars || []).filter((c) => COLLARS[c])); let equipped = COLLARS[saved.equipped] && owned.has(saved.equipped) ? saved.equipped : null;
  return {
    get owned() { return [...owned]; }, get equipped() { return equipped; },
    has: (id) => owned.has(id),
    grant(id) { if (!COLLARS[id] || owned.has(id)) return false; owned.add(id); if (!equipped) equipped = id; return true; },
    equip(id) { if (id === null) { equipped = null; return true; } if (!owned.has(id)) return false; equipped = id; return true; },
    cycle() { const l = [null, ...Object.keys(COLLARS).filter((c) => owned.has(c))]; equipped = l[(l.indexOf(equipped) + 1) % l.length]; return equipped; },
    color: () => (equipped ? COLLARS[equipped].color : null),
  };
}
