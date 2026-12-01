/**
 * Nico on foot, the vehicle he is riding, and the third-person camera.
 */
import { Vector3, MathUtils } from '../vendor/three.js';
import { GAIT } from './assets.js';

export class Player {
  constructor(game) {
    this.game = game;
    this.person = game.assets.person('nico');
    this.root = this.person.root;
    this.pos = this.root.position;
    this.yaw = 0;
    this.vehicle = null;
    this.speedNow = 0;
    this.colliders = null;   // interior boxes, when inside
    game.engine.scene.add(this.root);
  }
  get flying() { return !!this.vehicle?.airborne; }
  get focus() { return this.vehicle ? this.vehicle.pos : this.pos; }

  place(x, z, yaw = 0) {
    this.pos.set(x, this.colliders ? 0 : this.game.world.groundAt(x, z), z);
    this.yaw = yaw;
    this.root.rotation.y = yaw;
  }

  enter(v) {
    if (v.ai) {
      // a car of the traffic: the driver gets out, not happy about it
      const g = this.game;
      g.traffic.cars.splice(g.traffic.cars.indexOf(v.ai), 1);
      const d = v.unseat();
      if (d) {
        d.root.position.copy(v.exitPoint(g.world));
        g.engine.scene.add(d.root);
        d.play('talk');
        g.hud.bubble(d.root.position, 'Ma cosa fai?! La mia macchina!');
        setTimeout(() => g.engine.scene.remove(d.root), 6000);
        g.offence('furto', v.pos);
      }
      v.ai = null;
      g.parked.adopt(v);
    }
    this.game.engine.scene.remove(this.root);
    v.seat(this.person);
    this.vehicle = v;
    v.boost = 1 + 0.12 * (this.game.save.upgrades.motore || 0);
    this.game.parked.used = v;
    this.game.audio?.engine(v.kind === 'bike' || v.kind === 'balloon' ? null : v.id);
  }

  leave() {
    const v = this.vehicle;
    if (!v) return;
    if (v.airborne && v.kind === 'plane') { this.game.hud.toast('Prima devi atterrare!'); return; }
    if (v.kind === 'balloon' && v.pos.y > 1) { this.game.hud.toast('Scendi a terra prima di uscire dal cesto.'); return; }
    if (Math.abs(v.speed) > 4) { this.game.hud.toast('Rallenta prima di scendere.'); return; }
    const p = v.exitPoint(this.game.world);
    v.unseat();
    v.speed = 0;
    v.vel.set(0, 0, 0);
    this.vehicle = null;
    this.place(p.x, p.z, v.yaw);
    this.game.engine.scene.add(this.root);
    this.person.play('idle', 0.1);
    this.game.audio?.engine(null);
  }

  update(dt, input, camYaw) {
    const g = this.game, s = g.save;
    if (this.vehicle) {
      const v = this.vehicle;
      const ctrl = { x: input.move.x, y: input.move.y, run: input.is('run'), brake: input.is('brake'), up: input.is('brake') || input.is('up'), down: input.is('down') };
      const crash = v.update(dt, ctrl, g.world);
      if (crash > 6) g.audio?.crash(crash);
      if (v.crashed) g.planeCrash(v);
      if (v.landed) { v.landed = false; g.onLanded?.(v); }
      this.speedNow = Math.abs(v.speed);
      s.stats.km += Math.abs(v.speed) * dt / 1000;
      g.audio?.engineLevel(Math.abs(v.speed) / (v.top || 30), ctrl.y);
      return;
    }
    // walking relative to the camera
    const mx = input.move.x, my = input.move.y;
    const m = Math.min(1, Math.hypot(mx, my));
    const tired = s.energy <= 0;
    const run = input.is('run') && m > 0.3;
    const speed = m * (run ? (tired ? 3.6 : 5.6) : 2.1) * (g.slowmo ? 1.4 : 1);
    if (m > 0.05) {
      const ang = camYaw + Math.atan2(-mx, my);
      let dy = ang - this.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      this.yaw += dy * Math.min(1, dt * 12);
      this.pos.x += Math.sin(ang) * speed * dt;
      this.pos.z += Math.cos(ang) * speed * dt;
      this.person.play(run ? 'run' : 'walk', 0.15, Math.max(0.6, speed / (run ? GAIT.run : GAIT.walk)));
      if (run && !tired) s.energy = Math.max(0, s.energy - dt * 1.6);
    } else this.person.play(this.idleAnim || 'idle', 0.25);
    this.speedNow = speed;
    if (this.colliders) { pushBoxes(this.pos, 0.32, this.colliders); this.pos.y = 0; }
    else {
      g.world.push(this.pos, 0.33);
      // feet on the asphalt: kerbs and steps are climbed in a few frames
      this.pos.y = MathUtils.damp(this.pos.y, g.world.groundAt(this.pos.x, this.pos.z), 18, dt);
    }
    this.root.rotation.y = this.yaw;
    this.person.update(dt);
  }
}

