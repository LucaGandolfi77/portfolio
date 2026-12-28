/**
 * Rhythm of a whole game, measured: node scripts/pace.mjs [seeds]. The automatic player finishes everything and this
 * counts how long it walks without anything happening and how many requests are open together.
 * It does not say whether the game is fun: it finds the places where it cannot be.
 */
import { Sim } from '../src/sim/sim.js';
import * as W from '../src/sim/world.js';
import { SCENES } from '../src/data/story.js';
import { QUESTS } from '../src/data/quests.js';
import { Bot } from '../test/bot.mjs';
export const LIMITS = { empty: 45, typical: 15, walking: 0.6, open: 6, offers: 3 };
const HIT = new Set(['got', 'scene', 'drew', 'spot', 'sail', 'say', 'quest', 'hint', 'choose', 'water', 'learnt', 'met']);
const len = (p, path) => { let d = 0, x = p.x, z = p.z; for (const [a, b] of path || []) { d += Math.hypot(a - x, b - z); x = a; z = b; } return d; };
export class Pacer extends Bot {
  constructor(sim) { super(sim); this.legs = []; this.leg = 0; this.walked = 0; this.read = 0; this.part = 'storia'; this.open = []; this.far = 0; }
  /** The same clock as the player's, step by step. */
  run(sec, until) {
    const step = 1 / 15; for (let t = 0; t < sec; t += step) {
      const n = this.log.length, hit = super.run(step * 0.99, until), p = this.sim.s.player, moving = !p.in && (p.speed || 0) > 0.5;
      if (moving) { this.walked += step; this.leg += step; }
      const fresh = this.log.slice(n); if (fresh.some((e) => HIT.has(e))) { if (this.leg > 1) this.legs.push({ s: this.leg, part: this.part, x: Math.round(p.x), z: Math.round(p.z), e: fresh.find((e) => HIT.has(e)) }); this.leg = 0; }
      while (this.far < this.scenes.length) { const q = SCENES[this.scenes[this.far++]]; if (q) this.read += q.reduce((a, l) => a + l[1].length / 16 + 0.5, 0); }
      this.count(); if (hit) return true;
    } return false;
  }
  count() { const S = this.sim, s = S.s, on = S.active().filter((k) => !QUESTS[k].sub).length + /* small jobs are optional and live inside their mission */ Object.values(s.arcs).filter((v) => v === 1).length, offers = S.offered().length, n = { on, offers, errands: s.errands.length, sum: on + offers + s.errands.length, part: this.part }; if (!this.top || n.sum > this.top.sum) this.top = n; if (!this.topOffers || offers > this.topOffers.offers) this.topOffers = n; }
  /** Takes the mail boat when it clearly saves road, as a person would. */
  go(x, z, goal) {
    const S = this.sim, s = S.s; if (s.flags.posta && !s.player.in && S.walkTo(x, z, goal)) {
      const direct = len(s.player, S.path); S.path = null; S.goal = null;
      if (direct > 45) { const ds = W.DOCKS.filter((d) => s.docks.includes(d.id)), by = (px, pz) => ds.map((d) => [Math.hypot(d.x - px, d.z - pz), d]).sort((a, b) => a[0] - b[0])[0], a = by(s.player.x, s.player.z), b = by(x, z);
        if (a && b && a[1] !== b[1] && (a[0] + b[0]) * 1.3 < direct * 0.6 && super.go(a[1].x, a[1].z, null) && S.sail(b[1].id)) { this.log.push('sail'); this.leg = 0; this.sails = (this.sails || 0) + 1; } }
    }
    return super.go(x, z, goal);
  }
  quest(id, o) { this.part = id; return super.quest(id, o); }
}
export function measure(seed) { const b = new Pacer(new Sim(seed)); b.story(); const story = { t: b.time, w: b.walked, r: b.read }; b.all(); return { b, story }; }
if (process.argv[1]?.endsWith('pace.mjs')) {
  const N = +process.argv[2] || 3, all = [], pick = (v, q) => v.sort((a, b) => a - b)[Math.floor((v.length - 1) * q)];
  for (let sd = 1; sd <= N; sd++) {
    const { b, story } = measure(sd), L = b.legs; all.push(b); const share = (w, t, r) => (w / (t + r));
    console.log(`seme ${sd}: storia ${(story.t / 60 + story.r / 60).toFixed(0)} min, tutto ${((b.time + b.read) / 60).toFixed(0)} min, cammino ${(share(b.walked, b.time, b.read) * 100).toFixed(0)}% (storia ${(share(story.w, story.t, story.r) * 100).toFixed(0)}%), tratto tipico ${pick(L.map((q) => q.s), 0.5).toFixed(0)} s, 9 su 10 sotto ${pick(L.map((q) => q.s), 0.9).toFixed(0)} s, battello ${b.sails || 0}, giorni ${b.sim.s.day}`);
    console.log('   insieme al massimo', JSON.stringify(b.top), 'offerte', JSON.stringify(b.topOffers));
    for (const q of [...L].sort((a, c) => c.s - a.s).slice(0, 8)) console.log(`   ${q.s.toFixed(0)} s in ${q.part} fino a (${q.x}, ${q.z}) ${q.e}`);
  }
  const by = {}; for (const b of all) for (const q of b.legs) (by[q.part] ||= []).push(q.s);
  console.log('\nper missione: cammino totale / tratto più lungo'); for (const [k, v] of Object.entries(by)) console.log(`  ${k.padEnd(12)} ${(v.reduce((a, c) => a + c, 0) / N).toFixed(0).padStart(5)} s  ${Math.max(...v).toFixed(0).padStart(4)} s  ${QUESTS[k]?.main ? `capitolo ${QUESTS[k].main + 1}` : QUESTS[k]?.sub ? `parte di ${QUESTS[k].sub}` : ''}`);
}
