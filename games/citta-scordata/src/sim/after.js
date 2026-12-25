/** Paris once the organ has had its answer. Each ending leaves a different city to walk in. */
import { dist2 } from '../core/math.js';
import { NPCS, CONTRACTS, QUESTS } from '../data/quests.js';

export const AFTER_HOUR = { la: 8, silenzio: 19.7, accordo: 9.2 };
const UNISON = 45, CALM = { la: 1, accordo: 1 };

/** Kinds that somebody is still waiting for: those keep their breath even in a silent city. */
export function wanted(Q) {
  const S = new Set(); for (const c in Q.contracts) if (!Q.contracts[c].done) S.add(CONTRACTS[c].kind);
  for (const id in Q.state) { const s = Q.stepOf(id); if (s?.k === 'ride') S.add('staffetta'); else if (s?.kind && QUESTS[id]) S.add(s.kind); } return S;
}

const near = (l, list, r) => list.some((q) => Math.hypot(q.x - l.x, q.z - l.z) < r && Math.abs((q.y || 0) - l.y) < 4);

/** Called when the ending is known and then once a second. */
export function tend(sim, first) {
  const Q = sim.quests, c = sim.city; if (!c) return; sim.peace = !!CALM[c];
  if (first && c === 'silenzio') { const homes = [...sim.layout.camps, ...Object.keys(NPCS).map((w) => Q.npc(w)).filter(Boolean)]; for (const l of sim.lamps) if (l.z < 236) l.lit = !l.broken && near(l, homes, 13); }
  if (c === 'silenzio') {
    const W = wanted(Q); for (const m of sim.machines) { if (m.tuned || m.def.boss || m.gone) continue;
      if (W.has(m.kind)) { if (m.asleep) { m.asleep = m.held = false; m.t = 99; } } else if (!m.asleep && ['work', 'curious', 'search'].includes(m.state)) Object.assign(m, { asleep: true, held: true, state: 'stall', gauge: 0, atk: null, path: null, speed: 0, aware: 0, t: 0, clip: 'collapse', clipT: first ? 9 : 0, clipDur: 0.9 }); }
  }
  if (c === 'la') {
    for (const l of sim.lamps) if (l.broken || !l.lit) { l.broken = false; l.lit = true; sim.emit('lamp', { i: l.i, on: true }); }
    if ((sim.unisonIn = (sim.unisonIn ?? 12) - 1) <= 0) { sim.unisonIn = UNISON; sim.unison = 4.5; sim.emit('unison'); }
  }
}

/** With the open chord, whoever strikes the fork is answered: each machine with its own notes. */
export function answers(sim) { return sim.machines.filter((m) => !m.gone && !m.asleep && !m.def.boss && dist2(m, sim.player) < 45).sort((a, b) => dist2(a, sim.player) - dist2(b, sim.player)).slice(0, 4); }
