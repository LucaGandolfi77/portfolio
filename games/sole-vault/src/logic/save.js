/* Versioned save data. Everything lives in one JSON blob in localStorage. */

export const SAVE_KEY = 'sole-vault/save';
export const SAVE_VERSION = 2;
export const WALL_SLOTS = 12;
export const LED_COLORS = ['#ffffff', '#ff3b6b', '#3bd1ff', '#7dff6a', '#ffb43b', '#b06bff'];

export function emptyWall(name) {
  return { name, slots: Array.from({ length: WALL_SLOTS }, (_, i) => ({ sku: null, led: LED_COLORS[i % LED_COLORS.length] })) };
}

export function newState(cat, now = Date.now()) {
  const eco = cat?.economy ?? { maxCharges: 2, startTokens: 1, startTickets: 2 };
  return {
    v: SAVE_VERSION,
    created: now,
    charges: eco.maxCharges,
    lastTick: now,
    tokens: eco.startTokens,
    tickets: eco.startTickets,
    xp: 0,
    level: 1,
    lacePoints: 0,
    collection: {},
    flairUnlocked: [],
    crates: ['cardboard'],
    missions: { day: null, list: [] },
    raffle: { slot: null, used: [] },
    walls: [emptyWall('Wall A'), emptyWall('Wall B'), emptyWall('Wall C')],
    activeWall: 0,
    battle: { week: null, beaten: [], played: 0, won: 0 },
    achievements: {},
    stats: { rips: 0, crates: 0, gods: 0, silica: 0, inspects: 0, raffles: 0, uv: 0, smells: 0, fines: 0 },
    settings: { theme: 'obsidian', sound: true, motion: 'auto', quality: 'auto', tilt: false },
    tutorialDone: false,
  };
}

/* One function per version step. Each takes the old object and returns the next version. */
const MIGRATIONS = {
  /* v1 had one wall as a flat array and no lace points. */
  1(old) {
    const s = { ...old, v: 2 };
    if (Array.isArray(old.wall)) {
      const wall = emptyWall('Wall A');
      old.wall.slice(0, WALL_SLOTS).forEach((sku, i) => { wall.slots[i].sku = sku || null; });
      s.walls = [wall, emptyWall('Wall B'), emptyWall('Wall C')];
      delete s.wall;
    }
    s.lacePoints ??= 0;
    return s;
  },
};

export function migrate(obj) {
  let s = obj;
  let guard = 0;
  while ((s.v ?? 1) < SAVE_VERSION && guard++ < 20) {
    const step = MIGRATIONS[s.v ?? 1];
    if (!step) throw new Error(`no migration from v${s.v}`);
    s = step(s);
  }
  return s;
}

/** Fills missing fields from a fresh state, so older saves never crash new code. */
function fill(s, fresh) {
  for (const [k, v] of Object.entries(fresh)) {
    if (s[k] === undefined) s[k] = v;
    else if (v && typeof v === 'object' && !Array.isArray(v) && typeof s[k] === 'object' && !Array.isArray(s[k])) {
      for (const [k2, v2] of Object.entries(v)) if (s[k][k2] === undefined && k !== 'collection' && k !== 'achievements') s[k][k2] = v2;
    }
  }
  return s;
}

/** Parses a stored string. Returns { state, status } where status is 'new' | 'ok' | 'migrated' | 'corrupt'. */
export function loadState(raw, cat, now = Date.now()) {
  if (!raw) return { state: newState(cat, now), status: 'new' };
  try {
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object' || typeof obj.collection !== 'object') throw new Error('shape');
    if ((obj.v ?? 1) > SAVE_VERSION) throw new Error('from the future');
    const before = obj.v ?? 1;
    const s = fill(migrate(obj), newState(cat, now));
    return { state: s, status: before < SAVE_VERSION ? 'migrated' : 'ok' };
  } catch {
    return { state: newState(cat, now), status: 'corrupt' };
  }
}

export function serialize(state) {
  return JSON.stringify(state);
}

/** Thin wrapper around a Storage-like object (localStorage in the browser, a Map in tests). */
export function makeStore(storage, cat) {
  return {
    load(now) {
      let raw = null;
      try { raw = storage.getItem(SAVE_KEY); } catch { /* private mode */ }
      const res = loadState(raw, cat, now);
      if (res.status === 'corrupt') {
        try { storage.setItem(`${SAVE_KEY}.corrupt`, raw); } catch { /* ignore */ }
      }
      return res;
    },
    save(state) {
      try { storage.setItem(SAVE_KEY, serialize(state)); return true; } catch { return false; }
    },
    reset() {
      try { storage.removeItem(SAVE_KEY); } catch { /* ignore */ }
    },
  };
}
