/* Automatic quality scaling: watches the frame time and steps pixel ratio, cloud octaves and particle density. */
export const LEVELS = [
  { pr: 0.6, oct: 2, fx: 0.35, mist: false },
  { pr: 0.8, oct: 3, fx: 0.55, mist: false },
  { pr: 1.0, oct: 4, fx: 0.8, mist: true },
  { pr: 1.5, oct: 5, fx: 1.0, mist: true }
];

/* Profiles: Auto adapts to the frame time; Saver is the lowest level capped at 30 fps for battery and heat; the rest pin one level. */
export const PROFILES = ['auto', 'saver', 'low', 'medium', 'high', 'ultra'];
export const PROFILE_NAMES = { auto: 'Auto', saver: 'Battery saver', low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra' };

/* The level Auto starts from, given what the device reports (all optional). Phones and small-memory devices start lower and climb if they can. */
export function pickStart({ touch = false, memory = 0, cores = 0, reduced = false } = {}) {
  let lvl = touch ? 1 : 2;
  if (memory && memory <= 2) lvl = 0;
  else if (memory && memory <= 4) lvl = Math.min(lvl, 1);
  if (cores && cores <= 2) lvl = Math.min(lvl, 0);
  if (reduced) lvl = Math.min(lvl, 1);
  return lvl;
}

export class Quality {
  constructor(start = 2) {
    this.profile = 'auto'; this.fpsCap = 0; this.level = start; this.ema = 16.6; this.slow = 0; this.fast = 0; this.cool = 0; this.locked = false;
    this.cap = Math.min(window.devicePixelRatio || 1, 2);
  }
  get q() { return LEVELS[this.level]; }
  /* Apply a profile; `start` is the level Auto goes back to. */
  setProfile(p, start = 2) {
    if (!PROFILES.includes(p)) p = 'auto';
    this.profile = p; this.fpsCap = p === 'saver' ? 30 : 0;
    if (p === 'auto') { this.locked = false; this.level = Math.min(this.level, start); }
    else { this.locked = true; this.level = p === 'saver' ? 0 : ['low', 'medium', 'high', 'ultra'].indexOf(p); }
  }
  next(start = 2) { this.setProfile(PROFILES[(PROFILES.indexOf(this.profile) + 1) % PROFILES.length], start); }
  get pixelRatio() { return Math.max(0.5, Math.min(this.cap, this.q.pr * this.cap)); }
  /* returns true when the level changed */
  tick(ms) {
    if (this.locked) return false;
    this.ema += (Math.min(ms, 100) - this.ema) * 0.05;
    if (this.cool > 0) { this.cool -= ms / 1000; return false; }
    if (this.ema > 24) { this.slow += ms / 1000; this.fast = 0; } else if (this.ema < 14.5) { this.fast += ms / 1000; this.slow = 0; } else { this.slow = this.fast = 0; }
    if (this.slow > 2 && this.level > 0) { this.level--; this.slow = 0; this.cool = 3; return true; }
    if (this.fast > 10 && this.level < LEVELS.length - 1) { this.level++; this.fast = 0; this.cool = 8; return true; }
    return false;
  }
}
