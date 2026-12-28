// The introduction, shot inside the game's own lagoon. Runs in the page; scripts/film.mjs turns it into a video.
// Each frame adds up several slightly displaced exposures: that gives depth of field, motion blur and clean edges.
import * as THREE from '../../vendor/three.js';
import * as W from '../../src/sim/world.js';
import { U } from '../../src/render/shade.js';

const V = THREE.Vector3, smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, soft = (t) => t + (smooth(t) - t) * 0.55, mix = (a, b, t) => a + (b - a) * t;
const SIDE = { portrait: 0, wide: 1 };
/**
 * A shot: len seconds; hour (bell + fraction); sky; water; a from/to camera [eye x,y,z, look x,y,z, fov, focus distance (0 = on the look point)];
 * ap = lens opening; cast places the people; each runs every frame.
 */
export const SHOTS = {
  laguna: { len: 6, hour: [0.02, 0.12], sky: 'sereno', level: 1, mist: 0.42, ap: 0.05, cam: [[-19, 1.3, 21, 2, 4.6, -4, 40], [-13, 2.2, 18.4, 3, 4.6, -5, 40]] },
  ruota: { len: 4.4, hour: [0.6, 0.62], sky: 'velato', level: 1, ap: 0.07, cam: [[-11.2, 2.1, -22.4, -13.4, 3.1, -28.4, 38], [-11.9, 2.3, -23.4, -13.4, 3.2, -28.4, 36]] },
  paese: { len: 5.6, hour: [2.2, 2.26], sky: 'sereno', level: 1, ap: 0.09, cam: [[-6.4, 2.7, 4.6, 0.6, 2.4, -5.4, 40], [-3.6, 2.6, 4.9, 1.6, 2.4, -5.6, 40]],
    cast: { ide: [5.2, 1.6, -0.5, 'mend'], bruna: [0.4, -3.2, 1.3, 'talk'], mirta: [2, -3.6, -1.6, 'react'], olmo: [-2.2, -1.8, 1.9, 'react'], vasco: [4.6, -5.4, -0.8, 'idle'] } },
  bottiglia: { len: 4.2, hour: [2.62, 2.66], sky: 'sereno', level: 1, ap: 0.035, macro: 1, cam: [[-0.1, 0.5, 3.3, -0.12, 0.26, 0, 34], [0.3, 0.42, 2.7, -0.1, 0.24, 0, 34]] },
  arrivo: { len: 6.4, hour: [0.16, 0.24], sky: 'sereno', level: 1, ap: 0.06, cam: [[0, 0, 0, 0, 0, 0, 38], [0, 0, 0, 0, 0, 0, 38]] },
  gira: { me: [-12.5, -26.9, -2.7], len: 2.8, hour: [1.2, 1.22], sky: 'sereno', level: 1, ap: 0.07, cam: [[-15.4, 2.5, -21.6, -12.9, 2.7, -28.2, 42], [-15.1, 2.5, -22.3, -13, 2.75, -28.2, 41]] },
  marea: { len: 6.2, hour: [1.3, 1.5], sky: 'sereno', level: 1, ap: 0.05, cam: [[21, 5.2, 31.5, 10, 0.6, 17, 46], [18.6, 3.4, 29, 9, 0.8, 15, 46]] },
  sera: { len: 7.4, hour: [3.04, 3.3], sky: 'sereno', level: 1, ap: 0.06, cam: [[4.6, 1, 21.6, 3, 1.7, 2, 40], [3, 6.6, 26, 2.4, 9, -4, 44]],
    cast: { ide: [0.6, 1.2, 2.6, 'talk'], bruna: [-1.6, 1.6, 1.6, 'idle'], mirta: [-0.4, 3, 2.8, 'react'], olmo: [2.6, 3, -2.6, 'react'], vasco: [3.4, 1, -1.6, 'talk'], ettore: [-0.4, 5, 2.9, 'look'] } }
};
export const ORDER = ['laguna', 'ruota', 'paese', 'bottiglia', 'arrivo', 'gira', 'marea', 'sera'];

