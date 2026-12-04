/* Dot's bag: up to six items, by id. Pure. */
export const MAX_ITEMS = 6;
export function createInventory(items = []) {
  const list = [...items].slice(0, MAX_ITEMS);
  return {
    get items() { return [...list]; },
    has: (id) => list.includes(id),
    add(id) { if (list.includes(id) || list.length >= MAX_ITEMS) return false; list.push(id); return true; },
    remove(id) { const i = list.indexOf(id); if (i < 0) return false; list.splice(i, 1); return true; },
  };
}
