/* The guided practice: a real rally against the Rookie CPU with wider timing windows, one skill at a time, in the order a rally
   brings them: dig, set, spike, serve, block. Pure: main.js feeds it the match events and shows the prompt. */
export const STEPS = ['dig', 'set', 'spike', 'serve', 'block'];
export const createTutorial = () => ({ i: 0, done: false, tries: 0 });
export const promptOf = (tu) => 'tut.' + (tu.done ? 'done' : STEPS[tu.i]);
/** Feed one match event. Returns null, or {type: 'pass'|'retry'|'done', step}. A good or perfect touch of the wanted kind passes the step. */
export function feed(tu, e) {
  if (tu.done) return null;
  const want = STEPS[tu.i];
  if (e.type === 'blockMiss' && e.team === 0 && want === 'block') { tu.tries++; return { type: 'retry', step: want }; }
  if (e.type !== 'touch' || e.team !== 0) return null;
  const kind = e.kind === 'shot' ? 'spike' : e.kind;
  if (kind !== want) return null;
  if (e.band === 'perfect' || e.band === 'good') { tu.i++; tu.tries = 0; if (tu.i >= STEPS.length) { tu.done = true; return { type: 'done', step: want }; } return { type: 'pass', step: want }; }
  tu.tries++; return { type: 'retry', step: want };
}
