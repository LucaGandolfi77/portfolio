/**
 * Life on the streets: cars that keep to the right lane of the real road
 * graph, the vigili who chase you when you break the rules, and passers-by on
 * the pavements. Everything spawns in a ring around the player and goes away
 * behind them.
 */
import { Vector3, MathUtils } from '../vendor/three.js';
import { Vehicle, PAINTS } from './vehicles.js';
import { NPC_KINDS, GAIT } from './assets.js';
import { findPath, loseAfter } from './logic.js';

const CIVIL = ['utilitaria', 'utilitaria', 'berlina', 'berlina', 'utilitaria', 'furgone', 'motocarro', 'scooter'];
const SPEED = [7, 8, 9.5, 11, 13, 14, 22];   // by road rank, m/s
const tmp = new Vector3();

class Driver {
  constructor(game, id, node, paint) {
    this.game = game;
    this.v = new Vehicle(game.assets, id, paint);
    this.v.ai = this;
    this.prev = -1;
    this.a = node;
    this.b = this.next(node, -1);
    const [x, z] = game.world.nodes[node];
    this.v.place(x, z, 0, null, game.world);
    this.v.speed = 0;
    this.want = 8;
    this.knock = 0;
    this.blocked = 0;
    this.lane = id === 'scooter' ? 1.2 : 1.7;
    const d = this.dir();
    this.v.yaw = Math.atan2(d.x, d.z);
    this.offsetToLane();
    game.engine.scene.add(this.v.root);
    if (id !== 'scooter') {
      // somebody at the wheel
      const p = game.assets.person(NPC_KINDS[Math.floor(Math.random() * NPC_KINDS.length)], Math.floor(Math.random() * 40));
      this.v.seat(p);
    }
  }
  roadOk(ri) { const r = this.game.world.roads[ri]; return r[2] === 1 && r[0] >= 1; }
  next(at, from) {
    const opts = this.game.world.adj[at].filter(([n, , ri]) => n !== from && this.roadOk(ri));
    if (!opts.length) return from >= 0 ? from : this.game.world.adj[at][0]?.[0] ?? at;
    // prefer the bigger road, then chance
    opts.sort((p, q) => this.game.world.roads[q[2]][0] - this.game.world.roads[p[2]][0]);
    return (Math.random() < 0.55 ? opts[0] : opts[Math.floor(Math.random() * opts.length)])[0];
  }
  dir() {
    const N = this.game.world.nodes;
    return tmp.set(N[this.b][0] - N[this.a][0], 0, N[this.b][1] - N[this.a][1]).normalize();
  }
  offsetToLane() {
    const d = this.dir();
    this.v.pos.x += -d.z * this.lane;
    this.v.pos.z += d.x * this.lane;
  }
  road() {
    const W = this.game.world;
    const e = W.adj[this.a].find(([n]) => n === this.b);
    return e ? W.roads[e[2]] : null;
  }
  update(dt) {
    const g = this.game, v = this.v, W = g.world, N = W.nodes;
    if (this.knock > 0) {
      // pushed by the player: slide, then find the road again
      this.knock -= dt;
      v.pos.addScaledVector(v.vel, dt);
      v.vel.multiplyScalar(Math.exp(-2 * dt));
      W.push(v.pos, v.r);
      v.settle(W, dt);
      v.sync();
      return;
    }
    const d = this.dir().clone();
    const lane = new Vector3(-d.z, 0, d.x).multiplyScalar(this.lane);
    const bx = N[this.b][0] + lane.x, bz = N[this.b][1] + lane.z;
    const dist = Math.hypot(bx - v.pos.x, bz - v.pos.z);
    if (dist < 4) {
      const n = this.next(this.b, this.a);
      this.prev = this.a;
      this.a = this.b;
      this.b = n;
      return;
    }
    // aim at a point a little beyond on the lane, slow down for bends
    const r = this.road();
    this.want = SPEED[r ? r[0] : 2] * (g.events?.fog ? 0.6 : 1);
    const ax = N[this.a][0] + lane.x, az = N[this.a][1] + lane.z;
    const L = Math.hypot(bx - ax, bz - az) || 1;
    const t = MathUtils.clamp(((v.pos.x - ax) * (bx - ax) + (v.pos.z - az) * (bz - az)) / (L * L) + 6 / L, 0, 1);
    const tx = ax + (bx - ax) * t, tz = az + (bz - az) * t;
    const want = Math.atan2(tx - v.pos.x, tz - v.pos.z);
    let dy = want - v.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    v.yaw += MathUtils.clamp(dy, -1.4 * dt, 1.4 * dt) * Math.min(1, 0.4 + v.speed / 6);
    if (dist < 14) {
      const after = N[this.next(this.b, this.a)] || N[this.b];
      const turn = Math.abs(Math.atan2(after[0] - N[this.b][0], after[1] - N[this.b][1]) - Math.atan2(d.x, d.z));
      if (turn > 0.6) this.want = Math.min(this.want, 5);
    }
    // keep a distance from whatever is ahead
    const f = v.forward(new Vector3());
    let free = 40;
    const look = (p, r) => {
      const dx = p.x - v.pos.x, dz = p.z - v.pos.z;
      const ahead = dx * f.x + dz * f.z;
      if (ahead <= 0 || ahead > 18) return;
      const side = Math.abs(dx * -f.z + dz * f.x);
      if (side < r + 1.4) free = Math.min(free, ahead);
    };
    look(g.player.pos, 0.5);
    for (const o of g.traffic.cars) if (o !== this) look(o.v.pos, o.v.r);
    for (const o of g.traffic.vigili) look(o.v.pos, o.v.r);
    for (const o of g.traffic.people) look(o.pos, 0.35);
    if (g.player.vehicle) look(g.player.vehicle.pos, g.player.vehicle.r);
    const target = free < 6 ? 0 : free < 14 ? Math.min(this.want, (free - 6) * 0.9) : this.want;
    v.speed = MathUtils.damp(v.speed, target, target < v.speed ? 4 : 1.2, dt);
    this.blocked = free < 6 && v.speed < 0.5 ? this.blocked + dt : 0;
    if (this.blocked > 2.5 && !this.honked) { g.audio?.horn(v.pos, 0.6); this.honked = true; }
    if (this.blocked < 1) this.honked = false;
    v.forward(f);
    v.vel.copy(f).multiplyScalar(v.speed);
    v.pos.addScaledVector(v.vel, dt);
    v.settle(W, dt);
    v.animate(dt);
  }
  dispose() {
    this.game.engine.scene.remove(this.v.root);
  }
}

