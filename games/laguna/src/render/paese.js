// The works of the village: what is waiting, what is being built, what stands; and the guest in the room. Mixed into View.
import * as THREE from '../../vendor/three.js';
import { solid, leaf } from './shade.js';
import { statics, Actor } from './assets.js';
import * as W from '../sim/world.js';
import { WORKS } from '../data/works.js';

const B = (id) => W.BUILDINGS.find((b) => b.id === id), low = (x, z) => Math.min(W.ground(x, z), 1.75) - 0.06;
const on = (id, model, scale = 1) => { const b = B(id); return [model, b.x, id === 'relitto' ? -1.05 : low(b.x, b.z), b.z, b.r, scale]; };
/** Where each piece stands (model, x, y, z, turn, scale) and its lamps (x, height over the piece, z, size, light on the ground). */
const PIECES = {
  pozzo: { at: [on('pozzo', 'w_pozzo')] },
  posta: { at: [on('posta', 'w_posta')], lamps: [[-1.1, 1.6, 3.1, 2.4, 1]] },
  molo: { at: [['w_molo', 4, W.DECK_Y, 4, 0, 1]], lamps: [0, 1, 2, 3].map((i) => [i % 2 ? 1.08 : -1.08, 1.5, 0.6 + i * 2.15, 2.2, 0]) },
  facciate: { at: [on('bruna', 'w_facciata1'), on('mirta', 'w_facciata2'), on('ide', 'w_facciata3')] },
  nave: { at: [on('relitto', 'w_nave', 0.95)], lamps: [[-2.55, 1.1, 0, 2.4, 0]] },
  portico: { at: [on('portico', 'w_portico')], lamps: [[0, 2.2, 0.9, 2.2, 0]] },
  burcio: { at: [on('burcio2', 'w_burcio')] },
  fonte: { at: [on('fonte', 'w_fonte')] },
  torre: { at: [on('torre', 'w_torre')] },
  cielo: { at: [['w_cielo', 0, W.ground(0, -3), -3, 0, 1]], lamps: [[-5, 2.6, -0.6, 2.2, 1], [-1.4, 2.4, 1.6, 2.6, 0], [2, 2.5, -2.6, 2.6, 0], [5.4, 2.8, 0.4, 2.2, 1]] }
};
const FRAME = { pozzo: [1, 1, 1], posta: [1.5, 1, 1], molo: [1.15, 0.8, 1.6], facciate: [1.2, 1, 0.9], nave: [1.3, 1.15, 1.2], portico: [1.7, 1, 0.8], burcio: [1.6, 0.9, 1.1], fonte: [1, 0.95, 1], torre: [1.45, 2.9, 1.65], cielo: [0.9, 1.2, 0.9] };

export const Paese = {
  async villageStart() {
    await statics('paese', this.geo); const g = this.village = {}, put = (n, x, y, z, r, s, to = this.out) => { const m = new THREE.Mesh(this.geo[n], leaf); m.position.set(x, y, z); m.rotation.y = r; m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
    for (const [k, P] of Object.entries(PIECES)) {
      const G = g[k] = { list: P.at.map((a) => put(...a)), pop: this.sim.workDone(k) ? 1 : 0, lamps: [] }; for (const m of G.list) { m.s = m.scale.x; m.visible = false; m.castShadow = !['cielo', 'molo', 'portico', 'facciate'].includes(k); /* cords and leaves: a thin shadow is not worth drawing them twice */ }
      for (const [x, y, z, s, gr] of P.lamps || []) { const h = this.halo(x, y, z, s, '#ffcf86', G.list[0]); h.ground = !!gr; if (gr) { const [, X, Y, Z] = P.at[0]; h.g.position.y = W.ground(X + x, Z + z) + 0.07 - Y; } G.lamps.push(h); }
    }
    this.frame5 = put('w_ponteggio', 0, 0, 0, 0, 1); this.pile = put('w_catasta', 0, 0, 0, 0.5, 1); this.frame5.visible = this.pile.visible = false; this.lampF = this.halo(-1.3, 2.4, 1.3, 2.2, '#ffcf86', this.frame5); this.lampF.ground = false;
    this.buildKey = '';
  },
  villageFrame(dt) {
    if (!this.village) return; const sim = this.sim, w = sim.s.works, near = (x, z, d) => Math.hypot(x - this.at.x, z - this.at.z) < d;
    for (const [k, G] of Object.entries(this.village)) {
      const done = sim.workDone(k), [bx, bz] = WORKS[k].build, seen = done && near(bx, bz, k === 'torre' ? 110 : 58); if (!done) G.pop = 0;
      if (seen && G.pop < 1) { G.pop = Math.min(1, G.pop + dt * 0.9); if (Math.random() < dt * 14) this.puff(bx + (Math.random() - 0.5) * 3, W.ground(bx, bz) + 0.6 + Math.random() * 2, bz + (Math.random() - 0.5) * 3, '#ffe9b8', 1, 0.9, 0.24); }
      const q = G.pop - 1, e = 1 + 1.9 * q ** 3 + 0.9 * q * q; for (const m of G.list) { m.visible = seen; if (seen) m.scale.setScalar(m.s * Math.max(0.01, e)); } for (const h of G.lamps) h.off = !seen;
    }
    const now = w.night || w.on, F = this.frame5, Q = this.pile; F.visible = !!w.night; this.lampF.off = !w.night; Q.visible = !!w.on && !w.night;
    if (now && this.buildKey !== now) { this.buildKey = now; const [x, z] = WORKS[now].build, [ax, az] = WORKS[now].at, deck = now === 'molo', s = FRAME[now]; F.position.set(x, deck ? W.DECK_Y : W.ground(x, z) - 0.02, z); F.scale.set(...s); F.rotation.y = B({ nave: 'relitto', burcio: 'burcio2' }[now] || '')?.r || 0; Q.position.set(ax + (deck ? 0.7 : 0), W.onDeck(ax, az) ? W.DECK_Y : W.ground(ax, az) - 0.02, az); Q.scale.setScalar(deck ? 0.75 : 1); }
    // the fountain plays: drops at low water, bubbles when the square of the Village Below is under
    if (sim.workDone('fonte') && near(58.4, 20.6, 26) && !this.sim.s.player.in && Math.random() < dt * 7) { const under = sim.waterY > W.ground(58.4, 20.6) + 1.9; this.puff(58.4 + (Math.random() - 0.5) * (under ? 1.4 : 0.5), under ? sim.waterY + 0.03 : W.ground(58.4, 20.6) + 2.3, 20.6 + (Math.random() - 0.5) * (under ? 1.4 : 0.5), '#e8fbfb', 1, under ? 0.4 : 1, 0.13); }
    if (this.guest) { const a = this.guestA; a.play(this.speaking === this.guest ? 'talk' : 'idle'); a.mixer.update(dt); }
  },
  /** A resident in your room, only for the time of the visit: the one outside waits in the simulation. */
  welcome(who, x, z, dir) {
    this.farewell(); this.guest = who; const a = this.guestA = new Actor(this.people, who), s = this.actors[who].root.scale.x; a.root.scale.setScalar(s); a.root.position.set(x, 0, z); a.root.rotation.y = dir; this.inn.add(a.root); a.play('idle');
  },
  farewell() { if (this.guest) { this.guestA.dispose(); this.guest = this.guestA = null; } }
};
