/* Purring and cuddles. Hold the purr button (or R) and Pip sits and purrs; stay near a Tinker and it grows fond of you:
   one heart after 4 seconds of purring beside it, two after 10, three after 20. Pure: main.js feeds it time and who is near. */
export const FRIEND_RANGE = 2.2;                  // metres: how close a Tinker must be to feel the purring
export const HEART_AT = [4, 10, 20];              // seconds of purring beside one Tinker for 1, 2 and 3 hearts
export const PULSE = 0.75;                        // seconds between the little hearts that float up while purring
export const BEST_FRIENDS_FOR_COLLAR = 3;         // best friends (three hearts) needed for the heart collar

/** Hearts (0..3) for a number of seconds. */
export const heartsOf = (seconds = 0) => HEART_AT.filter((s) => seconds >= s).length;
/** How many Tinkers are best friends (three hearts). */
export const bestFriends = (friends = {}) => Object.values(friends).filter((s) => heartsOf(s) >= 3).length;
/** The nearest of `list` ({id, x, z}) within `range` of `cat` ({x, z}), or null. */
export function nearestFriend(cat, list, range = FRIEND_RANGE) {
  let best = null, bd = range;
  for (const n of list) { const d = Math.hypot(n.x - cat.x, n.z - cat.z); if (d <= bd) { bd = d; best = n.id; } }
  return best;
}
/** Can Pip purr right now? Only when sitting still on the ground and nothing else holds it. */
export const canPurr = (cat, { locked = false, busy = false, talking = false } = {}) => !!cat.grounded && !cat.jump && !locked && !busy && !talking;

/** One purr session. step() returns the events of this frame: {type:'pulse'} (a floating heart) and {type:'heart', id, n} (n hearts now). */
export function createPurr() {
  const p = { held: 0, pulseT: 0, total: 0 };
  p.step = (dt, on, near, story) => {
    const ev = [];
    if (!on) { p.held = 0; p.pulseT = 0; return ev; }
    p.held += dt; p.total += dt; p.pulseT += dt;
    if (p.pulseT >= PULSE) { p.pulseT -= PULSE; ev.push({ type: 'pulse', near }); }
    for (const e of story.purred(dt, near)) ev.push(e);
    return ev;
  };
  return p;
}
