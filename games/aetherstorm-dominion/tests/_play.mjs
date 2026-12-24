// Helper: play one night to the end with a bot. Not a test file itself.
import { createWorld, step } from '../js/sim.js';
import { makeBot } from '../js/bots.js';
import { TICK } from '../js/data.js';

export function playNight(opts, botKind = 'adaptive', maxSeconds = 900) {
  const w = createWorld(opts);
  const bot = makeBot(botKind);
  const limit = maxSeconds / TICK;
  let events = 0;
  for (let i = 0; i < limit; i++) {
    bot(w);
    step(w);
    events += w.events.length;
    if (w.phase === 'won' || w.phase === 'lost') break;
  }
  return { w, events, won: w.phase === 'won', hp: w.beacon.hp, max: w.beacon.max, t: w.t, waves: w.stats.waves };
}
