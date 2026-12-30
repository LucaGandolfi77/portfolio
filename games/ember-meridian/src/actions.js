/**
 * The action bar as data: which actions exist, their key and the level that unlocks them.
 * The bar starts with four and grows with the pilot; the rest waits in a tray.
 */
export const ACTIONS = [
  { id: 'rocket', btn: 'btnRocket', key: 'Space', level: 1 },
  { id: 'boost', btn: 'btnBoost', key: 'Shift', level: 1 },
  { id: 'repair', btn: 'btnRepair', key: 'R', level: 1 },
  { id: 'ability', btn: 'btnAbility', key: 'T', level: 1 },
  { id: 'volley', btn: 'btnHellstorm', key: 'B', level: 2 },
  { id: 'shield', btn: 'btnShield', key: '7', level: 3 },
  { id: 'home', btn: 'btnHome', key: 'L', level: 3 },
  { id: 'orbit', btn: 'btnOrbit', key: 'O', level: 4 },
  { id: 'emp', btn: 'btnEmp', key: '9', level: 5 },
  { id: 'mine', btn: 'btnMine', key: '0', level: 6 },
  { id: 'nova', btn: 'btnBomb', key: '8', level: 7 },
  { id: 'cloak', btn: 'btnCloak', key: 'Q', level: 8 },
  { id: 'squad', btn: 'btnSquad', key: 'N', level: 9 },
];
export const MAIN_SLOTS = 5;
const DEFAULT_MAIN = ['rocket', 'boost', 'repair', 'ability', 'volley'];
const byId = new Map(ACTIONS.map((a) => [a.id, a]));

export const isUnlocked = (id, level) => !byId.has(id) || level >= byId.get(id).level;
export const unlockedBetween = (from, to) => ACTIONS.filter((a) => a.level > from && a.level <= to);

/** Splits unlocked actions into the main row and the tray, following the player's own order. */
export function layoutActions(level, main = DEFAULT_MAIN) {
  const open = ACTIONS.filter((a) => a.level <= level).map((a) => a.id);
  const row = [...new Set([...main, ...DEFAULT_MAIN, ...open])].filter((id) => open.includes(id)).slice(0, MAIN_SLOTS);
  return { row, tray: open.filter((id) => !row.includes(id)) };
}

/** Moves a tray action to the main row, in place of the last one there. */
export function pinAction(id, level, main = DEFAULT_MAIN) {
  const { row } = layoutActions(level, main);
  if (row.includes(id) || !byId.has(id) || !isUnlocked(id, level)) return row;
  return [...row.slice(0, MAIN_SLOTS - 1), id];
}
