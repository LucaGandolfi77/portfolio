// Puts the simulation on screen. Reads the sim, never changes it.
import * as THREE from '../../vendor/three.js';
import { HOME } from '../sim/world.js';
import { angDiff, clamp, lerp, smoothstep } from '../sim/rng.js';
import { REGIONS, LUMI, PLACES } from '../data/regions.js';
import { SP, ELEMENTS } from '../data/species.js';
import { BUILDINGS, CROPS, ITEMS } from '../data/items.js';
import { paint, U, grainTexture, ColourMap } from './paint.js';
import { Actor, Library } from './assets.js';
import { Land } from './land.js';
import { Fx, elColor } from './fx.js';

export const QUALITY = {
  low: { px: 1, shadow: 0, grass: 0, grassStep: 1.4, trees: 85, near: 22, chunks: 2, fog: 0.8, actors: 60 },
  medium: { px: 1.5, shadow: 1024, grass: 36, grassStep: 1.15, trees: 115, near: 34, chunks: 3, fog: 1, actors: 85 },
  high: { px: 2, shadow: 1536, grass: 56, grassStep: 0.95, trees: 150, near: 48, chunks: 3, fog: 1.25, actors: 105 }
};
const STATIC = ['mondo', 'base', 'cose'];
const ONCE = new Set(['attack', 'hit', 'swing1', 'swing2', 'swing3', 'chop!', 'mine!', 'throw', 'dodge', 'faint']);
const RUNREF = { walk: 1.6, run: 5.4, carry: 1.6 };

export class View {
  constructor(canvas, world, q = 'medium') {
    this.canvas = canvas; this.world = world; this.qn = q; this.q = QUALITY[q];
    this.r = new THREE.WebGLRenderer({ canvas, antialias: q !== 'low', powerPreference: 'high-performance' });
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.toneMapping = THREE.NoToneMapping;
    this.r.shadowMap.enabled = this.q.shadow > 0;
    this.r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(52, 1, 0.15, 900);
    this.scene.fog = new THREE.Fog('#dff0f2', 60, 230);
    this.lib = new Library();
    this.scale = 1;
    this.camYaw = Math.PI; this.camPitch = 0.28; this.camDist = 6.2; this.camPos = new THREE.Vector3(); this.look = new THREE.Vector3();
    this.actors = new Map();
    this.lights();
    this.sky();
    U.uGrain.value = grainTexture();
    this.colour = new ColourMap(world);
    this.v = new THREE.Vector3();
    this.t = 0;
    this.items = new Map();
    this.idleSpin = 0;
  }

  async load(onStep) {
    await this.lib.statics(STATIC, onStep);
    await this.lib.rig('eroe'); onStep?.();
    this.lib.outlineBoxes = {};
    this.land = new Land(this.scene, this.world, this.lib, this.q);
    this.fx = new Fx(this.scene, this.world);
    this.makePlayer();
    this.makeBase();
    onStep?.();
  }

  lights() {
    this.hemi = new THREE.HemisphereLight('#dfefff', '#c9b68f', 1.5);
    this.sun = new THREE.DirectionalLight('#fff2d8', 2.6);
    this.scene.add(this.hemi, this.sun, this.sun.target);
    if (this.q.shadow) {
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(this.q.shadow, this.q.shadow);
      const c = this.sun.shadow.camera;
      c.left = c.bottom = -26; c.right = c.top = 26; c.near = 1; c.far = 120;
      this.sun.shadow.bias = -0.0009; this.sun.shadow.normalBias = 0.05;
      this.sun.shadow.intensity = 0.75;
    }
  }

