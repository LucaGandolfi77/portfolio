/** Options and the saved game. Two copies are kept: a write cut in half never costs the whole journey. */
const KEY = 'citta-scordata.save', OLD = 'citta-scordata.save.bak', OPT = 'citta-scordata.options';
const mm = (q) => typeof matchMedia === 'function' && matchMedia(q).matches;
export const DEFAULTS = { lang: null, sense: 1, assist: 1, focus: true, invert: false, left: false, big: false, calmFlash: false, calmCam: false, music: 0.8, sound: 0.9, quality: null, fps: false, difficulty: 'caccia' };
export class Store {
  constructor(s) { try { this.s = s ?? globalThis.localStorage; this.s.getItem(KEY); } catch { this.s = null; } this.ok = !!this.s; this.bad = false; }
  options() { let o = {}; try { o = JSON.parse(this.s.getItem(OPT)) || {}; } catch { /* first time */ } const calm = mm('(prefers-reduced-motion: reduce)'), r = { ...DEFAULTS, calmFlash: calm, calmCam: calm }; for (const k in DEFAULTS) if (o[k] !== undefined && o[k] !== null) r[k] = o[k]; r.lang ??= (globalThis.navigator?.language || 'it').startsWith('it') ? 'it' : 'en'; r.quality ??= mm('(pointer: coarse)') ? 'media' : 'alta'; return r; }
  keep(o) { try { const r = {}; for (const k in DEFAULTS) r[k] = o[k]; this.s.setItem(OPT, JSON.stringify(r)); } catch { this.ok = false; } }
  write(d) { try { const was = this.s.getItem(KEY), s = JSON.stringify(d); if (was) this.s.setItem(OLD, was); this.s.setItem(KEY, s); this.ok = true; } catch { this.ok = false; } return this.ok; }
  /** check: throws when a save cannot be used */
  read(check = (d) => d) { let found = false; for (const k of [KEY, OLD]) { try { const t = this.s.getItem(k); if (!t) continue; found = true; return check(JSON.parse(t)); } catch { /* the other copy */ } } this.bad = found; return null; }
}
