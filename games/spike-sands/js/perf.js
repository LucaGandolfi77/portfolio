/* Adaptive quality: watches frame times and steps the quality down (never up, so it cannot flap) when the device cannot keep the target. */
export const LEVELS = ['high', 'medium', 'low'];
export function createGovernor({ target = 50, window = 2, strikes = 3 } = {}) {
  let acc = 0, n = 0, bad = 0;
  return {
    /** Feed one frame (seconds). Returns the new quality name when it should drop, else null. */
    frame(dt, level) {
      if (!(dt > 0) || dt > 0.25) return null;                 // a stall (tab switch, load) is not a performance signal
      acc += dt; n++;
      if (acc < window) return null;
      const fps = n / acc; acc = n = 0;
      bad = fps < target ? bad + 1 : 0;
      if (bad < strikes) return null;
      bad = 0; const i = LEVELS.indexOf(level);
      return i >= 0 && i < LEVELS.length - 1 ? LEVELS[i + 1] : null;
    },
  };
}
/** The first-run value of "reduce motion": the system preference. */
export const defaultReduce = (mm = typeof matchMedia === 'function' ? matchMedia : null) => { try { return !!mm?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
