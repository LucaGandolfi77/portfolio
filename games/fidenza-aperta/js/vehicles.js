/**
 * Everything with wheels, wings or a basket. A Vehicle carries its model, a
 * rider, and an arcade physics model chosen by its kind:
 *   car      cars, van, motocarro, tractor, scooter (four or two wheels)
 *   bike     bicycles: pedalling, leaning
 *   plane    the ultralight: taxi, take off, fly, land
 *   balloon  the hot-air balloon: burner up, vent down, drift with the wind
 * Models face +z; yaw turns them about y (forward = (sin yaw, 0, cos yaw)).
 */
import { Group, Vector3, MathUtils } from '../vendor/three.js';

export const PAINTS = ['#d9442f', '#2f5f9e', '#f2f1ec', '#3a8f5c', '#e7cf5b', '#1d1f24', '#8a8f96', '#7a2b3a', '#4fa3c7', '#f08a24'];
const KIND = { bici: 'bike', bici_corsa: 'bike', ultraleggero: 'plane', mongolfiera: 'balloon' };
const RIDE = { bike: 'pedal', scooter: 'drive' };
// height of the pelvis above the feet in the seated clips (blender/build_people.py)
const HIPS = { drive: 0.54, sit: 0.54, pedal: 0.54 };
export const NAMES = {
  utilitaria: 'Utilitaria', berlina: 'Berlina', furgone: 'Furgone', vigili: 'Auto dei vigili', epoca: 'Auto d\'epoca',
  motocarro: 'Motocarro', scooter: 'Scooter', bici: 'Bicicletta', bici_corsa: 'Bici da corsa', trattore: 'Trattore',
  ultraleggero: 'Ultraleggero', mongolfiera: 'Mongolfiera',
};

