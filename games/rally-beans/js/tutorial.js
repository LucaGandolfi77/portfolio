/* The first-run tutorial: a tiny state machine fed with what the player does. PURE (the screens live in main.js).
   welcome -> swing once -> return three balls at the wall -> land a serve -> play a topspin and a slice. */
export const STEPS = ['welcome', 'swing', 'rally', 'serve', 'spin'];
/** Which game each step is played in. */
export const gameFor = (id) => (id === 'serve' ? 'serve' : 'marathon');

export function createTutorial() {
  const t = { i: 0, count: 0, seen: {}, done: false, skipped: false };
  const adv = () => { t.i++; t.count = 0; t.seen = {}; if (t.i >= STEPS.length) { t.i = STEPS.length - 1; t.done = true; } return true; };
  return {
    get id() { return STEPS[t.i]; }, get index() { return t.i; }, get count() { return t.count; }, get done() { return t.done; }, get skipped() { return t.skipped; },
    get total() { return STEPS.length; },
    skip() { t.skipped = true; t.done = true; },
    /** Feeds one thing the player did; returns {advanced, done}. Events: start, swing, hit{spin}, late, serveIn. */
    feed(ev) {
      if (t.done) return { advanced: false, done: true };
      const id = STEPS[t.i]; let advanced = false;
      if (id === 'welcome' && ev.type === 'start') advanced = adv();
      else if (id === 'swing' && ev.type === 'swing') advanced = adv();
      else if (id === 'rally') { if (ev.type === 'hit' && ++t.count >= 3) advanced = adv(); else if (ev.type === 'late') t.count = 0; }
      else if (id === 'serve' && ev.type === 'serveIn') advanced = adv();
      else if (id === 'spin' && ev.type === 'hit' && (ev.spin === 'topspin' || ev.spin === 'slice')) { t.seen[ev.spin] = true; if (t.seen.topspin && t.seen.slice) advanced = adv(); }
      return { advanced, done: t.done };
    },
    /** What the coach shows for the current step: counters for the multi-part steps. */
    progress() { const id = STEPS[t.i]; return id === 'rally' ? { n: t.count, of: 3 } : id === 'spin' ? { n: Object.keys(t.seen).length, of: 2 } : null; }
  };
}
