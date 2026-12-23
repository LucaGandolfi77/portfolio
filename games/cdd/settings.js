/* Cena della Ditta 2026 — player settings: volumes, vibration, motion */

const KEY = 'cdd.settings.v1';

const DEFAULTS = {
  music: 0.7,   // 0..1
  sfx: 0.9,     // 0..1
  vibrate: true,
  motion: 'auto' // auto (follow the system) | reduce | full
};

function clamp01(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
}

export function normaliseSettings(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  return {
    music: clamp01(s.music, DEFAULTS.music),
    sfx: clamp01(s.sfx, DEFAULTS.sfx),
    vibrate: s.vibrate === undefined ? DEFAULTS.vibrate : !!s.vibrate,
    motion: ['auto', 'reduce', 'full'].includes(s.motion) ? s.motion : DEFAULTS.motion
  };
}

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

const listeners = [];

export const Settings = {
  data: normaliseSettings(read()),
  set(patch) {
    this.data = normaliseSettings({ ...this.data, ...patch });
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* noop */ }
    this.apply();
    for (const fn of listeners) { try { fn(this.data); } catch (e) { /* noop */ } }
  },
  onChange(fn) { if (typeof fn === 'function') listeners.push(fn); },
  /* Reduced motion = explicit choice, otherwise the system preference. */
  reducedMotion() {
    if (this.data.motion === 'reduce') return true;
    if (this.data.motion === 'full') return false;
    try {
      return !!(typeof window !== 'undefined' && window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { return false; }
  },
  apply() {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.motion = this.reducedMotion() ? 'reduce' : 'full';
  },
  vibrate(pattern) {
    if (!this.data.vibrate) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
    } catch (e) { /* noop */ }
  }
};

/* Short haptic patterns tied to sound effects, so every game gets tactile
 * feedback for free. */
export const HAPTIC_FOR_SFX = {
  hit: 35,
  table: [60, 40, 90],
  fail: [40, 50, 40],
  miss: 18,
  shield: 25,
  jackpot: [20, 30, 20, 30, 40],
  win: [20, 40, 30],
  perfect: 12,
  camera: 20,
  pop: 10
};