export class Vehicle {
  constructor(assets, id, paint) {
    this.id = id;
    const v = assets.vehicle(id, paint);
    this.model = v;
    this.meta = v.meta;
    this.kind = KIND[id] || 'car';
    this.root = new Group();
    this.root.add(v.root);
    this.root.rotation.order = 'YXZ';
    for (const w of v.wheels) w.o.rotation.order = 'YXZ';
    this.pos = this.root.position;
    this.yaw = 0;
    this.vel = new Vector3();
    this.speed = 0;          // along the nose, m/s
    this.steer = 0;
    this.pitch = 0;
    this.roll = 0;
    this.vy = 0;
    this.throttle = 0.65;
    this.airborne = false;
    this.L = this.meta.length || 4;
    this.W = this.meta.width || 1.7;
    this.r = Math.min(this.W / 2, 1.0);
    this.top = (this.meta.speed || 30) * (this.kind === 'car' ? 0.78 : 1);
    this.boost = 1;          // engine upgrades from Bruno's garage
    this.health = 100;
    this.rider = null;
    this.wind = new Vector3(0.8, 0, -0.5);
    this.lights = false;
    this.siren = false;
  }
  get two() { return !!this.meta.two_wheels; }
  forward(out = new Vector3()) { return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  place(x, z, yaw, y = null, world = null) {
    this.pos.set(x, y ?? (world ? world.groundAt(x, z) : 0), z);
    this.yaw = yaw;
    this.vel.set(0, 0, 0);
    this.speed = 0;
    this.sync();
  }
  sync() {
    this.root.rotation.set(this.kind === 'plane' ? -this.pitch : 0, this.yaw, this.roll);
  }

  /* -------------------------------------------------------------- the rider */
  seat(person) {
    this.rider = person;
    const anim = RIDE[this.kind] || RIDE[this.id] || (this.kind === 'balloon' ? 'idle' : 'drive');
    const s = this.model.seat;
    this.root.add(person.root);
    person.root.position.set(s.x, s.y - (HIPS[anim] ?? 0), s.z);
    person.root.rotation.set(0, 0, 0);
    person.play(anim, 0.1);
    this.riderAnim = anim;
  }
  unseat() {
    const p = this.rider;
    if (!p) return null;
    this.root.remove(p.root);
    this.rider = null;
    return p;
  }
  /** Where the rider steps out: on the left of the vehicle. */
  exitPoint(world) {
    const f = this.forward();
    const side = new Vector3(f.z, 0, -f.x); // left of the nose
    for (const k of [1, -1]) {
      const p = this.pos.clone().addScaledVector(side, k * (this.W / 2 + 0.8));
      p.y = 0;
      if (!world.blocked(p.x, p.z)) return p;
    }
    return this.pos.clone().addScaledVector(f, -(this.L / 2 + 1)).setY(0);
  }

  /* -------------------------------------------------------------- physics */
  /** ctrl: {x, y, run, brake, up, down}. Returns the impact speed of a crash (0 if none). */
  update(dt, ctrl, world) {
    if (this.kind === 'plane') return this.fly(dt, ctrl, world);
    if (this.kind === 'balloon') return this.float(dt, ctrl, world);
    return this.drive(dt, ctrl, world);
  }

  drive(dt, ctrl, world) {
    const bike = this.kind === 'bike';
    const top = this.top * this.boost * (ctrl.run ? 1.08 : 1);
    const acc = bike ? 3.2 : this.id === 'trattore' ? 3 : 7.5 * this.boost;
    const f = this.forward();
    let fs = this.vel.dot(f);
    const lat = this.vel.clone().addScaledVector(f, -fs);
    const t = ctrl.y;
    if (t > 0.05) fs += acc * t * dt * (1 - Math.max(0, fs) / top);
    else if (t < -0.05) fs += (fs > 0.6 ? -16 : -4) * -t * dt;
    if (fs < -top * 0.3) fs = -top * 0.3;
    // air drag grows with the square of speed, plus a little rolling friction
    const cd = bike ? 0.01 : this.kind === 'plane' ? 0.0015 : 0.0035;
    fs -= fs * Math.abs(fs) * cd * dt + Math.sign(fs) * Math.min(Math.abs(fs), 0.8 * dt);
    if (ctrl.brake) fs -= Math.sign(fs) * Math.min(Math.abs(fs), (bike ? 6 : 9) * dt);
    // steering: lighter at speed
    const maxSteer = (bike ? 0.55 : 0.6) / (1 + Math.abs(fs) * (bike ? 0.08 : 0.12));
    this.steer = MathUtils.damp(this.steer, ctrl.x * maxSteer, 8, dt);
    const wb = Math.max(1.1, this.L * 0.62);
    this.yaw -= (fs / wb) * Math.tan(this.steer) * dt;
    // grip: the handbrake lets the tail slide
    const grip = ctrl.brake && !bike ? 1.6 : bike ? 14 : 9;
    lat.multiplyScalar(Math.exp(-grip * dt));
    this.forward(f);
    this.vel.copy(f).multiplyScalar(fs).add(lat);
    this.pos.addScaledVector(this.vel, dt);
    this.speed = fs;
    this.settle(world, dt);
    const hit = this.collide(world);
    this.animate(dt, ctrl);
    return hit;
  }

  /** Keeps the wheels on the street, the square or the field under them. */
  settle(world, dt, rate = 14) {
    const g = world.groundAt(this.pos.x, this.pos.z);
    this.pos.y = dt ? MathUtils.damp(this.pos.y, g, rate, dt) : g;
    if (this.pos.y < g - 0.25) this.pos.y = g - 0.25;
  }

  /** Two circles along the body against buildings and trees. */
  collide(world) {
    const f = this.forward();
    const k = Math.max(0, this.L / 2 - this.r);
    let impact = 0;
    for (const s of k > 0.2 ? [k, -k] : [0]) {
      const c = { x: this.pos.x + f.x * s, z: this.pos.z + f.z * s };
      const n = world.push(c, this.r, this.pos.y);
      if (n) {
        this.pos.x += c.x - (this.pos.x + f.x * s);
        this.pos.z += c.z - (this.pos.z + f.z * s);
        const vn = this.vel.x * n.x + this.vel.z * n.z;
        if (vn < 0) {
          this.vel.x -= n.x * vn * 1.25;
          this.vel.z -= n.z * vn * 1.25;
          impact = Math.max(impact, -vn);
        }
      }
    }
    if (impact > 3) this.health = Math.max(0, this.health - impact * 1.5);
    return impact;
  }

  animate(dt, ctrl) {
    const spin = (this.speed * dt);
    for (const w of this.model.wheels) {
      w.o.rotation.x += spin / Math.max(0.15, w.r);
      if (w.front) w.o.rotation.y = -this.steer * (this.two ? 0.8 : 1);
    }
    if (this.model.prop) this.model.prop.rotation.z += dt * (this.airborne ? 60 : this.speed > 0.5 || ctrl?.y ? 40 : 0);
    // body: lean on two wheels, a little roll in cars
    const turn = this.speed * Math.tan(this.steer);
    if (this.two) this.roll = MathUtils.damp(this.roll, MathUtils.clamp(turn * 0.08, -0.5, 0.5), 6, dt);
    else if (this.kind === 'car') this.roll = MathUtils.damp(this.roll, MathUtils.clamp(-turn * 0.008, -0.05, 0.05), 5, dt);
    this.sync();
    if (this.rider && this.riderAnim === 'pedal') this.rider.play('pedal', 0.2, MathUtils.clamp(Math.abs(this.speed) / 6, 0.15, 1.6));
  }

  /* -------------------------------------------------------------- flight */
  fly(dt, ctrl, world) {
    if (!this.airborne) {
      // taxi and take-off run
      const hit = this.drive(dt, { ...ctrl, y: ctrl.run ? 1 : ctrl.y }, world);
      this.top = 34;
      if (this.speed > 22 && (ctrl.up || ctrl.y > 0.5 && ctrl.run)) {
        this.airborne = true;
        this.pitch = 0.18;
        this.throttle = 0.85;
      }
      this.pitch = MathUtils.damp(this.pitch, 0, 4, dt);
      this.sync();
      return hit;
    }
    if (ctrl.run) this.throttle = Math.min(1, this.throttle + dt * 0.5);
    if (ctrl.down || ctrl.brake) this.throttle = Math.max(0, this.throttle - dt * 0.5);
    // stick: up climbs, sideways banks and turns
    this.pitch = MathUtils.clamp(this.pitch + ctrl.y * 0.9 * dt, -0.6, 0.55);
    this.pitch = MathUtils.damp(this.pitch, 0, ctrl.y ? 0 : 0.6, dt);
    this.roll = MathUtils.damp(this.roll, ctrl.x * 0.75, 3, dt);
    this.yaw -= this.roll * 0.75 * dt;
    const target = 18 + 36 * this.throttle;
    this.speed = MathUtils.damp(this.speed, target, 0.6, dt) - 9.8 * Math.sin(this.pitch) * dt * 0.8;
    this.stall = this.speed < 17;
    if (this.stall) this.pitch = MathUtils.damp(this.pitch, -0.45, 1.2, dt);
    const f = new Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    this.vel.copy(f).multiplyScalar(this.speed);
    if (this.stall) this.vel.y -= 4;
    this.pos.addScaledVector(this.vel, dt);
    if (this.pos.y > 650) { this.pos.y = 650; this.pitch = Math.min(this.pitch, 0); }
    for (const w of this.model.wheels) w.o.rotation.x += dt * 2;
    if (this.model.prop) this.model.prop.rotation.z += dt * (20 + 50 * this.throttle);
    this.sync();
    // touching down: gentle and level lands, anything else is a crash
    const roof = world.roofAt(this.pos.x, this.pos.z);
    const ground = world.groundAt(this.pos.x, this.pos.z);
    if (this.pos.y <= Math.max(roof, ground) + 0.05) {
      const sink = -this.vel.y;
      if (roof === 0 && sink < 5 && Math.abs(this.roll) < 0.35 && this.pitch > -0.25) {
        this.airborne = false;
        this.pos.y = ground;
        this.vel.y = 0;
        this.pitch = 0;
        this.roll = 0;
        this.landed = true;
        return 0;
      }
      this.crashed = true;
      return 30;
    }
    return 0;
  }

  float(dt, ctrl, world) {
    const lift = ctrl.up || ctrl.y > 0.6 ? 2.4 : ctrl.down || ctrl.y < -0.6 ? -2.2 : -0.35;
    this.vy = MathUtils.damp(this.vy, lift, 0.8, dt);
    this.burner = lift > 0;
    // the wind turns slowly with height: climbing is the only way to steer
    const h = this.pos.y;
    const ang = 0.6 + h * 0.004;
    const wind = new Vector3(Math.cos(ang), 0, Math.sin(ang)).multiplyScalar(h > 3 ? 2.2 + h * 0.01 : 0);
    const push = new Vector3(ctrl.x, 0, 0);
    this.vel.set(wind.x + push.x * 0.8, this.vy, wind.z);
    this.pos.addScaledVector(this.vel, dt);
    const roof = Math.max(world.roofAt(this.pos.x, this.pos.z), world.groundAt(this.pos.x, this.pos.z));
    if (this.pos.y < roof) { this.pos.y = roof; this.vy = Math.max(0, this.vy); }
    if (this.pos.y > 420) this.pos.y = 420;
    this.airborne = this.pos.y > roof + 0.2;
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    this.yaw += dt * 0.05;
    this.sync();
    return 0;
  }

  /** Headlights and the blue lights of the vigili. */
  setLights(on, t = 0) {
    for (const m of this.model.lamps) {
      if (m.name.startsWith('lampeggiante')) m.emissiveIntensity = this.siren ? (Math.sin(t * 18) > 0 ? 4 : 0.2) : 0.3;
      else m.emissiveIntensity = on ? (m.name === 'fari' ? 3 : 2) : 0.4;
    }
  }
}
