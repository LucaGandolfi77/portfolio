/* One versioned key, written after every move. Private mode or a full disk never stops the game. */
export const KEY = 'fuori-campo.v1';
export const DEFAULTS = { lang: null, difficulty: 'normal', quality: 'auto', reduced: null, music: .6, sfx: .8, big: false };
export const blank = () => ({ v: 1, settings: { ...DEFAULTS }, cases: {}, states: {}, coach: {}, choice: null, daily: {} });
export function createStore(ls) {
  let mem = null, ok = false; try { ls = ls ?? globalThis.localStorage; ls.setItem('__fc', '1'); ls.removeItem('__fc'); ok = true; } catch { ok = false; }
  return {
    persistent: ok,
    load() { if (mem) return mem; mem = blank(); if (ok) try { const d = JSON.parse(ls.getItem(KEY)); if (d?.v === 1) mem = { ...mem, ...d, settings: { ...mem.settings, ...d.settings } }; } catch { /* unreadable save: start clean */ } return mem; },
    save(d) { mem = d; if (ok) try { ls.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } return false; },
    erase() { mem = null; if (ok) try { ls.removeItem(KEY); } catch { /* nothing to do */ } }
  };
}