/** Axis-aligned boxes of an interior: push a circle out of them. */
export function pushBoxes(p, r, boxes) {
  for (const b of boxes) {
    const dx = p.x - b.x, dz = p.z - b.z;
    const ox = b.hx + r - Math.abs(dx), oz = b.hz + r - Math.abs(dz);
    if (ox > 0 && oz > 0) {
      if (ox < oz) p.x += Math.sign(dx || 1) * ox;
      else p.z += Math.sign(dz || 1) * oz;
    }
  }
}

/** Third-person camera: follows, turns behind a moving vehicle, never inside walls. */
export class CameraRig {
  constructor(game) {
    this.game = game;
    this.yaw = Math.PI;
    this.pitch = 0.32;
    this.dist = 6;
    this.zoom = 1;
    this.idle = 0;
    this.pos = new Vector3();
    this.look = new Vector3();
    this.mode = 0;   // C switches between near and far
  }
  update(dt, input) {
    const g = this.game, pl = g.player, v = pl.vehicle, cam = g.engine.camera;
    const touched = input.look.dx || input.look.dy;
    this.yaw -= input.look.dx * 0.005;
    this.pitch = MathUtils.clamp(this.pitch + input.look.dy * 0.004, -0.15, 1.25);
    if (input.zoom) this.zoom = MathUtils.clamp(this.zoom + input.zoom * 0.1, 0.6, 2.2);
    if (input.pressed('camera')) this.mode = (this.mode + 1) % 2;
    this.idle = touched ? 0 : this.idle + dt;
    let dist = 5.2, height = 1.6, follow = 0;
    if (v) {
      const big = v.kind === 'plane' ? 3 : v.kind === 'balloon' ? 4.5 : v.kind === 'bike' || v.two ? 0.9 : 1.5;
      dist = 4.5 * big + 1.5; height = 1.2 + big * 0.5;
      follow = this.idle > 1.2 ? (Math.abs(v.speed) > 2 || v.airborne ? 3 : 0) : 0;
      if (follow) {
        let dy = (v.speed < -1 ? v.yaw : v.yaw + Math.PI) - this.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        this.yaw += dy * Math.min(1, dt * follow);
        this.pitch = MathUtils.damp(this.pitch, v.airborne ? 0.22 : 0.28, 2, dt);
      }
    } else if (g.interior) {
      // indoors: below the hanging lamps, a little above the shoulder
      dist = 3.2; height = 1.45;
      this.pitch = MathUtils.clamp(this.pitch, 0.12, 0.45);
    }
    dist *= this.zoom * (this.mode ? 1.8 : 1);
    const target = (v ? v.pos : pl.pos).clone();
    target.y += height;
    this.look.lerp(target, 1 - Math.exp(-dt * 14));
    if (this.look.distanceTo(target) > 30) this.look.copy(target);
    const dir = new Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    // pull in when a wall is between the camera and the player
    let d = dist;
    if (g.interior) {
      const room = g.interior.room;
      for (let k = d; k > 1.2; k -= 0.3) {
        const p = this.look.clone().addScaledVector(dir, k);
        if (Math.abs(p.x) < room.W / 2 - 0.3 && Math.abs(p.z) < room.D / 2 - 0.3 && p.y < room.H - 0.2) { d = k; break; }
        d = k;
      }
    } else if (!v?.airborne) {
      for (let k = 1.5; k <= dist; k += 0.75) {
        const p = this.look.clone().addScaledVector(dir, k);
        if (g.world.blocked(p.x, p.z, p.y)) { d = Math.max(1.2, k - 0.8); break; }
      }
    }
    cam.position.copy(this.look).addScaledVector(dir, d);
    if (cam.position.y < 0.4) cam.position.y = 0.4;
    cam.lookAt(this.look);
  }
}
