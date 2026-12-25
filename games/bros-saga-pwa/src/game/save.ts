/**
 * Save format and migrations. v5 (0.8.0) renamed internal item and move ids
 * to the game's own names; v1-v4 saves are migrated in place so nothing is
 * lost. The storage key stays `bros-saga:save` so existing players keep
 * their progress.
 */
export const SAVE_VERSION = 5;

export const ITEM_ID_MIGRATION: Record<string, string> = { mushroom: 'bun', pepper: 'root', oneup: 'rewind' };
export const MOVE_ID_MIGRATION: Record<string, string> = {
  bros_blitz: 'cog_combo', twin_cyclone: 'gearstorm', star_combo: 'clockstar_rush',
  jump: 'kick', hammer: 'pull', hand_fire: 'ember_kick', hand_thunder: 'static_pull',
  spin_jump: 'spring_storm', ultra_hammer: 'anvil_drop', firestorm: 'forge_rush',
  thunderbolt: 'arc_tether', bro_shield: 'link_guard'
};

const renameKeys = (rec: Record<string, number> | undefined, map: Record<string, string>): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(rec ?? {})) {
    const nk = map[k] ?? k;
    out[nk] = (out[nk] ?? 0) + (Number.isFinite(v) ? v : 0);
  }
  return out;
};

/** Returns a v5 save, or null when the data is not a save this game understands. */
export function migrateSave<T extends { version: number; items?: Record<string, number>; twinUses?: Record<string, number> }>(raw: unknown): (T & { version: 5 }) | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as T;
  if (![1, 2, 3, 4, 5].includes(data.version)) return null;
  if (data.version === 5) return data as T & { version: 5 };
  return {
    ...data,
    version: 5,
    items: renameKeys(data.items, ITEM_ID_MIGRATION),
    twinUses: renameKeys(data.twinUses, MOVE_ID_MIGRATION)
  } as T & { version: 5 };
}
