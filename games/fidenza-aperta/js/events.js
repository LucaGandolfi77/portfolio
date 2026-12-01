/**
 * The town's calendar. The clock decides what happens where:
 *   Mercato        Wednesday and Saturday 7:00–13:00, stalls in Piazza Garibaldi
 *   Aperitivo      every day 18:00–20:30, tables outside the open bars, double tips
 *   Notte Bianca   Saturday 21:00–2:00, a stage, lights and dancing in the square
 *   Raduno         Sunday 9:00–13:00, classic cars in Piazza Duomo, a race
 *   Mongolfiere    Sunday 6:00–9:30, a hot-air balloon at the airfield
 *   Nebbia         Monday and Thursday at dawn, the Po valley fog
 * plus the bells of the Duomo on the hour. Radio Stirone announces them.
 */
import { Vector3, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial, AdditiveBlending, Color } from '../vendor/three.js';
import { dayOf, minuteOfDay, isOpen, hash } from './logic.js';
import { NPC_KINDS } from './assets.js';

const H = (h, m = 0) => h * 60 + m;
export const CALENDAR = [
  { id: 'mercato', name: 'Mercato in Piazza Garibaldi', days: [2, 5], from: H(7), to: H(13), crowd: 1.6 },
  { id: 'aperitivo', name: 'Ora dell\'aperitivo', days: [0, 1, 2, 3, 4, 5, 6], from: H(18), to: H(20, 30), crowd: 1.3 },
  { id: 'notte', name: 'Notte Bianca in piazza', days: [5], from: H(21), to: H(26), crowd: 1.8 },
  { id: 'raduno', name: 'Raduno di auto d\'epoca in Piazza Duomo', days: [6], from: H(9), to: H(13), crowd: 1.3 },
  { id: 'mongolfiere', name: 'Mongolfiera all\'alba al campo volo', days: [6], from: H(6), to: H(9, 30), crowd: 1 },
  { id: 'nebbia', name: 'Nebbia in Bassa', days: [0, 3], from: H(5), to: H(10, 30), crowd: 0.8 },
];
/** Is an event of the calendar on at game minute m? (spans past midnight count) */
export function eventOn(e, m) {
  const d = dayOf(m), t = minuteOfDay(m);
  if (e.days.includes(d) && t >= e.from && t < Math.min(e.to, 1440)) return true;
  return e.to > 1440 && e.days.includes((d + 6) % 7) && t < e.to - 1440;
}
/** The next start of an event after m, in minutes from m. */
export function nextStart(e, m) {
  for (let k = 0; k < 7 * 1440; k += 10) if (eventOn(e, m + k)) return k;
  return Infinity;
}

export class Events {
  constructor(game) {
    this.game = game;
    this.on = {};
    this.sets = {};
    this.crowd = 1;
    this.fogLevel = 0;
    this.forceFog = false;
    this.festa = false;
    this.lastHour = -1;
    this.timer = 0;
    this.sparks = [];
    this.announced = new Set();
  }
  get aperitivo() { return !!this.on.aperitivo; }
  get fog() { return this.fogLevel > 0.3; }

  update(dt) {
    const g = this.game, m = g.save.clock;
    this.timer -= dt;
    if (this.timer <= 0) { this.timer = 1; this.refresh(); }
    // fog fades in and out
    const wantFog = this.forceFog || this.on.nebbia ? 0.85 : 0;
    this.fogLevel += (wantFog - this.fogLevel) * Math.min(1, dt * 0.25);
    g.engine.fogBoost = this.fogLevel;
    // the hours from the Duomo
    const hour = Math.floor(minuteOfDay(m) / 60);
    if (hour !== this.lastHour) {
      if (this.lastHour >= 0 && hour >= 7 && hour <= 22 && !g.interior) {
        const d = Math.hypot(g.focus.x + 267, g.focus.z - 3);
        if (d < 1200) g.audio?.bells(hour > 12 ? hour - 12 : hour);
      }
      this.lastHour = hour;
    }
    this.updateSparks(dt);
    for (const s of Object.values(this.sets)) for (const p of s.people || []) if (Math.hypot(p.root.position.x - g.focus.x, p.root.position.z - g.focus.z) < 90) p.update(dt);
  }