/** A patrol car of the vigili: follows the road graph, then drives straight at you. */
class Patrol extends Driver {
  constructor(game, node) {
    super(game, 'vigili', node);
    this.v.siren = true;
    this.v.top = 30;
    this.path = [];
    this.repath = 0;
  }
  update(dt) {
    const g = this.game, v = this.v, W = g.world;
    const target = g.player.vehicle ? g.player.vehicle.pos : g.player.pos;
    const dist = Math.hypot(target.x - v.pos.x, target.z - v.pos.z);
    this.repath -= dt;
    let tx, tz;
    if (dist < 60 && W.sight(v.pos.x, v.pos.z, target.x, target.z)) {
      tx = target.x; tz = target.z;
      this.path = [];
    } else {
      if (this.repath <= 0 || !this.path.length) {
        this.repath = 2;
        const a = W.nearestNode(v.pos.x, v.pos.z, W.isCarRoad), b = W.nearestNode(target.x, target.z, W.isCarRoad);
        this.path = (a >= 0 && b >= 0 && findPath(W.data, W.adj, a, b, W.isCarRoad)) || [];
      }
      while (this.path.length > 1) {
        const [x, z] = W.nodes[this.path[0]];
        if (Math.hypot(x - v.pos.x, z - v.pos.z) < 8) this.path.shift(); else break;
      }
      if (this.path.length) [tx, tz] = W.nodes[this.path[0]];
      else { tx = target.x; tz = target.z; }
    }
    const want = Math.atan2(tx - v.pos.x, tz - v.pos.z);
    let dy = want - v.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const ps = Math.abs(g.player.vehicle?.speed || 0);
    const top = Math.max(12, ps * 1.08 + 2);
    const steer = MathUtils.clamp(dy * 2, -1, 1);
    const close = dist < 9;
    v.update(dt, { x: -steer, y: close ? (Math.abs(dy) > 1.2 ? -1 : 0.2) : Math.abs(dy) > 1.6 ? -0.5 : 1, brake: Math.abs(dy) > 1.0 && v.speed > 12 }, W);
    v.top = top;
    v.setLights(true, g.time);
  }
}

