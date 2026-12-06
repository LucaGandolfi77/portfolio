/* Quality tiers and an auto-scaler that watches frame times. Pure (no three.js), so it is tested in Node. */

export const TIERS = {
  low:  { name: 'low',  dpr: 1,    particles: 40,  transmission: false, shadows: false, segments: 0.6 },
  med:  { name: 'med',  dpr: 1.5,  particles: 90,  transmission: false, shadows: false, segments: 0.8 },
  high: { name: 'high', dpr: 2,    particles: 160, transmission: true,  shadows: true,  segments: 1 },
};
const ORDER = ['low', 'med', 'high'];

/** Starting guess from what the device tells us. */
export function initialTier(env = {}) {
  const { cores = 4, memory = 4, width = 1280, mobile = false } = env;
  if (cores <= 4 || memory <= 2) return 'low';
  if (mobile || width < 900 || memory <= 4) return 'med';
  return 'high';
}

/** Feeds frame durations (ms). Steps down fast when frames are slow, steps up slowly when there is headroom. */
export class AutoQuality {
  constructor(start = 'med', { slowMs = 24, fastMs = 13, downAfter = 1.5, upAfter = 8 } = {}) {
    this.tier = start;
    Object.assign(this, { slowMs, fastMs, downAfter, upAfter });
    this.slow = 0;
    this.fast = 0;
    this.locked = false;
  }

  /** Returns the new tier name if it changed, else null. */
  sample(ms) {
    if (this.locked || !(ms > 0) || ms > 250) return null;   // tab switches and hitches are ignored
    const sec = ms / 1000;
    if (ms > this.slowMs) { this.slow += sec; this.fast = 0; }
    else if (ms < this.fastMs) { this.fast += sec; this.slow = Math.max(0, this.slow - sec); }
    else { this.slow = Math.max(0, this.slow - sec * 0.5); this.fast = 0; }
    const i = ORDER.indexOf(this.tier);
    if (this.slow > this.downAfter && i > 0) return this.set(ORDER[i - 1]);
    if (this.fast > this.upAfter && i < ORDER.length - 1) return this.set(ORDER[i + 1]);
    return null;
  }

  set(tier) {
    this.tier = tier;
    this.slow = 0;
    this.fast = 0;
    return tier;
  }
}
