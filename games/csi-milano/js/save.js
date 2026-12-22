/* Saves: one key, versioned, crash-proof. The 0.x saves (csi-milano.save.v2) belonged to cases that no
   longer exist; they are left untouched and only used to tell the player why progress restarts. */
export const SAVE_KEY = 'csi-milano.nebbia.v1';
export const OLD_KEY = 'csi-milano.save.v2';

export const DEFAULT_SETTINGS = { lang: null, difficulty: 'normal', quality: 'auto', reducedMotion: null, music: 0.6, sfx: 0.8, bigText: false };

export function blankSave() {
  return { v: 1, settings: { ...DEFAULT_SETTINGS }, cases: {}, current: null, tutorialSeen: {}, oldNoticeShown: false };
}

function storageOk(ls) {
  try { const k = '__nr_probe'; ls.setItem(k, '1'); ls.removeItem(k); return true; } catch (e) { return false; }
}

export function createStore(ls = globalThis.localStorage) {
  const persistent = !!ls && storageOk(ls);
  let mem = null;
  function load() {
    if (!persistent) return mem || (mem = blankSave());
    try {
      const raw = ls.getItem(SAVE_KEY);
      if (!raw) return blankSave();
      const d = JSON.parse(raw);
      if (!d || d.v !== 1) return blankSave();
      const b = blankSave();
      return { ...b, ...d, settings: { ...b.settings, ...(d.settings || {}) }, cases: d.cases || {}, tutorialSeen: d.tutorialSeen || {} };
    } catch (e) { return blankSave(); }
  }
  function save(d) {
    if (!persistent) { mem = d; return false; }
    try { ls.setItem(SAVE_KEY, JSON.stringify(d)); return true; } catch (e) { mem = d; return false; }
  }
  function hadOldSave() { try { return persistent && !!ls.getItem(OLD_KEY); } catch (e) { return false; } }
  function erase() { try { ls.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } mem = null; }
  return { load, save, hadOldSave, erase, persistent };
}

/** Which red-notebook entries the player has, in case order. */
export function exposedCases(d) { return Object.entries(d.cases).filter(([, v]) => v.exposed).map(([k]) => k); }