export class Stage {
  constructor(g, w, h) {
    this.g = g; this.w = w; this.h = h; const v = this.v = g.view, sim = g.sim; g.loop = () => {}; sim.tick = () => {}; document.querySelector('#title').hidden = true; document.querySelector('#ui').hidden = true;
    v.o.w = () => w; v.o.h = () => h; v.o.fixedTier = true; v.o.onStep = null; v.setTier(3); v.r.setPixelRatio(1); v.resize(); v.sky.shadows(4096); const c = v.sky.sun.shadow.camera; this.box = (n) => { c.left = c.bottom = -n; c.right = c.top = n; c.updateProjectionMatrix(); };
    if (v.flora) for (const l of Object.values(v.flora)) for (const q of l) { q.density = 1; q.far *= 1.8; q.near = 60; }
    for (const [m] of v.scenery.singles) m.low = false; v.scenery.singles.length = 0; v.me.mesh.low = false;
    this.real = v.r.render.bind(v.r); this.gl = v.r.getContext(); this.px = new Uint8Array(w * h * 4); this.sum = new Uint32Array(w * h * 4); this.out = new OffscreenCanvas(w, h); this.cx = this.out.getContext('2d'); this.img = this.cx.createImageData(w, h);
    v.camera = () => { this.aim(this.k); }; this.bottle = new THREE.Mesh(v.geo.bottiglia, v.bottle.material); this.bottle.castShadow = true; this.bottle.visible = false; v.out.add(this.bottle);
    sim.moveFauna = () => {}; sim.fauna = []; sim.drain();
  }
  key(k) { const [a, b] = this.path, e = soft(k); return a.map((n, i) => mix(n, b[i] ?? n, e)); }
  aim(k, jx = 0, jy = 0) {
    const v = this.v, c = v.cam, q = this.key(k); this.look ||= new V(); this.eye ||= new V(); this.eye.set(q[0], q[1], q[2]); this.look.set(q[3], q[4], q[5]);
    v.at.copy(this.look); v.dist = this.eye.distanceTo(this.look); c.position.copy(this.eye); c.up.set(0, 1, 0); c.fov = q[6] * (this.w > this.h ? 0.74 : 1); c.aspect = this.w / this.h; c.clearViewOffset(); c.updateProjectionMatrix(); c.lookAt(this.look);
    if (jx || jy) { c.updateMatrixWorld(); const X = new V().setFromMatrixColumn(c.matrixWorld, 0), Y = new V().setFromMatrixColumn(c.matrixWorld, 1), F = new V().subVectors(this.look, this.eye).normalize().multiplyScalar(q[7] || v.dist).add(this.eye); c.position.addScaledVector(X, jx).addScaledVector(Y, jy); c.lookAt(F); }
    c.updateMatrixWorld(); U.peek.value.set(0, 0, 0, 0);
  }
  begin(name) {
    const S = this.S = SHOTS[name], sim = this.g.sim, s = sim.s, v = this.v; this.name = name; this.t = 0; s.weather = S.sky; s.season = S.season ?? 0; s.level = S.level; sim.waterY = W.LEVEL_Y[S.level]; s.player.in = false; s.player.speed = 0; s.placed = []; s.flags = {}; s.step = 0; U.wet.value = sim.waterY;
    this.path = S.cam.map((c) => [...c]); if (this.w > this.h && S.wide) this.path = S.wide.map((c) => [...c]);
    for (const f of Object.values(sim.folk)) { f.hidden = true; f.path = null; f.boat = false; } for (const [id, [x, z, dir, act]] of Object.entries(S.cast || {})) Object.assign(sim.folk[id], { hidden: false, x, z, dir, act });
    sim.lead = () => null; s.player.x = S.me?.[0] ?? 0; s.player.z = S.me?.[1] ?? 90; s.player.dir = S.me?.[2] ?? 0; v.me.root.visible = !!S.me; this.bottle.visible = false; v.lum.visible = false; this.box(name === 'laguna' || name === 'marea' || name === 'sera' ? 30 : 17); v.ring.visible = false;
    if (name === 'bottiglia') { const [x, z] = this.spot ||= this.findReeds(); for (const c of this.path) { c[0] += x; c[2] += z; c[3] += x; c[5] += z; c[1] += sim.waterY; c[4] += sim.waterY; } }
    this.pose?.(); this.k = 0; for (let i = 0; i < 60; i++) { this.update(1 / 20, true); }
  }
  /** Shallow water with nothing between lens and bottle and reeds close behind it. */
  findReeds() {
    const P = []; for (const l of [this.v.flora.canne, this.v.flora.pannocchia]) for (const c of l || []) for (let i = 0; i < c.n; i++) P.push([c.mats[i * 16 + 12], c.mats[i * 16 + 14]]); let best = [-1e9];
    for (let x = -34; x < -12; x += 0.4) for (let z = 2; z < 20; z += 0.4) { const g = W.ground(x, z); if (g > -0.15 || g < -1.2 || W.ground(x, z + 3) > -0.1) continue; let front = 0, back = 0; for (const [a, b] of P) { const dx = a - x, dz = b - z; if (dz > -0.5 && dz < 4 && Math.abs(dx) < 1.3) front++; else if (dz <= -0.5 && dz > -5 && Math.abs(dx) < 3) back++; } const q = Math.min(back, 14) - front * 9; if (q > best[0]) best = [q, x, z]; } return best.slice(1);
  }
  /** One step of the world, without drawing. */
  update(dt, warm) {
    const S = this.S, v = this.v, sim = this.g.sim, s = sim.s, k = this.k, h = mix(S.hour[0], S.hour[1], k); s.phase = Math.floor(h); s.t = (h - s.phase) * (this.bell ||= this.g.BELL || 150); v.r.render = () => {};
    if (S.level === 1 && this.name === 'marea') { const e = smooth((k - 0.06) / 0.74); sim.waterY = mix(0, W.LEVEL_Y[0], e); s.level = e > 0 ? 0 : 1; }
    if (this.name === 'arrivo') this.arrive(k);
    v.render(dt); if (this.name === 'sera') { v.lum.visible = true; for (const m of v.lum.children) { const u = m.userData; if (!u.land) { const i = u.p, a = (i * 0.618) % 1; m.position.set(-1.6 + a * 10.4 + Math.sin(v.t * 0.2 + i) * 0.5, 0.02 * Math.sin(v.t * 2 + i), 11.6 + ((i * 0.755) % 1) * 6.4 + Math.cos(v.t * 0.17 + i) * 0.4); } else m.visible = false; } }
    v.wheel.rotation.z = this.name === 'gira' ? -smooth(k * 0.9) * 2.6 : 0.2; v.me.root.visible = this.name === 'arrivo' || !!S.me; v.boat.visible = false; v.bottle.visible = false;
    if (S.mist) { const f = v.scene.fog; f.near = mix(f.near, 14, S.mist); f.far = mix(f.far, 86, S.mist); }
    if (this.name === 'bottiglia') { const b = this.bottle, [x, z] = this.spot; b.visible = true; b.scale.setScalar(1.7); b.position.set(x, sim.waterY - 0.02 + Math.sin(v.t * 1.7) * 0.02, z); b.rotation.set(0.12 + Math.sin(v.t * 1.3) * 0.07, 0.55 + this.k * 0.25, 0.86 + Math.sin(v.t * 1.1) * 0.12); }
    if (this.name === 'arrivo') this.sail();
    v.out.updateMatrixWorld(true); v.me.root.updateMatrixWorld(true); if (!warm) v.r.render = this.real;
  }
  /** Ettore rows, the new keeper sits in front of him; the camera goes along with them. */
  arrive(k) { const x = mix(-13, -4.4, k), z = mix(13.4, 13.2, k); this.b = [x, z, Math.PI / 2 + 0.02]; const q = [[x + 3.2, 0.95, z + 5.4, x + 0.25, 1.25, z, 40], [x + 1.2, 1.6, z + 7.6, x + 0.5, 1.9, z - 1, 42]]; this.path = q; const f = this.g.sim.folk.ettore; Object.assign(f, { hidden: false, x, z, dir: this.b[2], act: 'row', boat: true, speed: 1.4 }); }
  sail() {
    const v = this.v, a = v.actors.ettore, [x, z, r] = this.b, y = Math.sin(v.t * 1.5) * 0.03, fx = Math.sin(r), fz = Math.cos(r); a.boat.visible = true; a.boat.position.set(x, y - 0.06, z); a.boat.rotation.set(Math.sin(v.t * 1.1) * 0.02, r, Math.sin(v.t * 1.4) * 0.03); a.root.position.set(x - fx * 0.75, y + 0.12, z - fz * 0.75); a.root.rotation.y = r; v.mailboat.visible = false;
    const m = v.me; m.play('sit'); m.mixer.update(1 / 30); m.root.visible = true; m.root.position.set(x + fx * 0.95, y - 0.16, z + fz * 0.95); m.root.rotation.y = r; m.hold(v.geo.remo, v.boat.material, 'handR', false);
  }
  /** Draws frame n of N as `exposures` pictures added together; returns a JPEG. */
  async frame(n, N, fps, exposures = 12) {
    this.k = n / N; this.update(1 / fps); const { v, gl, px, sum, w, h, img } = this, S = this.S, time = U.time.value, len = w * h * 4; sum.fill(0); v.r.shadowMap.autoUpdate = false; v.r.shadowMap.needsUpdate = true;
    for (let i = 0; i < exposures; i++) {
      const r = Math.sqrt((i + 0.5) / exposures) * S.ap, a = i * 2.39996 + n * 0.7, sub = (i / exposures) * 0.5; if (this.name !== 'arrivo') this.k = (n + sub) / N; U.time.value = time + sub / fps;
      this.aim(this.k, Math.cos(a) * r, Math.sin(a) * r); const jx = ((i * 0.7548776) % 1) - 0.5, jy = ((i * 0.5698402) % 1) - 0.5; v.cam.setViewOffset(w, h, jx, jy, w, h); v.cam.updateMatrixWorld();
      this.real(v.scene, v.cam); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); for (let q = 0; q < len; q++) sum[q] += px[q];
    }
    U.time.value = time; v.r.shadowMap.autoUpdate = true; const d = img.data, row = w * 4;
    for (let y = 0; y < h; y++) for (let q = 0, o = y * row, f = (h - 1 - y) * row; q < row; q += 4, o += 4, f += 4) { d[o] = sum[f] / exposures; d[o + 1] = sum[f + 1] / exposures; d[o + 2] = sum[f + 2] / exposures; d[o + 3] = 255; }
    this.cx.putImageData(img, 0, 0); const b = new Uint8Array(await (await this.out.convertToBlob({ type: 'image/jpeg', quality: 0.95 })).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s);
  }
}
