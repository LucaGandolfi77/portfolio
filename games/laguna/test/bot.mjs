// A player without a screen: finishes the story using only what a person can do (walk, use, turn, wait).
import { Sim, NODES, nodeReady, BELL } from '../src/sim/sim.js';
import * as W from '../src/sim/world.js';
import { SPECIES } from '../src/data/species.js';
import { ARCS } from '../src/data/story.js';
import { QUESTS, SPOTS, OPTIONS } from '../src/data/quests.js';
import { OBJECTS } from '../src/data/items.js';
const DT = 1 / 15;
export class Bot {
  constructor(sim) { this.sim = sim; this.waits = 0; this.time = 0; this.log = []; this.scenes = []; this.levels = new Set(); }
  run(sec, until = () => false) { for (let t = 0; t < sec; t += DT) { this.sim.tick(DT); this.time += DT; for (const e of this.sim.drain()) { this.log.push(e.type); if (e.type === 'water') this.levels.add(e.to); if (e.type === 'scene') this.scenes.push(e.id); } if (until()) return true; } return false; }
  go(x, z, goal) { if (!this.sim.walkTo(x, z, goal)) return false; const day = this.sim.s.day; return this.run(200, () => !this.sim.path && !this.sim.act) && this.sim.s.day <= day + 1; }
  wait() { this.waits++; this.sim.wait(); this.run(0.1); }
  use(type, id, x, z) { // walking to something uses it on arrival, as a tap does
    const n = this.log.length, done = () => this.log.slice(n).some((e) => e === 'got' || e === 'scene' || e === 'drew' || e === 'spot');
    for (let k = 0; k < 4; k++) { if (!this.go(x, z, { type, id })) return done(); this.run(4, () => !this.sim.act); if (done()) return true; const f = this.sim.focus({ type, id }); if (f && f.type === type && f.id === id) { this.sim.use(f); this.run(4, () => !this.sim.act); return done(); } }
    return false;
  }
  /** The pact moves the water by itself at every bell: if that happens half-way, try again. */
  turn(l) { for (let n = 0; n < 4; n++) if (this.turn1(l)) return true; return false; }
  turn1(l) { for (let k = 0; k < 6 && this.sim.s.level !== l; k++) { if (!this.sim.canCall()) { if (!this.sim.canTurn()) { this.wait(); continue; } const p = W.PLACES.ruota; if (!this.go(p[0], p[1])) return false; } if (!this.sim.turn(l)) this.wait(); } this.run(9); return this.sim.s.level === l; }
  talk(who) { for (let k = 0; k < 9; k++) { const f = this.sim.folk[who]; if (!f.hidden && !f.path && this.go(f.x, f.z, null) && !f.hidden) { const g = this.sim.focus({ type: 'talk', id: who }); if (g && g.id === who) { const n = this.log.length; this.sim.use(g); this.run(0.2); return this.log.slice(n); } } if (!f.hidden && f.path) this.run(15); else this.wait(); } return false; }
  gather(m, n) {
    const L = { canna: 0, legno: 0, creta: 0, vetro: 0, sale: 0, erba: 0, fiore: 0, rete: 2, conchiglia: 0, miele: 1, piuma: 0 }[m], s = this.sim.s;
    for (let k = 0; k < 60 && (s.inv[m] || 0) < n; k++) { if (s.level !== L && !this.turn(L)) return false; const p = s.player, c = NODES.filter((o) => o.type === m && nodeReady(s, o)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); if (!c.length) { this.turn(2); this.wait(); this.turn(L); continue; } let ok = false; for (const o of c.slice(0, 5)) if (this.use('gather', o.id, o.x, o.z)) { ok = true; break; } if (!ok) this.wait(); }
    return (s.inv[m] || 0) >= n;
  }
  /** One given animal: right water, right bell, slow approach. */
  sketch(sp) { const S = SPECIES[sp], s = this.sim.s; for (let k = 0; k < 40 && !s.journal[sp]; k++) { if (!S.levels.includes(s.level)) { this.turn(S.levels[0]); continue; } if (!S.phases.includes(s.phase)) { this.wait(); continue; } const f = this.sim.fauna.find((q) => q.sp === sp && !q.gone && q.state !== 'flee'), p = s.player; if (!f || !this.sim.walkTo(f.x, f.z)) { this.run(8); if (k % 4 === 3) this.wait(); continue; } this.run(150, () => f.gone || f.state === 'flee' || Math.hypot(f.x - p.x, f.z - p.z) < S.r * 0.8 || !this.sim.path); this.sim.path = null; this.run(0.3); const g = this.sim.focus({ type: 'draw', id: f.id }); if (g?.id === f.id) { this.sim.use(g); this.run(4, () => !this.sim.act); } } return !!s.journal[sp]; }
  draw(n) { const s = this.sim.s, have = () => Object.keys(s.journal).filter((k) => SPECIES[k]).length; for (let k = 0; k < 80 && have() < n; k++) { const p = s.player, c = this.sim.fauna.filter((f) => !f.gone && f.state !== 'flee' && !s.journal[f.sp]).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); let ok = 0; for (const f of c) { if (!this.sim.walkTo(f.x, f.z)) continue; const R = SPECIES[f.sp].r * 0.8; this.run(150, () => f.gone || f.state === 'flee' || Math.hypot(f.x - p.x, f.z - p.z) < R || !this.sim.path); this.sim.path = null; this.run(0.3); const g = this.sim.focus({ type: 'draw', id: f.id }); if (g && g.type === 'draw' && g.id === f.id) { this.sim.use(g); this.run(4, () => !this.sim.act); ok = 1; break; } } if (!ok) { if (this.sim.canTurn()) this.turn(k % 3); else this.wait(); } } return have() >= n; }
  /** One marked spot: right water, right bell, then use it. */
  spot(k) { const S = SPOTS[k], s = this.sim.s; for (let i = 0; i < 14; i++) { if (S.levels && !S.levels.includes(s.level)) { this.turn(S.levels[0]); continue; } if (S.phases && !S.phases.includes(s.phase)) { this.wait(); continue; } if (this.use('spot', k, S.x, S.z)) return true; this.wait(); } return false; }
  quest(id, option = 'piazza') {
    const S = this.sim, s = S.s, must = (v, w) => { if (!v) throw new Error(`mission ${id} stuck: ${w} (day ${s.day}, level ${s.level}, phase ${s.phase}, stage ${s.q[id]?.st})`); };
    must(S.questOpen(id) || S.questOn(id), 'not open'); for (let k = 0; k < 12 && !s.q[id]; k++) this.talk(QUESTS[id].who); must(s.q[id], 'start');
    for (let n = 0; n < 60 && !S.questDone(id); n++) {
      const g = S.stage(id), st = s.q[id].st;
      if (g.t === 'talk') { for (const [m, c] of Object.entries(g.bring || {})) must(this.gather(m, c), m); for (let k = 0; k < 8 && g.phase && !g.phase.includes(s.phase); k++) this.wait(); const w = S.left(id)[0]; for (let k = 0; k < 10 && s.q[id].st === st && !S.questDone(id) && S.left(id).includes(w); k++) { if (g.phase && !g.phase.includes(s.phase)) { this.wait(); continue; } this.talk(w); } must(s.q[id].st !== st || !S.left(id).includes(w), `talk ${w}`); }
      else if (g.t === 'spots') { const k = S.left(id)[0]; must(this.spot(k), `spot ${k}`); }
      else if (g.t === 'water') must(this.turn(g.level), 'water');
      else if (g.t === 'draw') { for (const k of g.must || []) must(this.sketch(k), k); must(this.draw(g.count), 'draw'); }
      else if (g.t === 'place') { for (const [m, c] of Object.entries(OBJECTS[g.k].cost)) must(this.gather(m, c * (g.n - S.standing(g.k))), m); must(this.go(...W.PLACES.piazza), 'square'); find: for (let x = -11; x < 11; x++) for (let z = -11; z < 5; z++) { if (S.standing(g.k) >= g.n) break find; S.place(g.k, x, z, 0, false); } }
      else if (g.t === 'choose') { for (let k = 0; k < 9; k++) { const L = this.talk(g.who[0]); if (L && L.includes('choose')) break; } must(S.choose(id, g.options.includes(option) ? option : g.options[S.s.seed % g.options.length]), 'choose'); this.run(0.1); }
    }
    must(S.questDone(id), 'end'); return this;
  }
  /** Everything that can be done, in the order it opens. */
  all(option) { for (let n = 0; n < 40; n++) { const id = this.sim.offered()[0]; if (!id) break; this.quest(id, option); } for (const id of this.sim.active()) this.quest(id, option); return this; }
  story() {
    const s = this.sim, must = (v, w) => { if (!v) throw new Error(`bot stuck: ${w} (step ${s.step}, day ${s.s.day}, level ${s.s.level}, phase ${s.s.phase})`); };
    must(this.talk('ettore'), 'ettore'); must(this.talk('ide'), 'ide'); must(s.step === 'ruota', 'ruota'); must(this.turn(0), 'turn low'); must(s.step === 'relitto', 'relitto');
    must(this.use('bottle', 'relitto', ...W.PLACES.relitto), 'bottle'); must(s.step === 'lettera', 'lettera'); must(this.talk('ide'), 'ide2'); must(s.step === 'bottiglie', 'bottiglie');
    return this.letters();
  }
  /** From the first letter to the end; also picks up a game left half-way. */
  letters() {
    const s = this.sim, must = (v, w) => { if (!v) throw new Error(`bot stuck: ${w} (step ${s.step}, day ${s.s.day}, level ${s.s.level}, phase ${s.s.phase})`); };
    for (const who of ['bruna', 'olmo', 'mirta', 'ettore', 'vasco'].filter((w) => s.s.arcs[w] !== 2)) { for (let k = 0; k < 9 && !s.s.arcs[who] && s.lead(who) !== 'new'; k++) this.wait(); must(this.talk(who), who); const a = ARCS[who]; if (a.draw) { must(this.sketch(a.must), a.must); must(this.draw(a.draw), 'draw'); } else for (const [m, n] of Object.entries(a.bring)) must(this.gather(m, n), m); if (a.spot) must(this.spot(a.spot), a.spot); for (let k = 0; k < 9 && s.s.arcs[who] !== 2; k++) { if (a.level && !a.level.includes(s.s.level)) { if (!k) this.talk(who); must(s.s.arcs[who] === 1, 'waits for water'); must(this.turn(a.level[0]), 'water for ' + who); } this.talk(who); } must(s.s.arcs[who] === 2, 'arc ' + who); }
    for (let k = 0; k < 6 && !s.peace(); k++) this.wait(); must(this.talk('bruna'), 'sale'); must(this.talk('ettore'), 'saleDato'); must(this.talk('bruna'), 'lettereDate'); must(s.step === 'ide2', 'ide2 step'); must(this.talk('ide'), 'isola'); for (let k = 0; k < 9 && s.step === 'isola'; k++) { must(this.turn(2), 'high'); this.talk('nives'); } must(s.step === 'patto', 'patto');
    must(s.signPact([1, 1, 1, 1]).length > 0, 'bad pact refused'); must(s.signPact([2, 0, 1, 1]).length === 0, 'pact'); for (let k = 0; k < 9 && s.step === 'festa'; k++) { while (s.s.phase !== 3) this.wait(); this.run(30); this.talk('ide'); } must(s.step === 'dopo', 'dopo'); return this;
  }
}