class Walker {
  constructor(game, node, seed) {
    this.game = game;
    this.p = game.assets.person(NPC_KINDS[seed % NPC_KINDS.length], seed);
    this.p.root.scale.setScalar(0.94 + (seed % 7) * 0.02);
    this.a = node;
    this.b = this.next(node, -1);
    this.side = seed % 2 ? 1 : -1;
    this.speed = 1.15 + (seed % 5) * 0.1;
    this.pos = this.p.root.position;
    const [x, z] = game.world.nodes[node];
    this.pos.set(x, game.world.groundAt(x, z), z);
    this.flee = 0;
    this.chat = 0;
    this.p.play('walk', 0, this.speed / GAIT.walk);
    game.engine.scene.add(this.p.root);
  }
  next(at, from) {
    const W = this.game.world;
    const opts = W.adj[at].filter(([n, , ri]) => n !== from && W.isWalkRoad(ri));
    if (!opts.length) return from >= 0 ? from : at;
    return opts[Math.floor(Math.random() * opts.length)][0];
  }
  offset() {
    const W = this.game.world;
    const e = W.adj[this.a].find(([n]) => n === this.b);
    const r = e ? W.roads[e[2]] : null;
    return r && r[2] ? r[1] / 2 + 1.1 : 0.6;
  }
  update(dt, near) {
    const g = this.game, W = g.world, N = W.nodes;
    if (this.flee > 0) {
      this.flee -= dt;
      this.pos.addScaledVector(this.fleeDir, 4.5 * dt);
      W.push(this.pos, 0.35);
      this.pos.y = MathUtils.damp(this.pos.y, W.groundAt(this.pos.x, this.pos.z), 14, dt);
      if (this.flee <= 0) this.p.play('walk', 0.3, this.speed / GAIT.walk);
      if (near) this.p.update(dt);
      return;
    }
    if (this.chat > 0) { this.chat -= dt; if (near) this.p.update(dt); if (this.chat <= 0) this.p.play('walk', 0.3); return; }
    const [ax, az] = N[this.a], [bx, bz] = N[this.b];
    const L = Math.hypot(bx - ax, bz - az) || 1;
    const dx = (bx - ax) / L, dz = (bz - az) / L;
    const off = this.offset() * this.side;
    const tx = bx - dz * off, tz = bz + dx * off;
    const ddx = tx - this.pos.x, ddz = tz - this.pos.z, dist = Math.hypot(ddx, ddz);
    if (dist < 1.2) {
      const n = this.next(this.b, this.a);
      this.a = this.b;
      this.b = n;
      if (Math.random() < 0.3) this.side *= -1;   // crossing the street
      return;
    }
    this.pos.x += (ddx / dist) * this.speed * dt;
    this.pos.z += (ddz / dist) * this.speed * dt;
    W.push(this.pos, 0.3);
    this.pos.y = MathUtils.damp(this.pos.y, W.groundAt(this.pos.x, this.pos.z), 14, dt);
    const want = Math.atan2(ddx, ddz);
    let dy = want - this.p.root.rotation.y;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.p.root.rotation.y += dy * Math.min(1, dt * 6);
    if (near) this.p.update(dt);
    // a car coming fast: jump out of the way
    const pv = g.player.vehicle;
    if (pv && pv.kind !== 'plane' && Math.abs(pv.speed) > 3) {
      const rx = this.pos.x - pv.pos.x, rz = this.pos.z - pv.pos.z, d = Math.hypot(rx, rz);
      const f = pv.forward(new Vector3());
      if (d < 9 && rx * f.x + rz * f.z > -1) {
        const side = rx * -f.z + rz * f.x >= 0 ? 1 : -1;
        this.fleeDir = new Vector3(-f.z * side, 0, f.x * side);
        this.flee = 1.1;
        this.p.root.rotation.y = Math.atan2(this.fleeDir.x, this.fleeDir.z);
        this.p.play('run', 0.1, 0.8);
        if (d < pv.r + 0.6 && Math.abs(pv.speed) > 7) g.offence('pedone', this.pos);
        else if (Math.random() < 0.3) g.hud.bubble(this.pos, ['Attento!', 'Piano!', 'Ehi!', 'Ma va\' là!', 'Oh, la Madonna!'][Math.floor(Math.random() * 5)]);
      }
    }
    // step aside for traffic too: the cars brake for pedestrians, but a
    // walker crossing the lane should not wait for the bumper.
    for (const car of g.traffic.cars) {
      const rx = this.pos.x - car.v.pos.x, rz = this.pos.z - car.v.pos.z;
      const d = Math.hypot(rx, rz);
      if (d > 8 || car.v.speed < 3) continue;
      const f = car.v.forward(new Vector3());
      if (rx * f.x + rz * f.z < -1) continue;
      const side = rx * -f.z + rz * f.x >= 0 ? 1 : -1;
      this.fleeDir = new Vector3(-f.z * side, 0, f.x * side);
      this.flee = 0.8;
      this.p.root.rotation.y = Math.atan2(this.fleeDir.x, this.fleeDir.z);
      this.p.play('run', 0.1, 0.8);
      break;
    }
  }
  dispose() { this.game.engine.scene.remove(this.p.root); }
}

