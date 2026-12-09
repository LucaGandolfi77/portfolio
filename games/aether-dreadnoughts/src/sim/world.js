/* The simulation world: ships, projectiles, islands, beacons, visibility and scoring. No rendering, no DOM. */
import { CLASSES, TIER_DETECT, FIRE_TIME, GRAVITY, DT } from './data.js';
import { RNG } from './rng.js';
import { createShip, stepShip, separate } from './ship.js';
import { stepProjectiles, processCommands, pointDefence } from './combat.js';
import { losBlocked } from './ballistics.js';
import { think } from './ai.js';
import { THEATERS, currentAt, stepTheater } from './theaters.js';

const SCORE_WIN = 1000;
const BEACON_PPS = 1.0;
const KILL_POINTS = 25;

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.rng = new RNG(seed);
    this.time = 0;
    this.gravity = GRAVITY;
    this.ships = [];
    this.islands = [];
    this.beacons = [];
    this.smokes = [];
    for (let i = 0; i < 48; i++) this.smokes.push({ x: 0, y: 0, z: 0, r: 0, life: 0, max: 1 });
    this.shells = [];
    for (let i = 0; i < 420; i++) this.shells.push({ alive: false, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, owner: 0, team: 0, ord: 'he', age: 0, dmg: 0, pen: 0, fireCh: 0 });
    this.torps = [];
    for (let i = 0; i < 40; i++) this.torps.push({ alive: false, x: 0, y: 0, z: 0, h: 0, speed: 0, life: 0, arm: 0, owner: 0, team: 0, dmg: 0 });
    this.events = [];
    this.autoClear = true;
    this.score = [0, 0];
    this.player = null;
    this.mode = null;
    this.result = null;
    this.map = new Map();
    this._vis = 0;
    this.teamName = ['Crown Fleet', 'Iron Syndicate'];
    this.hook = null; this.theater = THEATERS.sunset; this.hazards = []; this.hzT = 5; this.windV = null; this.vortex = null; this.orbiters = [];
  }

  /* Drift current (solar wind / vortex) at a point; fills and returns `out`. */
  current(x, z, out) { return currentAt(this, x, z, out); }

  byId(id) { return this.map.get(id) || null; }

  addShip(spec) {
    const s = createShip(spec);
    this.ships.push(s);
    this.map.set(s.id, s);
    if (s.isPlayer) this.player = s;
    return s;
  }

  addSmoke(x, y, z, r, life) {
    let best = this.smokes[0];
    for (let i = 0; i < this.smokes.length; i++) { const o = this.smokes[i]; if (o.life <= 0) { best = o; break; } if (o.life < best.life) best = o; }
    best.x = x; best.y = y; best.z = z; best.r = r; best.life = life; best.max = life;
    this.events.push({ t: 'smoke', x, y, z, r });
  }

  damage(s, amt, att, kind) {
    if (!s.alive || amt <= 0 || s.invulnerable) return;
    if (s.aegis > 0 && kind !== 'pulse') amt *= 1 - s.aegis;                  // the Halcyon Matriarch's Aegis field
    s.hp -= amt;
    if (att) { att.stat.dmg += amt; s.lastHitBy = att.id; s.lastHitT = this.time; }
    if (s.hp <= 0) this.kill(s, att || this.byId(s.lastHitBy));
  }

  kill(s, att) {
    if (!s.alive) return;
    s.alive = false; s.hp = 0; s.sinkT = 0; s.fireT[0] = s.fireT[1] = 0;
    if (att && att !== s) { att.stat.kills++; if (att.team !== s.team) this.score[att.team] += this.mode && this.mode.id === 'domination' ? KILL_POINTS : 0; }
    this.events.push({ t: 'downed', id: s.id, owner: att ? att.id : 0, x: s.x, y: s.y, z: s.z, team: s.team });
  }

  ignite(s, att) {
    let slot = -1;
    for (let i = 0; i < 2; i++) if (s.fireT[i] <= 0) { slot = i; break; }
    if (slot < 0) slot = s.fireT[0] < s.fireT[1] ? 0 : 1;
    s.fireT[slot] = FIRE_TIME;
    if (att) att.stat.fires++;
    this.events.push({ t: 'fire', id: s.id, owner: att ? att.id : 0 });
  }

  arcHit(att, e, dmg) {
    const sp = CLASSES[att.cls].special;
    this.damage(e, dmg, att, 'arc');
    if (!e.alive) return;
    e.rudderJam = Math.max(e.rudderJam, sp.jam);
    if (this.rng.next() < 0.35) e.leak = Math.max(e.leak, 0.6);
    this.events.push({ t: 'archit', id: e.id, owner: att.id });
  }

  detectRange(e) {
    const c = CLASSES[e.cls];
    let r = c.detect * TIER_DETECT[e.tier] * this.theater.detect;
    if (e.shroudT > 0) r *= 0.4;
    else {
      for (let i = 0; i < this.smokes.length; i++) {
        const o = this.smokes[i];
        if (o.life > 0 && Math.hypot(o.x - e.x, o.z - e.z) < o.r) { r *= 0.4; break; }
      }
    }
    if (this.time - e.lastFire < 4) r = Math.max(r, c.detect * 0.9) * 1.25;
    return r;
  }

  isSpotted(team, e) { return e.team === team || e.spotUntil[team] > this.time || !e.alive; }

  updateVisibility() {
    const ships = this.ships, near = 620 * this.theater.detect, night = !!this.theater.night;
    for (let t = 0; t < 2; t++) {
      for (let i = 0; i < ships.length; i++) {
        const e = ships[i];
        if (!e.alive || e.team === t) continue;
        const dr = this.detectRange(e);
        let seen = e.revealedUntil > this.time;
        for (let j = 0; j < ships.length && !seen; j++) {
          const a = ships[j];
          if (!a.alive || a.team !== t) continue;
          const d = Math.hypot(a.x - e.x, a.z - e.z, a.y - e.y);
          if (a.radarT > 0 && d < 3600) { seen = true; break; }
          if (d < near || (d <= dr && !losBlocked(this, a.x, a.y, a.z, e.x, e.y, e.z))) seen = true;
        }
        if (!seen && night) {                                     // by night a captured beacon lights the ships around it for its owner
          for (let k = 0; k < this.beacons.length; k++) {
            const b = this.beacons[k];
            if (b.owner === t && Math.hypot(b.x - e.x, b.z - e.z) < b.r * 1.3) { seen = true; break; }
          }
        }
        if (seen) e.spotUntil[t] = this.time + 2.5;
      }
    }
  }

  step(dt = DT) {
    if (this.autoClear) this.events.length = 0;
    if (this.result) { this.time += dt; return; }
    if (this.hook) { this.hook(this); if (this.result) { this.time += dt; return; } }   // replay recording / playback of the player's commands
    this.time += dt;
    stepTheater(this, dt);
    const ships = this.ships;
    for (let i = 0; i < ships.length; i++) {
      const s = ships[i];
      if (s.brain && s.alive) think(this, s, dt);
      if (s.alive) {
        processCommands(this, s);
        if (s.want[0] || s.want[1] || s.want[2]) s.fireHeld = true;
      }
      stepShip(this, s, dt);
      if (s.alive) pointDefence(this, s, dt);
    }
    separate(ships);
    stepProjectiles(this, dt);
    for (let i = 0; i < this.smokes.length; i++) if (this.smokes[i].life > 0) this.smokes[i].life -= dt;
    this._vis -= dt;
    if (this._vis <= 0) { this._vis = 0.1; this.updateVisibility(); }
    if (this.mode) this.mode.update(this, dt);
    if (!this.result) this.checkEnd();
  }

  teamAlive(t) { let n = 0; for (let i = 0; i < this.ships.length; i++) { const s = this.ships[i]; if (s.alive && s.team === t && s.cls !== 'zeppelin') n++; } return n; }

  checkEnd() {
    if (this.mode && this.mode.check) {
      const r = this.mode.check(this);
      if (r) { this.result = r; this.events.push({ t: 'end', ...r }); }
    }
  }

  /* Rewards for the player: Brass Sovereigns and Aether XP. */
  reward() {
    const p = this.player;
    if (!p) return { sov: 0, xp: 0 };
    const win = this.result && this.result.winner === p.team;
    const st = p.stat;
    const bo = win && this.mode && this.mode.bonus ? this.mode.bonus : { sov: 0, xp: 0 };
    const sov = Math.round(st.dmg / 18 + st.kills * 70 + st.cit * 35 + (win ? 450 : 120) + bo.sov);
    const xp = Math.round(st.dmg / 40 + st.kills * 40 + st.cit * 20 + (win ? 260 : 70) + bo.xp);
    const k = this.theater.reward || 1;
    return { sov: Math.round(sov * k), xp: Math.round(xp * k) };
  }
}

export { SCORE_WIN, BEACON_PPS };
