/* Versioned save. v2 replaces the 0.1.0 save (pf.cockpit.save.v1): the old roosters no longer exist,
   so we keep only the credits (turned into Granelli, capped) and tell the player kindly. */
export const KEY = 'pf.cockpit.save.v2';
export const OLD_KEY = 'pf.cockpit.save.v1';
export const VERSION = 2;
export const START_GRAINS = 150;
export const MIGRATION_CAP = 500;

export function defaults() {
  return {
    v: VERSION, grains: START_GRAINS,
    settings: { difficulty: 'normal', left: false, sfx: 0.8, music: 0.5, reducedMotion: null, quality: 'auto', stakes: false },
    tutorialDone: false, gearOwned: [], career: null, cupsWon: [],
    daily: { day: -1, best: 0, played: 0 },
    totals: { fights: 0, wins: 0, kos: 0, counters: 0 },
    notice: null,
  };
}

/** Pure migration step, exported for tests. */
export function migrate(raw, oldRaw) {
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = null; }
  if (data && data.v === VERSION) return { data: { ...defaults(), ...data, settings: { ...defaults().settings, ...(data.settings || {}) } }, migrated: false };
  const d = defaults();
  if (!data && oldRaw) {
    let old = null; try { old = JSON.parse(oldRaw); } catch { old = null; }
    if (old && typeof old === 'object') {
      const grains = Math.max(START_GRAINS, Math.min(MIGRATION_CAP, Math.floor(Number(old.wallet) || 0)));
      d.grains = grains;
      d.totals.wins = Math.max(0, Math.floor(Number(old.wins) || 0));
      d.totals.fights = d.totals.wins + Math.max(0, Math.floor(Number(old.losses) || 0));
      d.notice = { type: 'migrated', grains };
      return { data: d, migrated: true };
    }
  }
  return { data: d, migrated: false };
}

export function createStore(storage = globalThis.localStorage) {
  let raw = null, oldRaw = null;
  try { raw = storage?.getItem(KEY); oldRaw = storage?.getItem(OLD_KEY); } catch { /* private mode */ }
  const { data } = migrate(raw, oldRaw);
  const store = {
    data,
    save() { try { storage?.setItem(KEY, JSON.stringify(store.data)); return true; } catch { return false; } },
    reset() { const keep = store.data.settings; store.data = defaults(); store.data.settings = keep; store.data.tutorialDone = true; store.save(); },
  };
  store.save();
  return store;
}