export class Traffic {
  constructor(game) {
    this.game = game;
    this.cars = [];
    this.vigili = [];
    this.people = [];
    this.heat = 0;
    this.unseen = 0;
    this.seed = 1;
    this.timer = 0;
  }
  get limits() {
    const q = this.game.engine.q, Q = { bassa: [10, 14], media: [18, 26], alta: [28, 40] }[q] || [18, 26];
    const boost = this.game.events?.crowd || 1;
    return { cars: Q[0], people: Math.round(Q[1] * boost) };
  }
  ringNode(min, max, ok) {
    const W = this.game.world, p = this.game.focus;
    for (let k = 0; k < 12; k++) {
      const a = Math.random() * Math.PI * 2, r = min + Math.random() * (max - min);
      const n = W.nearestNode(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, ok, 60);
      if (n < 0) continue;
      const [x, z] = W.nodes[n];
      const d = Math.hypot(x - p.x, z - p.z);
      if (d > min * 0.8 && d < max * 1.2) return n;
    }
    return -1;
  }
  update(dt) {
    const g = this.game, p = g.focus, lim = this.limits;
    if (g.interior) return;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0.25;
      const W = g.world;
      if (this.cars.length < lim.cars) {
        const n = this.ringNode(90, 240, W.isTownRoad);
        if (n >= 0) this.cars.push(new Driver(g, CIVIL[Math.floor(Math.random() * CIVIL.length)], n, PAINTS[Math.floor(Math.random() * PAINTS.length)]));
      }
      if (this.people.length < lim.people && !g.player.flying) {
        const n = this.ringNode(25, 120, W.isWalkRoad);
        if (n >= 0) this.people.push(new Walker(g, n, this.seed++));
      }
      const want = this.heat ? Math.min(4, this.heat + (this.heat >= 4 ? 1 : 0)) : 0;
      if (this.vigili.length < want) {
        const n = this.ringNode(110, 200, W.isCarRoad);
        if (n >= 0) { this.vigili.push(new Patrol(g, n)); g.audio?.siren(true); }
      }
      this.cull(this.cars, 320);
      this.cull(this.people, 170);
      if (!this.heat) this.cull(this.vigili, 0);
    }
    for (const c of this.cars) {
      const far = Math.hypot(c.v.pos.x - p.x, c.v.pos.z - p.z) > 200;
      c.update(dt);
      if (c.v.rider && !far) c.v.rider.update(dt);
    }
    for (const w of this.people) w.update(dt, Math.hypot(w.pos.x - p.x, w.pos.z - p.z) < 70);
    for (const v of this.vigili) v.update(dt);
    this.contacts();
    this.vigiliWatch(dt);
  }
  cull(list, r) {
    const p = this.game.focus;
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i], q = o.v ? o.v.pos : o.pos;
      if (Math.hypot(q.x - p.x, q.z - p.z) > r) { o.dispose(); list.splice(i, 1); }
    }
  }
  /** Bumps between the player's vehicle and the traffic. */
  contacts() {
    const g = this.game, pv = g.player.vehicle;
    if (!pv || pv.airborne) return;
    for (const c of [...this.cars, ...this.vigili]) {
      const v = c.v, dx = v.pos.x - pv.pos.x, dz = v.pos.z - pv.pos.z, d = Math.hypot(dx, dz);
      const R = (v.L + pv.L) / 4 + 0.3;
      if (d > R || d < 0.01) continue;
      const nx = dx / d, nz = dz / d, push = R - d;
      pv.pos.x -= nx * push * 0.5; pv.pos.z -= nz * push * 0.5;
      const rel = (pv.vel.x - v.vel.x) * nx + (pv.vel.z - v.vel.z) * nz;
      if (rel > 0) {
        pv.vel.x -= nx * rel * 0.8; pv.vel.z -= nz * rel * 0.8;
        if (!(c instanceof Patrol)) { c.knock = 2.5; v.vel.set(nx * rel * 0.7, 0, nz * rel * 0.7); }
        if (rel > 4) {
          g.audio?.crash(rel);
          g.offence(c instanceof Patrol ? 'vigili' : 'urto', v.pos);
          pv.health = Math.max(0, pv.health - rel);
        }
      }
    }
  }
  /** Who is watching: patrols with a line of sight, and the vigile on foot. */
  seen(pos) {
    const W = this.game.world;
    for (const v of this.vigili) if (Math.hypot(v.v.pos.x - pos.x, v.v.pos.z - pos.z) < 80 && W.sight(v.v.pos.x, v.v.pos.z, pos.x, pos.z)) return true;
    for (const s of this.game.watchers || []) if (Math.hypot(s.x - pos.x, s.z - pos.z) < 55 && W.sight(s.x, s.z, pos.x, pos.z)) return true;
    return false;
  }
  vigiliWatch(dt) {
    const g = this.game;
    if (!this.heat) return;
    const me = g.player.vehicle ? g.player.vehicle.pos : g.player.pos;
    const watched = this.vigili.some((v) => Math.hypot(v.v.pos.x - me.x, v.v.pos.z - me.z) < 70 && g.world.sight(v.v.pos.x, v.v.pos.z, me.x, me.z));
    this.unseen = watched ? 0 : this.unseen + dt;
    if (this.unseen > loseAfter(this.heat)) {
      this.heat -= 1;
      this.unseen = 0;
      g.hud.toast(this.heat ? `Li stai seminando: ${this.heat} fischiett${this.heat === 1 ? 'o' : 'i'}` : 'Seminati! I vigili rinunciano.');
      if (!this.heat) this.calm();
    }
    // caught: a patrol close and you are not moving
    const close = this.vigili.some((v) => Math.hypot(v.v.pos.x - me.x, v.v.pos.z - me.z) < 7);
    const slow = Math.abs(g.player.vehicle?.speed || g.player.speedNow || 0) < 2.5;
    this.caught = close && slow ? (this.caught || 0) + dt : 0;
    if (this.caught > 2.2) g.busted();
  }
  calm() {
    this.heat = 0;
    this.unseen = 0;
    g_siren(this.game, false);
    for (const v of this.vigili) v.v.siren = false;
  }
  clear() {
    for (const l of [this.cars, this.people, this.vigili]) { for (const o of l) o.dispose(); l.length = 0; }
  }
  /** A passer-by near the player, to talk to. */
  nearestWalker(pos, r = 2.2) {
    let best = null, bd = r;
    for (const w of this.people) {
      const d = Math.hypot(w.pos.x - pos.x, w.pos.z - pos.z);
      if (d < bd) { bd = d; best = w; }
    }
    return best;
  }
}
function g_siren(game, on) { game.audio?.siren(on); }
