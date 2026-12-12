/* A gentle reminder to rest your eyes: after a good stretch of actual play (not while paused, not in the menus) Pip yawns and suggests
   a sip of water. It never stops the game and never nags: once per interval, and a minute of absence just does not count. Pure. */
export const DEFAULT_MINUTES = 45, MAX_STEP_MS = 1000;
export function createBreaks(minutes = DEFAULT_MINUTES) {
  const b = { limit: Math.max(1, minutes) * 60000, played: 0, last: null, fired: 0 };
  /** Call every frame with a clock in ms. Returns true on the one frame when the interval is reached, then starts over. */
  b.tick = (now) => {
    if (b.last == null) { b.last = now; return false; }
    b.played += Math.max(0, Math.min(MAX_STEP_MS, now - b.last)); b.last = now;
    if (b.played < b.limit) return false; b.played = 0; b.fired++; return true;
  };
  b.resume = () => { b.last = null; };                 // after a pause: the gap does not count
  b.reset = () => { b.played = 0; b.last = null; };
  b.setMinutes = (m) => { b.limit = Math.max(1, m) * 60000; };
  return b;
}