  refresh(force = false) {
    const g = this.game, m = g.save.clock;
    let crowd = 1;
    for (const e of CALENDAR) {
      const on = eventOn(e, m) || (e.id === 'notte' && this.festa);
      // Radio Stirone: half an hour before, and at the start
      const soon = nextStart(e, m);
      const key = `${e.id}:${Math.floor((m + soon) / 60)}`;
      if (soon > 0 && soon <= 30 && !this.announced.has(key)) {
        this.announced.add(key);
        g.radio(`Fra mezz'ora: ${e.name}. Non mancate!`);
      }
      if (on && !this.on[e.id]) { this.start(e); }
      else if (!on && this.on[e.id]) this.stop(e);
      if (on) crowd = Math.max(crowd, e.crowd);
    }
    this.crowd = crowd;
    if (force || this.on.aperitivo) this.dehors();
  }
  start(e) {
    this.on[e.id] = true;
    if (e.id !== 'aperitivo') g_radio(this.game, `Adesso: ${e.name}!`);
    if (e.id === 'mercato') this.mercato();
    if (e.id === 'notte') this.notte();
    if (e.id === 'raduno') this.raduno();
    if (e.id === 'mongolfiere') this.mongolfiera();
  }
  stop(e) {
    this.on[e.id] = false;
    this.clearSet(e.id);
    if (e.id === 'aperitivo') this.clearSet('dehors');
    if (e.id === 'notte') this.festa = false;
    if (e.id === 'mongolfiere') { const b = this.game.parked.byTag('mongolfiera'); if (b && b !== this.game.player.vehicle) this.game.parked.remove(b); }
  }
  clearSet(id) {
    const s = this.sets[id];
    if (!s) return;
    for (const o of s.objects) this.game.engine.scene.remove(o);
    for (const p of s.people || []) this.game.engine.scene.remove(p.root);
    for (const v of s.vehicles || []) if (v !== this.game.player.vehicle) this.game.parked.remove(v);
    delete this.sets[id];
  }
  set(id) { return this.sets[id] || (this.sets[id] = { objects: [], people: [], vehicles: [] }); }
  add(id, obj, x, z, yaw = 0, y = 0) {
    obj.position.set(x, y || this.game.world.groundAt(x, z), z);
    obj.rotation.y = yaw;
    this.game.engine.scene.add(obj);
    this.set(id).objects.push(obj);
    return obj;
  }
  person(id, who, x, z, yaw, anim, seed) {
    const p = this.game.assets.person(who, seed);
    p.root.position.set(x, this.game.world.groundAt(x, z), z);
    p.root.rotation.y = yaw;
    p.play(anim, 0);
    p.mixer.update(Math.random() * 3);
    this.game.engine.scene.add(p.root);
    this.set(id).people.push(p);
    return p;
  }
  free(x, z, r = 1.5) {
    const W = this.game.world;
    return !W.blocked(x, z) && !W.blocked(x + r, z) && !W.blocked(x - r, z) && !W.blocked(x, z + r) && !W.blocked(x, z - r);
  }
  /** Stalls on both sides of the square, each with somebody selling. */
  mercato() {
    const c = this.game.world.byId['piazza-garibaldi'];
    const cols = ['#c8342a', '#2f6b4f', '#2e5c9a', '#d9a32e', '#7a3b8a'];
    let k = 0;
    for (let i = -3; i <= 3; i++) for (const side of [-1, 1]) {
      const x = c.x + i * 5.5, z = c.z + side * 9;
      if (!this.free(x, z, 2)) continue;
      const s = this.add('mercato', this.game.assets.prop('bancarella'), x, z, side > 0 ? Math.PI : 0);
      s.traverse((o) => {
        if (!o.isMesh) return;
        const list = [].concat(o.material).map((mt) => (mt.name === 'tenda_bancarella' ? tintClone(mt, cols[k % 5]) : mt));
        o.material = list.length === 1 ? list[0] : list;
      });
      this.person('mercato', NPC_KINDS[(k + 3) % NPC_KINDS.length], x, z + side * 1.4, side > 0 ? Math.PI : 0, k % 2 ? 'talk' : 'idle', 100 + k);
      k++;
    }
  }
  /** Tables outside the open bars near the player at aperitivo time. */
  dehors() {
    const g = this.game, m = g.save.clock, f = g.focus;
    const s = this.set('dehors');
    s.bars = s.bars || new Set();
    for (const p of g.world.places) {
      if (p.cat !== 'food' || !p.door || s.bars.has(p.id) || s.bars.size > 10) continue;
      if (Math.hypot(p.x - f.x, p.z - f.z) > 260 || !isOpen(p.week, m)) continue;
      s.bars.add(p.id);
      const [x, z, yaw] = p.door;
      for (let k = 0; k < 2; k++) {
        const side = k ? 1 : -1;
        const tx = x + Math.sin(yaw) * 3.2 + Math.cos(yaw) * side * 2.4, tz = z + Math.cos(yaw) * 3.2 - Math.sin(yaw) * side * 2.4;
        if (!this.free(tx, tz, 1.3)) continue;
        this.add('dehors', g.assets.prop('dehors'), tx, tz, yaw);
        const seed = hash(p.id) + k;
        for (const sx of [-0.72, 0.72]) {
          if ((seed + (sx > 0 ? 1 : 0)) % 3 === 0) continue;
          const px = tx + Math.cos(yaw) * sx, pz = tz - Math.sin(yaw) * sx;
          this.person('dehors', NPC_KINDS[(seed + (sx > 0 ? 2 : 0)) % NPC_KINDS.length], px, pz, yaw + (sx < 0 ? Math.PI / 2 : -Math.PI / 2), seed % 2 ? 'drink' : 'talk', seed);
        }
      }
    }
  }
  /** The stage in Piazza Garibaldi, lights and a dancing crowd. */
  notte() {
    const g = this.game, c = g.world.byId['piazza-garibaldi'];
    this.add('notte', g.assets.prop('palco'), c.x - 2, c.z - 14, 0);
    for (const [dx, dz, yaw] of [[-12, 0, Math.PI / 2], [12, 0, Math.PI / 2], [0, 10, 0], [0, -4, 0]]) {
      if (this.free(c.x + dx, c.z + dz, 0.5)) this.add('notte', g.assets.prop('luminarie'), c.x + dx, c.z + dz, yaw);
    }
    for (let k = 0; k < 16; k++) {
      const a = k * 2.4, r = 4 + (k % 4) * 1.6;
      const x = c.x - 2 + Math.cos(a) * r, z = c.z - 4 + Math.sin(a) * r * 0.7;
      if (this.free(x, z, 0.4)) this.person('notte', NPC_KINDS[k % NPC_KINDS.length], x, z, Math.PI + Math.cos(a) * 0.4, k % 5 ? 'dance' : 'cheer', 300 + k);
    }
    this.stage = new Vector3(c.x - 2, 0, c.z - 9);
  }
  raduno() {
    const g = this.game, c = g.world.byId['piazza-duomo'];
    const paints = ['#9fd0c4', '#e9c46a', '#e76f51', '#8ab17d', '#f4a3b4', '#264653'];
    paints.forEach((p, k) => {
      const x = c.x - 6 + (k % 3) * 5, z = c.z + 12 + Math.floor(k / 3) * 7;
      if (!this.free(x, z, 2)) return;
      const v = g.parked.add('epoca', x, z, Math.PI / 2, { paint: p, fixed: true, tag: `epoca${k}` });
      this.set('raduno').vehicles.push(v);
      this.person('raduno', NPC_KINDS[(k + 1) % NPC_KINDS.length], x + 2.2, z, -Math.PI / 2, k % 2 ? 'talk' : 'idle', 200 + k);
    });
    this.raduno_at = new Vector3(c.x, 0, c.z + 8);
  }
  mongolfiera() {
    const g = this.game, af = g.missions.airfield();
    const p = af.hangar.clone().add(new Vector3(40, 0, 30));
    const v = g.parked.add('mongolfiera', p.x, p.z, 0, { fixed: true, tag: 'mongolfiera' });
    this.set('mongolfiere').vehicles.push(v);
  }

