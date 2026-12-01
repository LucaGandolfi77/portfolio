/**
 * Vehicles waiting by the kerb: chosen from the parking spots of
 * world.json around the player (always the same model on the same spot),
 * plus the fixed ones of the story (the bar's motocarro, Giada's racing bike,
 * the tractor, the ultralight, the balloon).
 */
import { Vehicle, PAINTS } from './vehicles.js';
import { hash } from './logic.js';

const MIX = ['utilitaria', 'utilitaria', 'utilitaria', 'berlina', 'berlina', 'furgone', 'motocarro', 'scooter', 'scooter', 'bici', 'bici', 'bici'];

export class Parked {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.spots = new Map();   // spot index -> vehicle
    this.timer = 0;
    this.used = null;
    const cell = (this.cell = 80);
    this.grid = new Map();
    game.world.data.parking.forEach(([x, z], i) => {
      const k = `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
      if (!this.grid.has(k)) this.grid.set(k, []);
      this.grid.get(k).push(i);
    });
  }
  add(id, x, z, yaw, opts = {}) {
    const v = new Vehicle(this.game.assets, id, opts.paint);
    v.place(x, z, yaw, opts.y ?? null, this.game.world);
    v.fixed = opts.fixed !== false;
    v.tag = opts.tag;
    this.list.push(v);
    this.game.engine.scene.add(v.root);
    return v;
  }
  adopt(v) {
    if (!this.list.includes(v)) this.list.push(v);
  }
  remove(v) {
    const i = this.list.indexOf(v);
    if (i >= 0) this.list.splice(i, 1);
    for (const [k, s] of this.spots) if (s === v) this.spots.delete(k);
    this.game.engine.scene.remove(v.root);
  }
  byTag(tag) { return this.list.find((v) => v.tag === tag); }
  update(dt) {
    const g = this.game;
    if (g.interior) return;
    this.timer -= dt;
    const p = g.focus;
    if (this.timer <= 0) {
      this.timer = 0.6;
      const P = g.world.data.parking;
      const cx = Math.floor(p.x / this.cell), cz = Math.floor(p.z / this.cell);
      const cap = { bassa: 12, media: 18, alta: 26 }[g.engine.q] || 18;
      for (let a = cx - 2; a <= cx + 2; a++)
        for (let b = cz - 2; b <= cz + 2; b++)
          for (const i of this.grid.get(`${a},${b}`) || []) {
            if (this.spots.has(i) || this.spots.size >= cap) continue;
            const [x, z, yaw] = P[i];
            if (Math.hypot(x - p.x, z - p.z) > 150) continue;
            const h = hash(`spot${i}`);
            const id = MIX[h % MIX.length];
            const v = this.add(id, x, z, yaw + (h & 1 ? Math.PI : 0), { paint: PAINTS[(h >> 4) % PAINTS.length], fixed: false });
            this.spots.set(i, v);
          }
      for (const [i, v] of [...this.spots]) {
        if (v === this.used || v === g.player.vehicle) { this.spots.delete(i); continue; }   // taken: no longer on its spot
        if (Math.hypot(v.pos.x - p.x, v.pos.z - p.z) > 210) this.remove(v);
      }
      for (const v of [...this.list]) {
        if (!v.fixed && v !== this.used && v !== g.player.vehicle && ![...this.spots.values()].includes(v)
          && Math.hypot(v.pos.x - p.x, v.pos.z - p.z) > 260) this.remove(v);
      }
    }
    const night = g.engine.night > 0.5;
    for (const v of this.list) {
      if (v === g.player.vehicle) v.setLights(night || g.events?.fog, g.time);
      else if (v.kind === 'plane' && v.model.prop) v.model.prop.rotation.z += 0;
    }
  }
  /** The vehicle within reach of the player, to get in. */
  nearest(pos, r = 3.2) {
    let best = null, bd = Infinity;
    for (const v of [...this.list, ...this.game.traffic.cars.map((c) => c.v)]) {
      const d = Math.hypot(v.pos.x - pos.x, v.pos.z - pos.z) - Math.max(v.L, v.W) / 2;
      if (d < r && d < bd && v.pos.y < 2) { bd = d; best = v; }
    }
    return best;
  }
  clearAll() {
    for (const v of [...this.list]) this.remove(v);
    this.spots.clear();
  }
}