  sky() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { a: { value: new THREE.Color('#8fcdf0') }, b: { value: new THREE.Color('#fdf1d8') }, uT: U.uTime, uN: U.uNight, uG: { value: null }, uSun: { value: new THREE.Vector3(0, 1, 0) } },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 a, b, uSun; uniform float uT, uN; uniform sampler2D uG;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
void main(){ vec3 n = normalize(d); float y = n.y;
  vec3 c = mix(b, a, smoothstep(0.0, 0.45, y));
  vec2 uv = n.xz / (0.25 + max(y, 0.0));
  float g = texture2D(uG, uv * 0.05 + uT * 0.0012).r * 0.6 + texture2D(uG, uv * 0.13 - uT * 0.0008).r * 0.4;
  float cl = smoothstep(0.52, 0.6, g + 0.05 * y) * smoothstep(0.02, 0.2, y);
  c = mix(c, mix(vec3(1.0), b, 0.25) * mix(1.0, 0.32, uN), cl * 0.75);
  float s = dot(n, normalize(uSun));
  c = mix(c, mix(vec3(1.0, 0.93, 0.68), vec3(0.96, 0.97, 1.0), uN), smoothstep(0.9975, 0.9982, s)); c += vec3(0.25, 0.2, 0.1) * pow(max(s, 0.0), 40.0) * (1.0 - uN * 0.7);
  vec2 q = floor(n.xz / (0.4 + y) * 60.0); float st = step(0.985, h(q)) * uN * smoothstep(0.1, 0.4, y); vec2 f = fract(n.xz / (0.4 + y) * 60.0) - 0.5;
  c += st * smoothstep(0.3, 0.0, length(f)) * (0.6 + 0.4 * sin(uT * 2.0 + h(q.yx) * 30.0));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 14), this.skyMat);
    this.dome.frustumCulled = false; this.dome.renderOrder = -10;
    this.scene.add(this.dome);
    this.fogC = new THREE.Color(); this.sa = new THREE.Color(); this.sb = new THREE.Color();
  }

  mesh(name, own = 1, mat) {
    const m = new THREE.Mesh(this.lib.geo[name], mat || (this.ownMat ||= paint('static', { own: 1 })));
    m.castShadow = true;
    void own;
    return m;
  }

  makePlayer() {
    const a = (this.hero = new Actor(this.lib.rigs.eroe, { own: 1 }));
    this.scene.add(a.root);
    this.tools = {};
    for (const [k, bone, p, r] of [['pennello', 'handR', [0, 0, 0.02], [1.35, 0, -0.2]], ['ascia', 'handR', [0, 0, 0.02], [1.45, 0, 0]], ['piccone', 'handR', [0, 0, 0.02], [1.45, 0, 0]], ['ombrello', 'handL', [-0.24, 0, 0], [0, 0, 0]], ['quaderno', 'handL', [-0.14, 0.05, 0.1], [0.5, 0.2, 0]]]) {
      const m = this.mesh(k);
      m.position.set(...p); m.rotation.set(...r); m.visible = false;
      a.bones[bone]?.add(m);
      this.tools[k] = m;
    }
    // the brush rests on the back when the hands are busy elsewhere
    this.back = this.mesh('pennello');
    this.back.position.set(-0.02, 0.0, -0.17); this.back.rotation.set(0.12, 0, 0.62);
    a.bones.chest.add(this.back);
  }

  // ------------------------------------------------------------ base
  makeBase() {
    this.baseG = new THREE.Group();
    this.scene.add(this.baseG);
    this.lamp = this.mesh('lampada'); this.lamp.receiveShadow = true;
    this.lampMat = paint('static', { own: 0 });
    this.lamp.material = this.lampMat;
    this.lamp.position.set(HOME.x, this.world.sample(HOME.x, HOME.z), HOME.z);
    this.scene.add(this.lamp);
    this.bim = {};
    this.flames = LUMI.map((l) => { const f = this.mesh('fiamma'); f.position.set(l.x + 0.75, this.world.sample(l.x, l.z) + 2.1, l.z); f.scale.setScalar(1.15); f.visible = false; f.castShadow = false; this.scene.add(f); return f; });
    this.sails = this.mesh('pale'); this.sails.visible = false; this.scene.add(this.sails);
    this.findG = {};
    for (const f of this.world.finds) { const m = this.mesh(f.kind === 'pagina' ? 'pagina' : 'forziere'); m.position.set(f.x, f.y + (f.kind === 'pagina' ? 1 : 0), f.z); m.rotation.y = f.x; m.visible = false; this.scene.add(m); this.findG[f.id] = m; }
    this.ghost = null;
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 4, 80).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.6 }));
    this.ring.visible = false; this.scene.add(this.ring);
  }

  syncBase(sim) {
    const by = {}, O = new THREE.Object3D(), put = (k, x, y, z, ry, s = 1) => (by[k] ||= []).push([x, y, z, ry, s]);
    this.sails.visible = false;
    for (const b of sim.base.blds) {
      const x = HOME.x + b.u, z = HOME.z + b.v, d = BUILDINGS[b.type], y = this.world.sample(x, z) + (d.floor ? 0 : sim.base.floorAt(x, z));
      if (b.id === this.moving) continue;
      put(b.type, x, y, z, b.rot * Math.PI / 2, b.hp <= 0 ? 0.55 : 1);
      if (b.type === 'mulino') { this.sails.visible = true; const a = b.rot * Math.PI / 2; this.sails.position.set(x + Math.sin(a) * 1.15, y + 2.5, z + Math.cos(a) * 1.15); this.sails.rotation.set(0, a, 0, 'YXZ'); }
      if (b.type === 'orto' && b.s.st !== 'empty') {
        const g = b.s.st === 'ripe' ? 1 : b.s.st === 'grow' ? b.s.g / CROPS[b.s.crop].grow : 0, k = g > 0.35 ? CROPS[b.s.crop].model : 'germoglio', s = g > 0.35 ? 0.45 + 0.65 * g : 0.8 + g;
        for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const lu = -1.4 + i * 0.7, lv = -0.72 + j * 0.72, r = b.rot * Math.PI / 2; put(k, x + lu * Math.cos(r) + lv * Math.sin(r), y + 0.16, z - lu * Math.sin(r) + lv * Math.cos(r), i * 2 + j, s); }
      }
      const out = Object.entries(b.s.out || {}).filter(([, n]) => n > 0);
      let q = 0;
      for (const [id, n] of out) for (let i = 0; i < Math.min(3, Math.ceil(n / 4)); i++, q++) { const a = b.rot * Math.PI / 2 + 0.9 + q * 0.42; put(ITEMS[id].model, x + Math.sin(a) * 1.35, y, z + Math.cos(a) * 1.35, q, 0.9); }
    }
    for (const im of Object.values(this.bim)) im.count = 0;
    for (const [k, l] of Object.entries(by)) {
      let im = this.bim[k];
      if (!im || im.instanceMatrix.count < l.length) {
        if (im) { this.baseG.remove(im); im.dispose(); }
        im = this.bim[k] = new THREE.InstancedMesh(this.lib.geo[k], ['colmo'].includes(k) ? (this.roofMat ||= paint('tree', { own: 1 })) : this.ownMat, l.length + 8);
        im.castShadow = im.receiveShadow = true; im.frustumCulled = false;
        this.baseG.add(im);
      }
      l.forEach(([x, y, z, r, s], i) => { O.position.set(x, y, z); O.rotation.y = r; O.scale.set(1, s < 0.6 ? s : 1, 1).multiplyScalar(s < 0.6 ? 1 : s); O.updateMatrix(); im.setMatrixAt(i, O.matrix); });
      im.count = l.length; im.instanceMatrix.needsUpdate = true;
    }
    this.land.block = (x, z) => { const u = x - HOME.x, v = z - HOME.z; if (Math.abs(u) > 29 || Math.abs(v) > 29) return false; if (Math.hypot(u, v) < 2.1) return true; return sim.base.blds.some((b) => { const d = BUILDINGS[b.type]; if (d.edge || d.roof) return false; const [w, h] = b.rot % 2 ? [d.d, d.w] : [d.w, d.d]; return Math.abs(u - b.u) < w / 2 + 0.1 && Math.abs(v - b.v) < h / 2 + 0.1; }); };
    this.land.gc?.fill(1e8);
    // lamps for the shader
    const L = [[HOME.x, this.lamp.position.y + 2.2, HOME.z, sim.S.base.lamp ? 15 + sim.S.base.lamp * 2 : 0], ...sim.base.blds.filter((b) => b.type === 'lanterna' || b.type === 'fornace').map((b) => [HOME.x + b.u, this.world.sample(HOME.x + b.u, HOME.z + b.v) + 1.5, HOME.z + b.v, b.type === 'lanterna' ? 8 : 6])];
    this.lampList = L;
  }

  // ------------------------------------------------------------ creatures
  actorFor(m) {
    let a = this.actors.get(m.id);
    if (a) return a;
    const rig = this.lib.peek(m.model || m.sp);
    if (!rig) return null;
    a = new Actor(rig, { own: 0 });
    a.born = this.t; a.px = m.x; a.py = m.y; a.pz = m.z; a.yaw = m.yaw;
    this.scene.add(a.root);
    this.actors.set(m.id, a);
    return a;
  }

  syncActors(sim, dt, alpha) {
    const seen = new Set(), P = sim.P, R = this.q.actors;
    let k = 0;
    for (const m of sim.mobs) {
      const d = Math.hypot(m.x - P.x, m.z - P.z);
      if (d > R && !m.boss) continue;
      const a = this.actorFor(m);
      if (!a) continue;
      seen.add(m.id); k++;
      // interpolate towards the latest fixed step
      const f = m.ridden ? 1 : 1 - Math.exp(-dt * 16);
      if (Math.hypot(m.x - a.px, m.z - a.pz) > 6) { a.px = m.x; a.pz = m.z; a.py = m.y; }
      if (m.ridden) { a.px = this.hx; a.py = this.hy; a.pz = this.hz; a.yaw = this.hyaw; } else { a.px += (m.x - a.px) * f; a.py += (m.y - a.py) * f; a.pz += (m.z - a.pz) * f; a.yaw += angDiff(a.yaw, m.yaw) * f; }
      const hov = m.hover ? m.hover * (1 + 0.08 * Math.sin(this.t * 2 + m.id)) * (m.anim === 'sleep' ? 0.2 : 1) : 0;
      a.root.position.set(a.px, a.py + hov, a.pz);
      a.root.rotation.y = a.yaw;
      if (m.ridden && m.hover) a.root.rotation.z = lerp(a.root.rotation.z, clamp(-angDiff(this.lastYaw || a.yaw, a.yaw) / Math.max(dt, 0.001) * 0.18, -0.5, 0.5), dt * 4);
      const grow = Math.min(1, (this.t - a.born) * 3.5), pop = grow < 1 ? 1 + 0.25 * Math.sin(grow * 3.14) : 1;
      a.root.scale.setScalar(m.scale * grow * pop);
      const u = a.mat.userData.u, cd = this.cam.position.distanceTo(a.root.position) - m.r;
      a.root.visible = (!sim.draw || sim.draw.m === m) && !(this.talk && m.side === 'ally' && cd < 6.5 && m.d.r > 0.5);
      u.uFade.value = sim.draw || m.ridden ? 1 : smoothstep(1.4, 3.4, cd);
      const own = m.side === 'ally' || m.side === 'crew' || m.side === 'npc' ? 1 : m.boss ? 1 : m.stained ? 0.6 : 0.95;
      u.uOwn.value += (own - u.uOwn.value) * Math.min(1, dt * 5);
      const st = m.stained && !m.blot ? (m.sp === 'silenzio' ? 0.3 : m.boss ? 0.62 : 0.72) * (0.55 + 0.45 * clamp(m.hp / m.max, 0, 1)) : 0;
      u.uStain.value += (st - u.uStain.value) * Math.min(1, dt * 7);
      u.uFlash.value = m.flash > 0 ? (m.boss ? 0.32 : 0.6) : 0;
      // animation
      const once = ONCE.has(m.anim), sp = RUNREF[m.anim], drawn = sim.draw?.m === m;
      if (once) { if (a.once !== m.anim || (m.anim === 'attack' && m.animT !== undefined && m.animT <= 0 && !m.animSeen)) { a.play(m.anim, { once: true, restart: true, fade: 0.08, speed: m.boss ? 0.72 : 1 }); a.once = m.anim; } if (m.animT !== undefined) { m.animSeen = true; } } else { a.once = null; m.animSeen = false; a.play(drawn ? 'idle' : m.anim, { speed: drawn ? 0.25 : sp ? clamp((m.speed || sp) / (sp * Math.pow(m.scale, 0.6)), 0.55, 1.9) : 1 }); }
      if (once && a.now && !a.now.isRunning()) a.once = null;
      const far = d > 26, every = d > 55 ? 4 : far ? 2 : 1;
      a.acc += dt;
      if (every === 1 || (this.frame + m.id) % every === 0) { a.mixer.update(a.acc); a.acc = 0; }
      a.detail(d < (this.qn === 'low' ? 16 : 40) || m.boss);
      a.mesh.castShadow = d < 26;
      // what it is carrying
      const cid = m.carry ? ITEMS[m.carry.id].model : null;
      if (a.cid !== cid) { if (a.cm) a.root.remove(a.cm); a.cm = null; a.cid = cid; if (cid) { a.cm = this.mesh(cid); const s = 1 / m.scale; a.cm.scale.setScalar(s * 1.15); a.cm.position.set(0, m.d.h * 0.52, m.d.r * 1.05 + 0.28); a.root.add(a.cm); } }
      if (a.cm) a.cm.position.y = m.d.h * 0.52 + 0.03 * Math.sin(this.t * 9);
    }
    for (const [id, a] of this.actors) if (!seen.has(id)) { this.scene.remove(a.root); a.dispose(); this.actors.delete(id); }
  }

  syncPlayer(sim, dt) {
    const P = sim.P, a = this.hero, f = 1 - Math.exp(-dt * 20);
    if (this.hx === undefined || Math.hypot(P.x - this.hx, P.z - this.hz) > 6) { this.hx = P.x; this.hy = P.y; this.hz = P.z; this.hyaw = P.yaw; }
    this.lastYaw = this.hyaw;
    this.hx += (P.x - this.hx) * f; this.hy += (P.y - this.hy) * (P.ground ? f * 0.8 : f); this.hz += (P.z - this.hz) * f; this.hyaw += angDiff(this.hyaw, P.yaw) * f;
    let y = this.hy;
    a.root.position.set(this.hx, y, this.hz);
    a.root.rotation.set(0, this.hyaw, 0);
    if (P.mount) {
      const st = P.mount.d.ride.seat, hov = P.mount.hover ? P.mount.hover : 0, s = P.mount.scale;
      const bob = Math.sin(this.t * 12) * 0.03 * Math.min(1, P.rs / 5);
      a.root.position.set(this.hx + Math.sin(this.hyaw) * st[1] * s, y + (st[0] * s + hov) - 0.44 + bob, this.hz + Math.cos(this.hyaw) * st[1] * s);
    }
    const once = ONCE.has(P.anim) || ((P.anim === 'chop' || P.anim === 'mine') && P.st === 'swing');
    if (once) { if (this.pOnce !== P.anim || P.t > (this.pT || 0) + 0.05) a.play(P.anim, { once: true, restart: true, fade: 0.06, speed: P.st === 'swing' && P.dur ? (this.lib.rigs.eroe.clips[P.anim].duration / P.dur) : 1 }); this.pOnce = P.anim; this.pT = P.t; } else { this.pOnce = null; const sp = P.anim === 'run' ? clamp((P.sp || 5.8) / 5.4, 0.8, 1.45) : P.anim === 'walk' ? clamp((P.sp || 2) / 1.9, 0.7, 1.7) : 1; a.play(P.anim, { speed: sp, fade: P.anim === 'idle' ? 0.2 : 0.12 }); this.pT = 0; }
    this.pT = P.t;
    a.mixer.update(dt);
    const sw = P.st === 'swing', tool = sw ? P.tool : null;
    for (const [k, m] of Object.entries(this.tools)) m.visible = k === tool || (k === 'ombrello' && P.glide) || (k === 'quaderno' && P.anim === 'draw');
    this.back.visible = !this.tools.pennello.visible;
    const u = a.mat.userData.u;
    u.uFlash.value = P.inv > 0.35 && P.sinceHit < 0.5 ? 0.6 : 0;
    a.root.visible = !sim.draw && !(P.inv > 0.6 && P.st !== 'faint' && P.sinceHit > 1 && Math.floor(this.t * 12) % 2);
  }

  syncThings(sim, dt) {
    const S = sim.S, P = sim.P, seen = new Set();
    const put = (key, model, x, y, z, ry = 0, s = 1) => {
      let m = this.items.get(key);
      if (!m) { m = this.mesh(model); this.items.set(key, m); this.scene.add(m); m.castShadow = false; }
      m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(s); seen.add(key);
      return m;
    };
    for (const l of sim.loot) put('l' + l.key, ITEMS[l.id].model, l.x, this.world.sample(l.x, l.z) + 0.25 + 0.12 * Math.sin(this.t * 3 + l.key), l.z, this.t * 1.5, 1.2);
    for (const s of sim.shots) if (s.t >= 0) {
      if (s.k === 'jar') { const m = put('s' + s.key, 'barattolo', s.x, s.y, s.z, this.t * 9, 1.3); m.rotation.x = this.t * 11; } else if (Math.random() < dt * 90) this.fx.add({ x: s.x, y: s.y, z: s.z, s0: 0.42, s1: 0.05, life: 0.28, col: s.side === 'wild' ? '#6b3fb0' : elColor(s.el), sh: 'splat' });
      if (s.k !== 'jar') this.fx.add({ x: s.x, y: s.y, z: s.z, s0: 0.5, s1: 0.42, life: 0.05, col: s.side === 'wild' ? '#e0304e' : elColor(s.el), sh: 'dot' });
    }
    if (S.bag) put('bag', 'sacco', S.bag.x, this.world.sample(S.bag.x, S.bag.z), S.bag.z, 0, 1.8);
    for (const [k, m] of this.items) if (!seen.has(k)) { this.scene.remove(m); this.items.delete(k); }
    for (const f of this.world.finds) {
      const m = this.findG[f.id], d = Math.hypot(f.x - P.x, f.z - P.z);
      m.visible = !S.finds[f.id] && d < 90 && (!f.buried || sim.sees('dig'));
      if (m.visible && f.kind === 'pagina') { m.rotation.y = this.t * 1.1; m.position.y = f.y + 1 + 0.12 * Math.sin(this.t * 2 + f.x); if (Math.random() < dt * 3) this.fx.add({ x: f.x + (Math.random() - 0.5), y: f.y + 0.6 + Math.random(), z: f.z + (Math.random() - 0.5), vy: 0.5, s0: 0.16, s1: 0, life: 1, sh: 'star', col: '#ffe9a0' }); }
    }
    LUMI.forEach((l, i) => { const f = this.flames[i], on = !!S.lumi[l.id]; f.visible = on; if (on) f.scale.set(1.15, 1.15 + 0.12 * Math.sin(this.t * 9 + i), 1.15); });
    this.lampMat.userData.u.uOwn.value += ((S.base.lamp ? 1 : 0.15) - this.lampMat.userData.u.uOwn.value) * dt * 2;
    if (this.sails.visible) this.sails.rotation.z += dt * 0.8;
    // work effects, timed on the clip so tool, sound and dust agree
    for (const m of sim.mobs) if (m.side === 'crew' && m.job && m.arrived && m.workT !== undefined) {
      const a = this.actors.get(m.id);
      if (!a || !a.now) continue;
      const ph = a.now.time / a.now.getClip().duration, last = a.ph || 0, hit = { chop: 0.47, mine: 0.5, craft: 0.45, kindle: 0.55, sow: 0.5, water: 0.2, sing: 0.3 }[m.anim];
      a.ph = ph;
      if (hit === undefined || !(last < hit && ph >= hit)) continue;
      const b = m.job.b, x = lerp(m.x, HOME.x + b.u, 0.55), z = lerp(m.z, HOME.z + b.v, 0.55), y = m.y;
      this.onWork?.(m.anim, x, y, z);
      if (m.anim === 'chop') this.fx.burst(x, y + 0.7, z, 5, { cols: ['#f0cf9c', '#c68b59'], sp: 2, up: 3, g: 9, sh: 'leaf', s0: 0.16 });
      if (m.anim === 'mine') this.fx.burst(x, y + 0.5, z, 5, { cols: ['#b9b2c4', '#837b98', '#f08a4b'], sp: 2, up: 3, g: 10, sh: 'shard', s0: 0.17 });
      if (m.anim === 'craft') this.fx.burst(x, y + 0.9, z, 4, { cols: ['#ffd95a', '#fff'], sp: 1.6, up: 2, sh: 'star', s0: 0.2, life: 0.4 });
      if (m.anim === 'kindle') this.fx.burst(x, y + 0.6, z, 7, { cols: ['#ffb347', '#f2541b', '#ffe27a'], sp: 0.7, up: 2.2, sh: 'dot', s0: 0.3, life: 0.6 });
      if (m.anim === 'sow') this.fx.burst(x, y + 0.6, z, 6, { cols: ['#f3cc5a', '#8fcf74'], sp: 1.6, up: 2, g: 8, s0: 0.09 });
      if (m.anim === 'water') for (let i = 0; i < 9; i++) this.fx.add({ x: lerp(m.x, x, 0.6), y: y + m.d.h * 0.75, z: lerp(m.z, z, 0.6), vx: (x - m.x) * (0.9 + Math.random()) + (Math.random() - 0.5), vz: (z - m.z) * (0.9 + Math.random()) + (Math.random() - 0.5), vy: 1.2 + Math.random(), g: 8, s0: 0.13, s1: 0.06, life: 0.7, col: i % 2 ? '#7fc9ea' : '#d6f0ff', t: -i * 0.05 });
      if (m.anim === 'sing') this.fx.burst(m.x, y + m.d.h, m.z, 3, { cols: ['#a983dc', '#ffc4d6', '#7fd8cf'], sp: 0.7, up: 1.1, sh: 'note', s0: 0.4, life: 1.6 });
    }
  }

  // ------------------------------------------------------------ light and air
  atmosphere(sim, dt) {
    if (sim.S.flags.fine && U.uSpring.value < 1) U.uSpring.value = this.wave || this.t > 3 ? Math.min(1, U.uSpring.value + dt * 0.4) : 1; else if (!sim.S.flags.fine) U.uSpring.value = 0;
    const base = REGIONS[Math.max(0, this.cine ? this.world.regionAt(this.cine.p.x, this.cine.p.z) : sim.region)], r = sim.S.flags.fine && base.id === 'bianco' ? SPRING : base, t = sim.dayT, k = 1 - Math.exp(-dt * 0.9);
    const day = smoothstep(0.0, 0.08, t) * (1 - smoothstep(0.68, 0.8, t)), dusk = Math.max(0, 1 - Math.abs(t - 0.71) / 0.09) + Math.max(0, 1 - Math.abs(t - 0.04) / 0.05);
    const night = 1 - day;
    U.uNight.value = night;
    const lit = r.id === 'pastello' ? Math.max(sim.S.lumi.pastello ? 1 : 0.5, 0) : sim.S.lumi[r.id] ? 1 : 0.25;
    const set = (c, hex, nightHex, duskHex) => { this.tc ||= new THREE.Color(); this.tg ||= new THREE.Color(); this.tc.set(hex); const l = this.tc.r * 0.3 + this.tc.g * 0.59 + this.tc.b * 0.11; this.tg.setRGB(l, l, l * 1.03); this.tc.lerp(this.tg, (1 - lit) * 0.6); this.tc.lerp(this.tg.set(nightHex), night); this.tc.lerp(this.tg.set(duskHex), Math.min(0.7, dusk * 0.7)); c.lerp(this.tc, this.air ? k : 1); };
    set(this.skyMat.uniforms.a.value, r.sky[0], '#1d2550', '#7d7fc4'); set(this.skyMat.uniforms.b.value, r.sky[1], '#3a4376', '#ffb98a'); set(this.fogC, r.fog, '#2c3563', '#f0b398');
    this.air = true;
    this.scene.fog.color.copy(this.fogC);
    const thick = r.id === 'bianco' && !sim.S.lumi.bianco ? 0.62 : 1;
    this.scene.fog.near = lerp(this.scene.fog.near, 45 * this.q.fog * thick, k); this.scene.fog.far = lerp(this.scene.fog.far, 215 * this.q.fog * thick, k);
    const a = (t - 0.02) / 0.74 * Math.PI, sx = Math.cos(a) * 0.8, sy = Math.max(0.35, Math.sin(a)), up = night > 0.55;
    this.sunDir ||= new THREE.Vector3(0.4, 0.8, 0.4);
    this.v.set(up ? -0.45 : sx, up ? 0.8 : sy, 0.55).normalize();
    this.sunDir.lerp(this.v, k * 0.6).normalize();
    this.skyMat.uniforms.uSun.value.set(up ? -0.35 : sx, up ? 0.5 : Math.sin(a) * 0.9 + 0.05, up ? -0.8 : -0.5);
    this.skyMat.uniforms.uG.value = U.uGrain.value;
    this.sun.position.set(this.hx, this.hy, this.hz).addScaledVector(this.sunDir, 55);
    this.sun.target.position.set(this.hx, this.hy, this.hz);
    this.tc.set('#fff2d8').lerp(this.tg.set('#8fa6ff'), night).lerp(this.tg.set('#ffb27a'), Math.min(0.6, dusk * 0.6));
    this.sun.color.copy(this.tc);
    this.sun.intensity = lerp(2.25, 0.9, night);
    this.hemi.intensity = lerp(1.3, 0.8, night);
    this.hemi.color.set('#e6f1ff').lerp(this.tg.set('#7f8fe0'), night);
    this.dome.position.copy(this.cam.position);
    // nearest lamps to the player
    if (this.lampList) { const l = [...this.lampList]; LUMI.forEach((q) => { if (sim.S.lumi[q.id]) l.push([q.x + 0.75, this.world.sample(q.x, q.z) + 2.3, q.z, 13]); }); if (sim.ally?.d.field === 'light') l.push([sim.ally.x, sim.ally.y + 1.8, sim.ally.z, 14]); else l.push([this.hx, this.hy + 1.4, this.hz, 5.5]); l.sort((p, q) => Math.hypot(p[0] - this.hx, p[2] - this.hz) - p[3] - (Math.hypot(q[0] - this.hx, q[2] - this.hz) - q[3])); for (let i = 0; i < 6; i++) U.uLamp.value[i].set(...(l[i] || [0, 0, 0, 0])); }
  }

  // ------------------------------------------------------------ camera
  camera(sim, dt) {
    const P = sim.P, c = this.cam, d = sim.draw;
    if (this.cine) { this.flight(sim, dt); return; }
    this.offset(this.build ? this.drawer / 2 : 0);
    if (d) { this.drawCam(sim, dt); return; }
    this.drawK = 0;
    if (c.near !== 0.15) { c.near = 0.15; c.updateProjectionMatrix(); }
    const portrait = c.aspect < 0.8;
    let dist = (portrait ? 7.4 : 6.1) * this.zoom, h = 1.25;
    if (P.mount) { dist += P.mount.d.ride.type === 'fly' ? 4.5 : 2; h = P.mount.d.h * P.mount.scale * 0.8 + 0.9 + (P.mount.hover || 0); }
    if (sim.boss) { dist += 3; h += 1.2; } else if (this.fight) dist += 1.3;
    if (this.build) { dist = 14; }
    this.camDist += (dist - this.camDist) * Math.min(1, dt * 3);
    const pitch = this.build ? Math.max(0.85, this.camPitch) : this.camPitch;
    this.look.set(this.build ? this.build.x : this.hx, 0, this.build ? this.build.z : this.hz);
    this.look.y = (this.build ? this.world.sample(this.look.x, this.look.z) : this.hy) + h;
    this.lookS ||= this.look.clone();
    if (this.lookS.distanceTo(this.look) > 9) this.lookS.copy(this.look);
    this.lookS.x += (this.look.x - this.lookS.x) * Math.min(1, dt * 14); this.lookS.z += (this.look.z - this.lookS.z) * Math.min(1, dt * 14); this.lookS.y += (this.look.y - this.lookS.y) * Math.min(1, dt * 7);
    const cp = Math.cos(pitch), dx = -Math.sin(this.camYaw) * cp, dz = -Math.cos(this.camYaw) * cp, dy = Math.sin(pitch);
    let L = this.camDist;
    for (let s = 1; s <= 10; s++) { const l = L * s / 10, gy = this.world.sample(this.lookS.x + dx * l, this.lookS.z + dz * l) + 0.35; if (this.lookS.y + dy * l < gy || (!this.build && this.inProp(this.lookS.x + dx * l, this.lookS.y + dy * l, this.lookS.z + dz * l))) { L = Math.max(1.6, l - L / 10); break; } }
    this.camL = this.camL === undefined || L < this.camL ? L : this.camL + (L - this.camL) * Math.min(1, dt * 4);
    c.position.set(this.lookS.x + dx * this.camL, this.lookS.y + dy * this.camL, this.lookS.z + dz * this.camL);
    c.position.y = Math.max(c.position.y, this.world.sample(c.position.x, c.position.z) + 0.4, 0.3);
    const sh = sim.shake * sim.shake * 0.35 * this.shakeAmt;
    if (sh > 0.001) { c.position.x += Math.sin(this.t * 61) * sh; c.position.y += Math.sin(this.t * 73 + 1) * sh; }
    c.lookAt(this.lookS);
    const fov = 52 + (P.mount ? Math.min(9, (P.rs || 0) * 0.6) : 0) + (c.aspect < 0.8 ? 8 : 0);
    if (this.punch > 0.01) { this.punch *= Math.exp(-dt * 7); c.fov = fov - 7 * this.punch; c.updateProjectionMatrix(); }
    if (Math.abs(c.fov - fov) > 0.05) { c.fov += (fov - c.fov) * Math.min(1, dt * 4); c.updateProjectionMatrix(); }
  }

  /** Closing flight: from the door, over the five lit regions, home to the lamp. */
  fly(done) {
    const pts = [[6, -250], [0, -190], [-110, -130], [-150, -60], [-150, 30], [-60, 96], [60, 60], [150, 40], [150, -60], [60, -20], [20, 60], [12, 132]].map(([x, z], i, a) => new THREE.Vector3(x, Math.max(0, this.world.sample(x, z)) + (i === a.length - 1 ? 9 : i ? 30 : 12), z));
    this.cine = { c: new THREE.CatmullRomCurve3(pts), t: 0, T: 46, p: pts[0].clone(), l: new THREE.Vector3(), done };
    const c = this.cam; c.near = 0.15; c.clearViewOffset(); c.fov = c.aspect < 0.8 ? 64 : 54; c.updateProjectionMatrix();
  }
  endFlight() { const f = this.cine; this.cine = null; this.lookS = null; this.camL = undefined; f?.done?.(); }
  flight(sim, dt) {
    const f = this.cine, c = this.cam;
    f.t += dt; const k = Math.min(1, f.t / f.T), e = k * k * (3 - 2 * k) * 0.5 + k * 0.5;
    f.c.getPointAt(e, f.p); f.c.getPointAt(Math.min(1, e + 0.035), f.l);
    let g = 0; for (let i = 0; i < 4; i++) g = Math.max(g, this.world.sample(f.p.x + (f.l.x - f.p.x) * i * 0.5, f.p.z + (f.l.z - f.p.z) * i * 0.5));
    f.y = f.y === undefined ? f.p.y : f.y + (Math.max(f.p.y, g + 9) - f.y) * Math.min(1, dt * 1.4);
    c.position.set(f.p.x, f.y, f.p.z);
    if (e > 0.93) f.l.lerp(this.v.set(HOME.x, this.world.sample(HOME.x, HOME.z) + 2, HOME.z), (e - 0.93) / 0.07);
    else f.l.y = f.y - 7;
    f.q ||= f.l.clone(); f.q.lerp(f.l, Math.min(1, dt * 2)); c.lookAt(f.q);
    if (k >= 1) this.endFlight();
  }

  inProp(x, y, z) { let hit = false; this.world.near(x, z, 5, (o, d) => { if (!hit && o.r > 1.25 && o.id === undefined && d < o.r + 0.5 && y < o.y + 6) hit = true; }); return hit; }

  /** Moves the picture up while the build drawer covers the lower part of the screen. */
  offset(px) { const c = this.cam; this.offP = (this.offP || 0) + (px - (this.offP || 0)) * 0.15; if (Math.abs(this.offP) < 0.5) { if (c.view) c.clearViewOffset(); } else c.setViewOffset(this.w, this.h, 0, this.offP, this.w, this.h); }

  /** Side view of the creature so that its outline lands exactly on the traced page. */
  drawCam(sim, dt) {
    const m = sim.draw.m, a = this.actors.get(m.id), c = this.cam;
    if (!a) return;
    this.drawK = Math.min(1, (this.drawK || 0) + dt * 2.2);
    const b = a.rig.box, s = m.scale, L = Math.max(b.max.z - b.min.z, b.max.y - b.min.y) * s, page = L * 56 / 47;
    const cz = (b.max.z + b.min.z) / 2 * s, cy = (b.max.y + b.min.y) / 2 * s + (m.hover || 0);
    if (Math.abs(c.fov - 26) > 0.1) { c.fov = lerp(c.fov, 26, Math.min(1, dt * 6)); c.updateProjectionMatrix(); }
    // the page occupies `pageH` of the viewport height, centred at `pageY`
    const pg = this.page || { h: 0.6, y: 0.5 }, dist = page / pg.h / (2 * Math.tan(c.fov * Math.PI / 360));
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), x = a.px + fx * cz, z = a.pz + fz * cz, y = a.py + cy, off = (pg.y - 0.5) * page / pg.h;
    // stand on its right so that forward points to the right of the screen
    const px = x - fz * dist, pz = z + fx * dist;
    this.v.set(px, y + off, pz);
    const k = 1 - Math.exp(-dt * 7);
    c.near = Math.max(0.15, dist - Math.max(1.2, (b.max.x - b.min.x) * s)); c.updateProjectionMatrix();
    c.position.lerp(this.v, this.drawK > 0.98 ? 1 : k);
    this.lookS.lerp(this.v.set(x, y + off, z), this.drawK > 0.98 ? 1 : k);
    c.lookAt(this.lookS);
  }

  setGhost(type, u, v, rot, ok) {
    if (this.ghost && this.ghost.userData.type !== type) { this.scene.remove(this.ghost); this.ghost = null; }
    if (!type) { this.ring.visible = false; return; }
    if (!this.ghost) { this.gmat ||= new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false }); this.ghost = new THREE.Mesh(this.lib.geo[type], this.gmat); this.ghost.userData.type = type; this.scene.add(this.ghost); }
    const x = HOME.x + u, z = HOME.z + v;
    this.ghost.position.set(x, this.world.sample(x, z) + 0.05, z); this.ghost.rotation.y = rot * Math.PI / 2;
    this.gmat.color.set(ok ? '#8ff0a8' : '#ff7d8f');
  }

  /** Ground point under a screen position. */
  pick(px, py) {
    const o = this.cam.position, d = this.v.set(px / this.w * 2 - 1, 1 - py / this.h * 2, 0.5).unproject(this.cam).sub(o).normalize();
    for (let t = 1; t < 90; t += 0.25) { const x = o.x + d.x * t, z = o.z + d.z * t; if (o.y + d.y * t <= this.world.sample(x, z)) return { x, z }; }
    return null;
  }

  /** Renders a model on its own to a small image (used to build the icon atlas). */
  icon(name, S = 128, o = {}) {
    const sc = new THREE.Scene(), hemi = new THREE.HemisphereLight('#ffffff', '#d8cbb8', 2.1), sun = new THREE.DirectionalLight('#fff5e0', 2.4), cam = new THREE.PerspectiveCamera(20, 1, 0.05, 100);
    sun.position.set(-2, 4, 5); sc.add(hemi, sun);
    let ob, box = new THREE.Box3();
    if (this.lib.rigs[name]) { const a = new Actor(this.lib.rigs[name], { own: 1 }); a.play('idle'); a.mixer.update(0.4); ob = a.root; box.copy(this.lib.rigs[name].box); } else { ob = new THREE.Mesh(this.lib.geo[name], this.ownMat); box.copy(this.lib.geo[name].boundingBox); }
    if (o.bust) box.min.y = box.max.y - (box.max.y - box.min.y) * o.bust;
    ob.rotation.y = o.yaw ?? 0.6; sc.add(ob);
    const c = box.getCenter(new THREE.Vector3()).applyAxisAngle(new THREE.Vector3(0, 1, 0), ob.rotation.y), r = Math.max(box.max.y - box.min.y, Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) * 0.78) / 2, dist = r / Math.tan(10 * Math.PI / 180) * 1.07;
    cam.position.set(c.x, c.y + dist * 0.28, c.z + dist * 0.96); cam.lookAt(c);
    const rt = new THREE.WebGLRenderTarget(S * 2, S * 2), px = new Uint8Array(S * S * 16), see = U.uSee.value.w, ni = U.uNight.value;
    U.uSee.value.w = 0; U.uNight.value = 0;
    this.r.setRenderTarget(rt); this.r.setClearColor(0, 0); this.r.clear(); this.r.render(sc, cam); this.r.readRenderTargetPixels(rt, 0, 0, S * 2, S * 2, px); this.r.setRenderTarget(null);
    U.uSee.value.w = see; U.uNight.value = ni;
    rt.dispose();
    const cv = document.createElement('canvas'); cv.width = cv.height = S * 2; const g = cv.getContext('2d'), im = g.createImageData(S * 2, S * 2);
    for (let j = 0; j < S * 2; j++) for (let i = 0; i < S * 2; i++) { const a = ((S * 2 - 1 - j) * S * 2 + i) * 4, b = (j * S * 2 + i) * 4; for (let k = 0; k < 3; k++) im.data[b + k] = 255 * Math.pow(px[a + k] / 255, 1 / 2.2); im.data[b + 3] = px[a + 3]; }
    g.putImageData(im, 0, 0);
    const out = document.createElement('canvas'); out.width = out.height = S; const h = out.getContext('2d'); h.imageSmoothingQuality = 'high'; h.drawImage(cv, 0, 0, S, S);
    return out;
  }

  resize(w, h) {
    this.w = w; this.h = h;
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.q.px) * this.scale);
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  project(x, y, z) { this.v.set(x, y, z).project(this.cam); return { x: (this.v.x * 0.5 + 0.5) * this.w, y: (-this.v.y * 0.5 + 0.5) * this.h, on: this.v.z < 1 && Math.abs(this.v.x) < 1.1 && Math.abs(this.v.y) < 1.1 }; }

  frameUpdate(sim, dt, alpha) {
    this.t += dt; this.frame = (this.frame || 0) + 1;
    U.uTime.value = this.t;
    if (this.wave) { this.wave.r += dt * this.wave.v; U.uWave.value.set(this.wave.x, this.wave.z, this.wave.r, 1); if (this.wave.r > this.wave.max) { this.wave = null; U.uWave.value.z = -1; this.colour.paint(sim, HOME); } }
    if (this.land.grass) this.land.grass.visible = !sim.draw;
    if (this.wasDraw !== !!sim.draw) { this.wasDraw = !!sim.draw; for (const [k, t] of Object.entries(this.land.trees)) if (k[0] === 'h') t.visible = !sim.draw; }
    this.syncPlayer(sim, dt);
    this.syncActors(sim, dt, alpha);
    this.syncThings(sim, dt);
    this.stepFalls(dt);
    for (const z of sim.zones) this.fx.zone(z);
    this.fx.update(dt);
    const fx = this.cine ? this.cine.p : this.build || { x: this.hx, z: this.hz };
    this.land.update(fx.x, fx.z);
    this.atmosphere(sim, dt);
    this.camera(sim, dt);
    const q = this.project(this.hx, this.hy + 0.8, this.hz), pr = this.r.getPixelRatio();
    this.v.set(this.hx, this.hy + 0.8, this.hz).project(this.cam);
    U.uSee.value.set(q.x * pr, (this.h - q.y) * pr, this.h * 0.2 * pr, sim.draw ? 0 : (this.v.z * 0.5 + 0.5) - 0.0006);
    this.r.render(this.scene, this.cam);
  }

  /** A felled tree tips over before it disappears. */
  fall(e) {
    const g = this.lib.geo[e.model];
    if (!g) return;
    const m = new THREE.Mesh(g, this.land.stoneMat), n = this.world.byId.get(e.id), p = new THREE.Group();
    p.position.set(e.x, e.y, e.z); p.rotation.y = e.yaw; m.rotation.y = n.rot - e.yaw; m.scale.setScalar(n.s); m.castShadow = true;
    p.add(m); this.scene.add(p);
    (this.falling ||= []).push({ p, m, t: 0 });
  }
  stepFalls(dt) { if (this.falling) this.falling = this.falling.filter((f) => { f.t += dt; f.p.rotation.x = Math.min(1.5, 1.5 * f.t * f.t * 2.4); f.p.rotation.order = 'YXZ'; if (f.t > 0.9) f.p.scale.setScalar(Math.max(0.01, 1 - (f.t - 0.9) * 4)); if (f.t > 1.14) { this.scene.remove(f.p); return false; } return true; }); }

  /** Last resort on a struggling device: shadows off, less grass. */
  lighten() { this.sun.castShadow = false; if (this.land.grass) { this.land.group.remove(this.land.grass); this.land.grass.dispose(); this.land.grass = null; } this.land.flowers?.forEach((f) => { f.visible = false; }); }

  startWave(x, z, max, v = 26) { this.wave = { x, z, r: 0.1, max, v }; }
}
const SPRING = { id: 'bianco', fog: '#e4f3ea', sky: ['#93d1f2', '#ffeaf0'] };
export { SP, ELEMENTS, PLACES };
View.prototype.zoom = 1;
View.prototype.shakeAmt = 1;