  /* -------------------------------------------------------------- fireworks */
  fireworks(n = 12) {
    const g = this.game, c = g.world.byId['piazza-garibaldi'];
    for (let k = 0; k < n; k++) setTimeout(() => this.burst(new Vector3(c.x + (Math.random() - 0.5) * 60, 60 + Math.random() * 40, c.z - 30 + (Math.random() - 0.5) * 40)), k * 650);
  }
  burst(at) {
    const n = 140, pos = new Float32Array(n * 3), vel = [];
    const col = new Color().setHSL(Math.random(), 0.9, 0.6);
    for (let i = 0; i < n; i++) {
      pos.set([at.x, at.y, at.z], i * 3);
      const a = Math.random() * Math.PI * 2, b = Math.acos(Math.random() * 2 - 1), s = 14 + Math.random() * 6;
      vel.push(new Vector3(Math.sin(b) * Math.cos(a) * s, Math.cos(b) * s, Math.sin(b) * Math.sin(a) * s));
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    const pts = new Points(geo, new PointsMaterial({ color: col, size: 1.6, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false }));
    this.game.engine.scene.add(pts);
    this.sparks.push({ pts, vel, t: 2.6 });
    this.game.audio?.noise(0.5, 0.25, 180);
  }
  updateSparks(dt) {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.t -= dt;
      const p = s.pts.geometry.attributes.position;
      for (let k = 0; k < s.vel.length; k++) {
        s.vel[k].y -= 6 * dt;
        s.vel[k].multiplyScalar(Math.exp(-1.2 * dt));
        p.setXYZ(k, p.getX(k) + s.vel[k].x * dt, p.getY(k) + s.vel[k].y * dt, p.getZ(k) + s.vel[k].z * dt);
      }
      p.needsUpdate = true;
      s.pts.material.opacity = Math.max(0, s.t / 2.6);
      if (s.t <= 0) { this.game.engine.scene.remove(s.pts); s.pts.geometry.dispose(); this.sparks.splice(i, 1); }
    }
  }

  /** What is on now and what comes next, for the phone. */
  agenda() {
    const m = this.game.save.clock;
    return CALENDAR.map((e) => ({ ...e, now: eventOn(e, m), next: nextStart(e, m) })).sort((a, b) => a.next - b.next);
  }
}
function tintClone(m, col) { const c = m.clone(); c.color.set(col); return c; }
function g_radio(game, text) { game.radio(text); }
