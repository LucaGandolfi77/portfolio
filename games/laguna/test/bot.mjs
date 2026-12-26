// A player without a screen: finishes the story using only what a person can do (walk, use, turn, wait).
import { Sim, NODES, nodeReady, BELL } from '../src/sim/sim.js';
import * as W from '../src/sim/world.js';
import { SPECIES } from '../src/data/species.js';
import { ARCS } from '../src/data/story.js';
const DT = 1 / 15;
export class Bot {
  constructor(sim) { this.sim = sim; this.waits = 0; this.time = 0; this.log = []; this.scenes = []; }
  run(sec, until = () => false) { for (let t = 0; t < sec; t += DT) { this.sim.tick(DT); this.time += DT; for (const e of this.sim.drain()) { this.log.push(e.type); if (e.type === 'scene') this.scenes.push(e.id); } if (until()) return true; } return false; }
  go(x, z, goal) { if (!this.sim.walkTo(x, z, goal)) return false; const day = this.sim.s.day; return this.run(80, () => !this.sim.path && !this.sim.act) && this.sim.s.day <= day + 1; }
  wait() { this.waits++; this.sim.wait(); this.run(0.1); }
  use(type, id, x, z) { // walking to something uses it on arrival, as a tap does
    const n = this.log.length, done = () => this.log.slice(n).some((e) => e === 'got' || e === 'scene' || e === 'drew');
    for (let k = 0; k < 4; k++) { if (!this.go(x, z, { type, id })) return done(); this.run(4, () => !this.sim.act); if (done()) return true; const f = this.sim.focus({ type, id }); if (f && f.type === type && f.id === id) { this.sim.use(f); this.run(4, () => !this.sim.act); return done(); } }
    return false;
  }
  turn(l) { for (let k = 0; k < 6 && this.sim.s.level !== l; k++) { if (!this.sim.canTurn()) { this.wait(); continue; } const p = W.PLACES.ruota; if (!this.go(p[0], p[1])) return false; if (!this.sim.turn(l)) this.wait(); } this.run(9); return this.sim.s.level === l; }
  talk(who) { for (let k = 0; k < 9; k++) { const f = this.sim.folk[who]; if (!f.hidden && !f.path && this.go(f.x, f.z, null)) { const g = this.sim.focus({ type: 'talk', id: who }); if (g && g.id === who) { const n = this.log.length; this.sim.use(g); this.run(0.2); return this.log.slice(n); } } if (!f.hidden && f.path) this.run(15); else this.wait(); } return false; }
  gather(m, n) {
    const L = { canna: 0, legno: 0, creta: 0, vetro: 0, sale: 0, erba: 0, fiore: 0, rete: 2 }[m], s = this.sim.s;
    for (let k = 0; k < 60 && (s.inv[m] || 0) < n; k++) { if (s.level !== L && !this.turn(L)) return false; const p = s.player, c = NODES.filter((o) => o.type === m && nodeReady(s, o)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); if (!c.length) { this.turn(2); this.wait(); this.turn(L); continue; } let ok = false; for (const o of c.slice(0, 5)) if (this.use('gather', o.id, o.x, o.z)) { ok = true; break; } if (!ok) this.wait(); }
    return (s.inv[m] || 0) >= n;
  }
  draw(n) { const s = this.sim.s, have = () => Object.keys(s.journal).filter((k) => SPECIES[k]).length; for (let k = 0; k < 80 && have() < n; k++) { const p = s.player, c = this.sim.fauna.filter((f) => !f.gone && f.state !== 'flee' && !s.journal[f.sp]).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); let ok = 0; for (const f of c) { if (!this.sim.walkTo(f.x, f.z)) continue; const R = SPECIES[f.sp].r * 0.8; this.run(60, () => f.gone || f.state === 'flee' || Math.hypot(f.x - p.x, f.z - p.z) < R || !this.sim.path); this.sim.path = null; this.run(0.3); const g = this.sim.focus({ type: 'draw', id: f.id }); if (g && g.type === 'draw' && g.id === f.id) { this.sim.use(g); this.run(4, () => !this.sim.act); ok = 1; break; } } if (!ok) { if (this.sim.canTurn()) this.turn(k % 3); else this.wait(); } } return have() >= n; }
  story() {
    const s = this.sim, must = (v, w) => { if (!v) throw new Error(`bot stuck: ${w} (step ${s.step}, day ${s.s.day}, level ${s.s.level}, phase ${s.s.phase})`); };
    must(this.talk('ettore'), 'ettore'); must(this.talk('ide'), 'ide'); must(s.step === 'ruota', 'ruota'); must(this.turn(0), 'turn low'); must(s.step === 'relitto', 'relitto');
    must(this.use('bottle', 'relitto', ...W.PLACES.relitto), 'bottle'); must(s.step === 'lettera', 'lettera'); must(this.talk('ide'), 'ide2'); must(s.step === 'bottiglie', 'bottiglie');
    for (const who of ['bruna', 'olmo', 'mirta', 'ettore', 'vasco']) { for (let k = 0; k < 9 && s.lead(who) !== 'new'; k++) this.wait(); must(this.talk(who), who); const a = ARCS[who]; if (a.draw) must(this.draw(a.draw), 'draw'); else for (const [m, n] of Object.entries(a.bring)) must(this.gather(m, n), m); must(this.talk(who), who + ' back'); must(s.s.arcs[who] === 2, 'arc ' + who); }
    for (let k = 0; k < 6 && !s.peace(); k++) this.wait(); must(this.talk('bruna'), 'sale'); must(this.talk('ettore'), 'saleDato'); must(this.talk('bruna'), 'lettereDate'); must(s.step === 'ide2', 'ide2 step'); must(this.talk('ide'), 'isola'); must(this.turn(2), 'high'); must(this.talk('nives'), 'nives'); must(s.step === 'patto', 'patto');
    must(s.signPact([1, 1, 1, 1]).length > 0, 'bad pact refused'); must(s.signPact([2, 0, 1, 1]).length === 0, 'pact'); while (s.s.phase !== 3) this.wait(); this.run(30); must(this.talk('ide'), 'festa'); must(s.step === 'dopo', 'dopo'); return this;
  }
}
