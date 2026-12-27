// Runs the engine away from the interface. Every answer carries the id of its question,
// so the page can ignore answers to questions it no longer cares about.
import { replay } from './rules.js';
import { analyse, clearTable } from './engine.js';
import { chooseMove } from './ai.js';
import { explain } from './explain.js';
self.onmessage = ({ data: q }) => {
  try {
    const state = replay(q.setup, q.moves);
    let r;
    if (q.type === 'move') r = chooseMove(state, q.persona, { ms: q.ms });
    else if (q.type === 'hint') { const a = analyse(state, { ms: q.ms }); r = { ...explain(state, a), analysis: a }; }
    else if (q.type === 'analyse') r = analyse(state, { ms: q.ms, depth: q.depth });
    else if (q.type === 'clear') { clearTable(); r = true; }
    self.postMessage({ id: q.id, r });
  } catch (e) { self.postMessage({ id: q.id, error: String(e) }); }
};
