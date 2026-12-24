/** Puts the simulation on screen: camera, city, actors, effects, lamps. */
import { CityView, UNDER } from './cityview.js';
import { Actors } from './actors.js';
import { Fx } from './fx.js';
import { aimCamera } from '../sim/player.js';
import { clamp, damp, lerp, angDiff } from '../core/math.js';

export class View {
  constructor(engine, sim, packs, opt) { this.eng = engine; this.sim = sim; this.opt = opt; this.city = new CityView(engine, sim.layout, packs.city, sim.world); this.actors = new Actors(engine, packs); this.fx = new Fx(engine, opt); this.cam = { k: 0, dist: 4.3, ox: 0, oy: 0, oz: 0 }; this.A = {}; this.lampsDirty = true; this.shot = null; }
  /** Builds what is around before the first frame, a slice at a time. Returns the share done. */
  warm(cx, cz) { const left = this.city.update({ x: cx, y: 2, z: cz }, null, this.eng.q, 3); return 1 / (1 + left); }
  event(e) { if (e.t === 'lamp') this.lampsDirty = true; this.actors.event(e, this.sim); this.fx.event(e, this.sim); }

  camera(input, dt) {
    const sim = this.sim, p = sim.player, c = this.cam, E = this.eng, aim = p.aiming ? 1 : 0, tall = innerHeight > innerWidth; c.k = damp(c.k, aim, 13, dt); const k = c.k;
    if (this.shot) return this.staged(this.shot, dt);
    const far = p.state === 'climb' || p.state === 'zip' ? 5.4 : p.state === 'ride' ? 6.2 : 4.4, side = this.opt.left ? -1 : 1; c.far = damp(c.far ?? far, far, 5, dt); c.up = damp(c.up ?? 1.75, p.crouch ? lerp(1.25, 1.15, k) : lerp(1.75, 1.62, k), 12, dt);
    aimCamera(p, input.yaw, input.pitch, Object.assign(this.A, { side: lerp(0.35 * side, 0.62, k), back: lerp(c.far, 2.3, k) * (tall ? 1.12 : 1), up: c.up }));
    const A = this.A; c.py = damp(c.py ?? A.y, A.y, k > 0.5 ? 40 : 14, dt); const o = { x: p.x, y: p.y + (p.crouch ? 1.0 : 1.45), z: p.z }, dx = A.x - o.x, dy = c.py - o.y, dz = A.z - o.z, l = Math.hypot(dx, dy, dz), d = { x: dx / l, y: dy / l, z: dz / l };
    // walls push the camera in at once, and let it go slowly
    let hit = sim.world.ray(o, d, l + 0.3); for (const s of [-0.22, 0.22]) { const o2 = { x: o.x + d.z * s, y: o.y, z: o.z - d.x * s }; hit = Math.min(hit, sim.world.ray(o2, d, l + 0.3)); } const want = clamp(hit - 0.28, 0.45, l); c.dist = want < c.dist ? damp(c.dist, want, 40, dt) : damp(c.dist, want, 4, dt); const u = Math.min(c.dist, l);
    const cam = E.cam, sh = this.fx.shake ** 2 * (this.opt.calmCam ? 0 : 0.16), t = this.fx.t * 31; cam.position.set(o.x + d.x * u + Math.sin(t) * sh, o.y + d.y * u + Math.sin(t * 1.3 + 1) * sh, o.z + d.z * u + Math.cos(t * 0.9) * sh); cam.lookAt(cam.position.x + A.dx, cam.position.y + A.dy, cam.position.z + A.dz); this.hideHero = u < 0.75;
    const run = p.running && !this.opt.calmCam ? 3 : 0; this.fov = damp(this.fov ?? 58, (tall ? 74 : 58) - 9 * k + run, 7, dt); if (Math.abs(this.fov - cam.fov) > 0.03) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }
  /** Cutscene or portrait: {at:[x,y,z], look:[x,y,z], to:[..], fov, dur} */
  staged(s, dt) { s.t = (s.t || 0) + dt; const k = s.to ? clamp(s.t / (s.dur || 6)) : 0, e = k * k * (3 - 2 * k), cam = this.eng.cam, P = s.at.map((v, i) => lerp(v, (s.to || s.at)[i], e)), L = s.look.map((v, i) => lerp(v, (s.look2 || s.look)[i], e)); cam.position.set(...P); cam.lookAt(...L); const f = s.fov || 42, tall = innerHeight > innerWidth ? 1.35 : 1; if (cam.fov !== f * tall) { cam.fov = f * tall; this.fov = cam.fov; cam.updateProjectionMatrix(); } this.hideHero = false; }

  frame(input, dt) {
    const sim = this.sim, E = this.eng; this.camera(input, dt); sim.calm = !!this.opt.calmCam; this.fx.heroTip = this.actors.hero.tip;
    E.setHour(sim.hour, { fog: sim.fog, rain: sim.rain, night: sim.night, wet: sim.wet ?? 0.55, under: sim.player.z > UNDER }); if (this.lampsDirty || Math.abs(sim.night - (this.ln ?? 9)) > 0.05) { if (this.lampsDirty) E.paintLamps(sim.lamps, sim.layout.bounds); this.city.sync(sim); this.lampsDirty = false; this.ln = sim.night; }
    E.cam.updateMatrixWorld(); this.missing = this.city.update(E.cam.position, E.frustum, E.q, 1); this.actors.update(sim, dt, E.cam.position, { hide: this.hideHero, still: false }); this.fx.update(sim, dt, E.cam.position, this.actors); E.render(sim.player, dt);
  }
}
void angDiff;
