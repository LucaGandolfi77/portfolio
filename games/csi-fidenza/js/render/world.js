/* Voci di Nebbia — mondo 3D (three.js r160).
   Carica le scene e i personaggi esportati da Blender, gestisce camera,
   punti d'interesse, luce per ora e stagione, nebbia, gesti ed espressioni.
   Nessuna logica di gioco: riceve ordini dall'interfaccia. */
import * as THREE from '../../../_vendor/three.module.js';
import { GLTFLoader } from '../../../_vendor/three-addons/GLTFLoader.js';
import { MeshoptDecoder } from '../../vendor/meshopt_decoder.module.js';

const MODELS = './assets/models/';
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();

function loadGLB(name) {
  if (!cache.has(name)) {
    cache.set(name, new Promise((res, rej) => loader.load(MODELS + name, res, undefined, rej)));
  }
  return cache.get(name);
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

const SEASON = {
  autumn: { ground: 1.0, fogCol: '#c9cbc6', sky: '#b9bfbd', sun: '#ffe2b8', particles: 'leaves' },
  winter: { ground: 0.9, fogCol: '#c7ccd2', sky: '#9aa3ad', sun: '#dfe6ff', particles: 'snow' },
  summer: { ground: 1.1, fogCol: '#d8c7a6', sky: '#e6c793', sun: '#fff0c8', particles: 'fireflies' },
  november: { ground: 0.8, fogCol: '#bfc3c4', sky: '#8e9497', sun: '#e8e2d8', particles: 'drizzle' },
};

const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export class World {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.opts = opts;
    this.reduced = !!opts.reducedMotion;
    this.quality = opts.quality || 'auto';
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.quality !== 'low', powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
    this.clock = new THREE.Clock();
    this.people = {};
    this.spots = {};
    this.anims = [];
    this.tweens = [];
    this.handlers = { pick: [] };
    this.orbit = { target: new THREE.Vector3(), yaw: 0, pitch: 0.5, dist: 26, minDist: 3, maxDist: 40, yawRange: [-1.2, 1.2] };
    this.focusLock = null;
    this.pixelRatio = 1;
    this.frameTimes = [];
    this.setupLights();
    this.setupInput();
    this.applyQuality();
    this.resize();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this.running = true;
    this.renderer.setAnimationLoop(() => this.tick());
  }

  on(ev, fn) { (this.handlers[ev] ||= []).push(fn); }
  emit(ev, data) { (this.handlers[ev] || []).forEach((f) => f(data)); }

  setupLights() {
    this.hemi = new THREE.HemisphereLight('#dfe7ea', '#5a4a36', 1.2);
    this.sun = new THREE.DirectionalLight('#fff', 1.6);
    this.sun.position.set(-20, 30, 15);
    this.sun.shadow.mapSize.set(1024, 1024);
    const sc = this.sun.shadow.camera;
    sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 120;
    this.sun.shadow.bias = -0.0008;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.lampLights = [];
    this.scene.fog = new THREE.Fog('#c9cbc6', 10, 80);
  }

  applyQuality() {
    const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || Math.min(screen.width, screen.height) < 700;
    let q = this.quality;
    if (q === 'auto') q = mobile ? 'medium' : 'high';
    this.level = q;
    const dpr = window.devicePixelRatio || 1;
    this.pixelRatio = q === 'low' ? 1 : q === 'medium' ? Math.min(dpr, 1.5) : Math.min(dpr, 2);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.shadowMap.enabled = q === 'high';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.sun.castShadow = q === 'high';
    if (this.fogCards) this.fogCards.forEach((c, i) => { c.visible = q !== 'low' || i % 2 === 0; });
  }

  setQuality(q) { this.quality = q; this.applyQuality(); }
  setReducedMotion(b) { this.reduced = !!b; }

  resize() {
    const r = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // su telefono in verticale serve un campo più largo
    this.camera.fov = this.camera.aspect < 0.8 ? 58 : 42;
    this.camera.updateProjectionMatrix();
  }

  /* ---------------- input: trascina, pizzica, tocca ---------------- */
  setupInput() {
    const el = this.canvas;
    const ptrs = new Map();
    let start = null, moved = 0, pinch0 = 0, dist0 = 0;
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture?.(e.pointerId);
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 1) { start = { x: e.clientX, y: e.clientY, yaw: this.orbit.yaw, pitch: this.orbit.pitch }; moved = 0; }
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); dist0 = this.orbit.dist; }
    });
    el.addEventListener('pointermove', (e) => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.focusLock) return;
      if (ptrs.size === 1 && start) {
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        moved = Math.max(moved, Math.hypot(dx, dy));
        const o = this.orbit;
        o.yaw = THREE.MathUtils.clamp(start.yaw - dx * 0.006, o.yawRange[0], o.yawRange[1]);
        o.pitch = THREE.MathUtils.clamp(start.pitch + dy * 0.004, 0.12, 1.2);
        this.cancelCamTween();
      } else if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        this.orbit.dist = THREE.MathUtils.clamp(dist0 * pinch0 / Math.max(20, d), this.orbit.minDist, this.orbit.maxDist);
        moved = 99;
        this.cancelCamTween();
      }
    });
    const up = (e) => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (ptrs.size === 0 && start && moved < 8) this.pick(e.clientX, e.clientY);
      if (ptrs.size === 0) start = null;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); start = null; });
    el.addEventListener('wheel', (e) => {
      if (this.focusLock) return;
      e.preventDefault();
      this.orbit.dist = THREE.MathUtils.clamp(this.orbit.dist * (1 + Math.sign(e.deltaY) * 0.1), this.orbit.minDist, this.orbit.maxDist);
      this.cancelCamTween();
    }, { passive: false });
  }

  pick(x, y) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const targets = [];
    for (const s of Object.values(this.spots)) if (s.group.visible) targets.push(s.hit);
    for (const p of Object.values(this.people)) if (p.root.visible && p.pickable) targets.push(p.hit);
    const hits = ray.intersectObjects(targets, false);
    if (hits.length) this.emit('pick', hits[0].object.userData.pick);
  }

  /* ---------------- caricamento caso ---------------- */
  async loadCase(cd, onProgress) {
    this.clearCase();
    const files = [`scene_${cd.scene}.glb`, 'people_team.glb', ...(cd.cast || [cd.id]).map((g) => `people_${g}.glb`)];
    let done = 0;
    const [sceneG, ...peopleG] = await Promise.all(files.map((f) => loadGLB(f).then((g) => { onProgress?.(++done / files.length); return g; })));
    this.root = new THREE.Group();
    this.scene.add(this.root);
    const sc = sceneG.scene.clone(true);
    this.root.add(sc);
    this.marks = {};
    sc.traverse((o) => {
      if (o.name.startsWith('spot_') || o.name.startsWith('npc_') || o.name === 'cam_main' || o.name === 'look_main') this.marks[o.name] = o;
      if (o.isMesh) {
        o.castShadow = o.receiveShadow = true;
        if (o.material?.emissive && o.material.emissiveIntensity > 0 && o.material.name?.startsWith('lampglow')) {
          o.material = o.material.clone();
        }
      }
    });
    this.root.updateMatrixWorld(true);
    // persone
    const pool = {};
    for (const g of peopleG) for (const c of g.scene.children) pool[c.name.replace(/^ch_/, '')] = c;
    for (const [pid, p] of Object.entries(cd.people)) {
      const mark = this.marks['npc_' + pid];
      const src = pool[p.look || pid];
      if (!mark || !src) continue;
      const root = src.clone(true);
      root.position.copy(mark.getWorldPosition(new THREE.Vector3()));
      root.quaternion.copy(mark.getWorldQuaternion(new THREE.Quaternion()));
      root.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
      this.root.add(root);
      this.people[pid] = this.rigPerson(pid, root, !p.team);
    }
    // camera iniziale
    const cm = this.marks.cam_main?.getWorldPosition(new THREE.Vector3()) || new THREE.Vector3(0, 12, 24);
    const lk = this.marks.look_main?.getWorldPosition(new THREE.Vector3()) || new THREE.Vector3();
    const off = cm.clone().sub(lk);
    this.home = { target: lk.clone(), dist: off.length(), pitch: Math.asin(off.y / off.length()), yaw: Math.atan2(off.x, off.z) };
    Object.assign(this.orbit, { target: lk.clone(), dist: this.home.dist, pitch: this.home.pitch, yaw: this.home.yaw, maxDist: this.home.dist * 1.25, yawRange: [this.home.yaw - 1.1, this.home.yaw + 1.1] });
    this.buildAtmosphere(cd);
    this.setTime(cd.start ?? 480);
  }

  clearCase() {
    if (this.root) { this.scene.remove(this.root); }
    if (this.atmo) { this.scene.remove(this.atmo); }
    this.lampLights.forEach((l) => this.scene.remove(l));
    this.lampLights = [];
    this.people = {};
    this.spots = {};
    this.root = null;
    this.focusLock = null;
  }

  rigPerson(pid, root, pickable) {
    const n = (s) => root.getObjectByName(`${pid}_${s}`) || root.getObjectByName(`${root.name.replace('ch_', '')}_${s}`);
    const look = root.name.replace('ch_', '');
    const get = (s) => root.getObjectByName(`${look}_${s}`);
    const parts = { head: get('head'), eyeL: get('eye_L'), eyeR: get('eye_R'), browL: get('brow_L'), browR: get('brow_R'), mouth: get('mouth'), armL: get('arm_L'), armR: get('arm_R'), foreL: get('fore_L'), foreR: get('fore_R'), body: get('body') };
    void n;
    const rest = {};
    for (const [k, o] of Object.entries(parts)) if (o) rest[k] = { r: o.rotation.clone(), p: o.position.clone(), s: o.scale.clone() };
    // volume invisibile per il tocco
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 1;
    hit.userData.pick = { type: 'npc', id: pid };
    root.add(hit);
    // anello a terra quando si può parlare
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.55, 32), new THREE.MeshBasicMaterial({ color: '#f2d49b', transparent: true, opacity: 0.0, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
    root.add(ring);
    return { pid, root, parts, rest, hit, ring, pickable, mood: 'neutral', gesture: null, talking: false, blink: Math.random() * 3, phase: Math.random() * 6, baseQuat: root.quaternion.clone() };
  }

  /* ---------------- punti d'interesse ---------------- */
  setSpots(list) {
    for (const s of Object.values(this.spots)) this.root?.remove(s.group);
    this.spots = {};
    for (const it of list) {
      const m = this.marks?.['spot_' + it.spot];
      if (!m) continue;
      const g = new THREE.Group();
      g.position.copy(m.getWorldPosition(new THREE.Vector3()));
      const tex = spotTexture(it.state);
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
      spr.scale.set(1.3, 1.3, 1);
      spr.position.y = 1.3;
      spr.renderOrder = 10;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.75, 32), new THREE.MeshBasicMaterial({ color: it.state === 'done' ? '#9a9a90' : '#ffd27a', transparent: true, opacity: 0.8, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -g.position.y + 0.05;
      const hit = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.y = 0.8;
      hit.userData.pick = { type: 'spot', id: it.id };
      spr.userData.pick = hit.userData.pick;
      g.add(spr, ring, hit);
      this.root.add(g);
      this.spots[it.id] = { group: g, spr, ring, hit, state: it.state, spot: it.spot };
    }
  }

  setTalkable(ids) {
    for (const p of Object.values(this.people)) {
      p.pickable = ids.includes(p.pid);
      p.ring.material.opacity = p.pickable ? 0.55 : 0;
    }
  }

  /* ---------------- camera ---------------- */
  cancelCamTween() { this.camTween = null; }

  flyTo(target, dist, pitch, yaw, dur = 1.1) {
    const o = this.orbit;
    const from = { t: o.target.clone(), d: o.dist, p: o.pitch, y: o.yaw };
    const to = { t: target.clone(), d: dist, p: pitch, y: yaw ?? o.yaw };
    if (this.reduced) dur = 0.01;
    return new Promise((res) => { this.camTween = { from, to, t: 0, dur, res }; });
  }

  overview() {
    this.focusLock = null;
    for (const p of Object.values(this.people)) { p.root.visible = true; p.root.quaternion.copy(p.baseQuat); }
    const h = this.home;
    return this.flyTo(h.target, h.dist, h.pitch, h.yaw);
  }

  focusSpot(id) {
    const s = this.spots[id];
    if (!s) return Promise.resolve();
    return this.flyTo(s.group.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 7, 0.45);
  }

  /** Inquadra il volto di una persona: la camera si mette davanti a lei. */
  focusPerson(pid) {
    const p = this.people[pid];
    if (!p) return Promise.resolve();
    this.focusLock = pid;
    const pos = p.root.position.clone();
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(p.baseQuat);
    const yaw = Math.atan2(fwd.x, fwd.z) + 0.25;
    const portrait = this.camera.aspect < 0.8;
    const head = pos.clone().add(new THREE.Vector3(0, portrait ? 1.35 : 1.45, 0));
    // gli altri si fanno da parte se sono troppo vicini all'inquadratura
    for (const q of Object.values(this.people)) {
      q.root.visible = q === p || q.root.position.distanceTo(pos) > 2.2;
    }
    return this.flyTo(head, portrait ? 2.6 : 2.1, 0.08, yaw, 1.0);
  }

  updateCamera(dt) {
    const o = this.orbit;
    if (this.camTween) {
      const tw = this.camTween;
      tw.t += dt / tw.dur;
      const k = ease(Math.min(1, tw.t));
      o.target.lerpVectors(tw.from.t, tw.to.t, k);
      o.dist = tw.from.d + (tw.to.d - tw.from.d) * k;
      o.pitch = tw.from.p + (tw.to.p - tw.from.p) * k;
      let dy = tw.to.y - tw.from.y;
      while (dy > Math.PI) dy -= 2 * Math.PI;
      while (dy < -Math.PI) dy += 2 * Math.PI;
      o.yaw = tw.from.y + dy * k;
      if (tw.t >= 1) { this.camTween = null; tw.res(); }
    }
    const c = Math.cos(o.pitch);
    this.camera.position.set(o.target.x + Math.sin(o.yaw) * c * o.dist, o.target.y + Math.sin(o.pitch) * o.dist, o.target.z + Math.cos(o.yaw) * c * o.dist);
    this.camera.lookAt(o.target);
  }

  /* ---------------- atmosfera ---------------- */
  buildAtmosphere(cd) {
    this.season = SEASON[cd.season] || SEASON.autumn;
    this.baseFog = cd.fog ?? 0.5;
    this.atmo = new THREE.Group();
    this.scene.add(this.atmo);
    // banchi di nebbia: piani morbidi che scorrono lenti
    const tex = fogTexture();
    this.fogCards = [];
    const n = 14;
    for (let i = 0; i < n; i++) {
      const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.0, color: this.season.fogCol, fog: false });
      const card = new THREE.Mesh(new THREE.PlaneGeometry(36, 6), m);
      card.position.set((Math.random() - 0.5) * 50, 0.8 + Math.random() * 2.2, -20 + (i / n) * 40);
      card.userData.speed = 0.25 + Math.random() * 0.35;
      card.userData.base = 0.12 + Math.random() * 0.16;
      this.atmo.add(card);
      this.fogCards.push(card);
    }
    // particelle di stagione
    const count = this.level === 'low' ? 80 : 220;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { pos[i * 3] = (Math.random() - 0.5) * 50; pos[i * 3 + 1] = Math.random() * 12; pos[i * 3 + 2] = (Math.random() - 0.5) * 40; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const kind = this.season.particles;
    const col = { leaves: '#c98a3a', snow: '#ffffff', fireflies: '#fff3a0', drizzle: '#c9d4dc' }[kind];
    const size = { leaves: 0.22, snow: 0.12, fireflies: 0.16, drizzle: 0.06 }[kind];
    this.particles = new THREE.Points(g, new THREE.PointsMaterial({ color: col, size, map: dotTexture(), alphaTest: 0.05, transparent: true, opacity: kind === 'fireflies' ? 0.9 : 0.75, depthWrite: false, blending: kind === 'fireflies' ? THREE.AdditiveBlending : THREE.NormalBlending }));
    this.particles.userData.kind = kind;
    this.atmo.add(this.particles);
    this.applyQuality();
  }

  /** Luce secondo l'ora (minuti dalla mezzanotte). */
  setTime(minutes) {
    const h = ((minutes / 60) % 24 + 24) % 24;
    const s = this.season || SEASON.autumn;
    const day = THREE.MathUtils.clamp(Math.sin(((h - 6) / 14) * Math.PI), 0, 1); // 6→20
    const night = 1 - THREE.MathUtils.smoothstep(day, 0.0, 0.25);
    const ang = ((h - 6) / 14) * Math.PI;
    this.sun.position.set(Math.cos(ang) * -40, 8 + Math.sin(Math.max(0, ang)) * 40, 18);
    const warm = new THREE.Color(s.sun).lerp(new THREE.Color('#ffb070'), 1 - THREE.MathUtils.smoothstep(day, 0.15, 0.6));
    this.sun.color.copy(warm).lerp(new THREE.Color('#7f93c9'), night);
    this.sun.intensity = 0.25 + day * 1.7;
    this.hemi.intensity = 0.35 + day * 0.95;
    this.hemi.color.set('#dfe7ea').lerp(new THREE.Color('#41506e'), night);
    // la nebbia è più fitta all'alba e di notte, si alza a metà giornata
    const fogAmt = THREE.MathUtils.clamp(this.baseFog * (1 - 0.45 * day) + night * 0.15, 0.05, 1);
    const fc = new THREE.Color(s.fogCol).lerp(new THREE.Color('#2a3140'), night * 0.85);
    this.scene.fog.color.copy(fc);
    this.scene.fog.near = 4 + (1 - fogAmt) * 20;
    this.scene.fog.far = 22 + (1 - fogAmt) * 120;
    this.scene.background = fc.clone();
    this.fogAmt = fogAmt;
    if (this.fogCards) this.fogCards.forEach((c) => { c.material.color.copy(fc).lerp(new THREE.Color('#ffffff'), 0.15 * day); });
    // lampioni accesi quando è buio
    const lampOn = night > 0.3 || fogAmt > 0.7;
    if (this.root) this.root.traverse((o) => {
      if (o.isMesh && o.material?.name?.startsWith('lampglow')) o.material.emissiveIntensity = lampOn ? 3 : 0.2;
    });
    if (lampOn && !this.lampLights.length && this.root && this.level !== 'low') {
      this.root.traverse((o) => {
        if (o.isMesh && o.material?.name?.startsWith('lampglow') && this.lampLights.length < 4) {
          const l = new THREE.PointLight('#ffcf8a', 12, 14, 2);
          l.position.copy(o.getWorldPosition(new THREE.Vector3()));
          this.scene.add(l); this.lampLights.push(l);
        }
      });
    }
    this.lampLights.forEach((l) => { l.visible = lampOn; });
    this.night = night;
  }

  /* ---------------- persone: gesti, espressioni, parlato ---------------- */
  expression(pid, mood) { const p = this.people[pid]; if (p) p.mood = mood || 'neutral'; }
  talk(pid, on) { const p = this.people[pid]; if (p) p.talking = on; }
  gesture(pid, g) { const p = this.people[pid]; if (p && g) { p.gesture = g; p.gT = 0; } }
  faceCamera(pid) {
    const p = this.people[pid];
    if (!p) return;
    const v = this.camera.position.clone().sub(p.root.position); v.y = 0;
    p.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(v.x, v.z));
  }

  animatePerson(p, dt, t) {
    const { parts, rest } = p;
    const set = (k, rx, ry, rz) => { const o = parts[k]; if (!o) return; o.rotation.set(rest[k].r.x + rx, rest[k].r.y + ry, rest[k].r.z + rz); };
    const mot = this.reduced ? 0.3 : 1;
    // respiro e leggero ondeggiare della testa
    const br = Math.sin(t * 1.6 + p.phase) * 0.012 * mot;
    if (parts.body) parts.body.scale.set(rest.body.s.x, rest.body.s.y * (1 + br * 0.5), rest.body.s.z);
    let hx = Math.sin(t * 0.7 + p.phase) * 0.03 * mot, hy = Math.sin(t * 0.43 + p.phase) * 0.06 * mot, hz = 0;
    // gesti: pose sulle braccia, con entrata e uscita morbide
    let aL = [0, 0, 0], aR = [0, 0, 0], fL = [0, 0, 0], fR = [0, 0, 0];
    if (p.gesture) {
      p.gT += dt;
      const dur = 2.4;
      const k = p.gT < 0.4 ? ease(p.gT / 0.4) : p.gT > dur - 0.5 ? ease(Math.max(0, (dur - p.gT) / 0.5)) : 1;
      const G = GESTURES[p.gesture];
      if (G) {
        const wob = Math.sin(p.gT * 6) * (G.wob || 0);
        aL = G.aL.map((v) => v * k); aR = G.aR.map((v, i) => v * k + (i === 0 ? wob * k : 0)); fL = G.fL.map((v) => v * k); fR = G.fR.map((v) => v * k);
        hx += (G.h?.[0] || 0) * k; hy += (G.h?.[1] || 0) * k; hz += (G.h?.[2] || 0) * k;
      }
      if (p.gT > dur) p.gesture = null;
    }
    set('armL', ...aL); set('armR', ...aR); set('foreL', ...fL); set('foreR', ...fR);
    set('head', hx, hy, hz);
    // occhi: battito
    p.blink -= dt;
    let eyeS = 1;
    if (p.blink < 0.12) eyeS = Math.max(0.1, Math.abs(p.blink - 0.06) / 0.06);
    if (p.blink < 0) p.blink = 2 + Math.random() * 3.5;
    for (const k of ['eyeL', 'eyeR']) if (parts[k]) parts[k].scale.set(rest[k].s.x, rest[k].s.y, rest[k].s.z * eyeS);
    // sopracciglia ed espressione
    const E = MOODS[p.mood] || MOODS.neutral;
    if (parts.browL) { parts.browL.position.z = rest.browL.p.z; parts.browL.position.y = rest.browL.p.y + E.browY; parts.browL.rotation.z = rest.browL.r.z + E.browR; }
    if (parts.browR) { parts.browR.position.y = rest.browR.p.y + E.browY; parts.browR.rotation.z = rest.browR.r.z - E.browR; }
    if (parts.mouth) {
      const talkK = p.talking ? (0.55 + 0.45 * Math.abs(Math.sin(t * 13 + Math.sin(t * 5)))) : 1;
      parts.mouth.rotation.set(rest.mouth.r.x, rest.mouth.r.y + (E.frown ? Math.PI : 0), rest.mouth.r.z);
      parts.mouth.scale.set(rest.mouth.s.x * E.mw, rest.mouth.s.y * (p.talking ? 1.6 * talkK : E.mh), rest.mouth.s.z * (p.talking ? 2.2 * talkK : E.mh));
    }
  }

  /* ---------------- ritratti ---------------- */
  portrait(pid, size = 160) {
    const p = this.people[pid];
    if (!p) return null;
    const rt = new THREE.WebGLRenderTarget(size, size, { colorSpace: THREE.SRGBColorSpace });
    const sc = new THREE.Scene();
    sc.background = new THREE.Color('#e9dcc0');
    sc.add(new THREE.HemisphereLight('#ffffff', '#8a7a66', 1.6));
    const d = new THREE.DirectionalLight('#fff3e0', 1.6); d.position.set(1, 2, 3); sc.add(d);
    const clone = p.root.clone(true);
    clone.position.set(0, 0, 0); clone.quaternion.identity();
    clone.traverse((o) => { if (o.material?.visible === false || o.geometry?.type === 'RingGeometry') o.visible = false; });
    sc.add(clone);
    const head = p.parts.head ? p.parts.head.position.y + 0.15 : 1.55;
    const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 20);
    cam.position.set(0.25, head + 0.05, 1.25); cam.lookAt(0, head - 0.03, 0);
    const prevFog = sc.fog;
    this.renderer.setRenderTarget(rt);
    this.renderer.render(sc, cam);
    const buf = new Uint8Array(size * size * 4);
    this.renderer.readRenderTargetPixels(rt, 0, 0, size, size, buf);
    this.renderer.setRenderTarget(null);
    rt.dispose();
    void prevFog;
    const c = document.createElement('canvas'); c.width = c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) img.data.set(buf.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    ctx.putImageData(img, 0, 0);
    return c.toDataURL('image/png');
  }

  /* ---------------- ciclo ---------------- */
  tick() {
    if (!this.running) return;
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.clock.elapsedTime;
    this.updateCamera(dt);
    for (const p of Object.values(this.people)) this.animatePerson(p, dt, t);
    for (const s of Object.values(this.spots)) {
      const bob = this.reduced ? 0 : Math.sin(t * 2 + s.group.position.x) * 0.12;
      s.spr.position.y = 1.3 + bob;
      const d = s.group.position.distanceTo(this.camera.position);
      const k = THREE.MathUtils.clamp(d / 14, 0.55, 2.2);
      s.spr.scale.set(1.1 * k, 1.1 * k, 1);
    }
    if (this.fogCards) {
      for (const c of this.fogCards) {
        if (!this.reduced) { c.position.x += c.userData.speed * dt; if (c.position.x > 30) c.position.x = -30; }
        c.quaternion.copy(this.camera.quaternion);
        c.material.opacity = c.userData.base * (this.fogAmt ?? 0.5) * 1.6;
      }
    }
    if (this.particles && !this.reduced) {
      const a = this.particles.geometry.attributes.position;
      const kind = this.particles.userData.kind;
      for (let i = 0; i < a.count; i++) {
        let y = a.getY(i), x = a.getX(i);
        if (kind === 'leaves') { y -= dt * 0.8; x += Math.sin(t + i) * dt * 0.6; }
        else if (kind === 'snow') { y -= dt * 0.6; x += Math.sin(t * 0.7 + i) * dt * 0.2; }
        else if (kind === 'drizzle') { y -= dt * 7; }
        else { y += Math.sin(t * 0.8 + i) * dt * 0.3; x += Math.cos(t * 0.6 + i * 1.3) * dt * 0.3; }
        if (y < 0) y = 12;
        a.setXY(i, x, y);
      }
      a.needsUpdate = true;
      if (kind === 'fireflies') this.particles.material.opacity = this.night > 0.4 ? 0.6 + 0.4 * Math.sin(t * 3) : 0;
    }
    const t0 = performance.now();
    this.renderer.render(this.scene, this.camera);
    this.adapt(dt, performance.now() - t0);
  }

  /** Qualità adattiva: se il telefono fatica, si abbassa la risoluzione. */
  adapt(dt) {
    if (this.quality !== 'auto') return;
    this.frameTimes.push(dt);
    if (this.frameTimes.length < 90) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.frameTimes = [];
    if (avg > 0.034 && this.pixelRatio > 0.75) {
      this.pixelRatio = Math.max(0.75, this.pixelRatio - 0.25);
      this.renderer.setPixelRatio(this.pixelRatio);
      if (this.sun.castShadow) { this.sun.castShadow = false; this.renderer.shadowMap.enabled = false; }
      this.resize();
    }
  }

  pause(b) { this.running = !b; if (!b) { this.clock.getDelta(); this.renderer.setAnimationLoop(() => this.tick()); } else this.renderer.setAnimationLoop(null); }

  dispose() {
    this.running = false;
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
  }
}

/* Pose: rotazioni (x, y, z) in radianti di braccio e avambraccio.
   x negativo = braccio in avanti; z = apertura laterale. */
const GESTURES = {
  wave: { aL: [0, 0, 0], aR: [-0.2, 0, -2.4], fL: [0, 0, 0], fR: [0, 0, -0.5], wob: 0.25, h: [0, 0, 0.05] },
  point: { aL: [0, 0, 0], aR: [-1.35, 0, -0.15], fL: [0, 0, 0], fR: [-0.1, 0, 0], h: [0, -0.15, 0] },
  arms: { aL: [-0.6, 0, -0.35], aR: [-0.6, 0, 0.35], fL: [-1.4, 0.0, 0.9], fR: [-1.4, 0.0, -0.9], h: [-0.04, 0, 0] },
  chin: { aL: [0, 0, 0], aR: [-0.9, 0, 0.25], fL: [0, 0, 0], fR: [-2.2, 0, -0.35], h: [0.08, 0.1, 0.05] },
  shrug: { aL: [0, 0, 0.45], aR: [0, 0, -0.45], fL: [-1.1, 0, -0.3], fR: [-1.1, 0, 0.3], h: [0, 0, 0.12] },
  open: { aL: [-0.5, 0, 0.5], aR: [-0.5, 0, -0.5], fL: [-0.6, 0, 0], fR: [-0.6, 0, 0], h: [-0.05, 0, 0] },
  down: { aL: [0.05, 0, 0.05], aR: [0.05, 0, -0.05], fL: [-0.3, 0, 0], fR: [-0.3, 0, 0], h: [0.35, 0, 0] },
  away: { aL: [0, 0, 0], aR: [0, 0, 0], fL: [-0.4, 0, 0], fR: [-0.4, 0, 0], h: [0.1, 0.6, 0] },
  lean: { aL: [-0.3, 0, 0.2], aR: [-1.1, 0, -0.1], fL: [-0.5, 0, 0], fR: [-1.2, 0, 0], h: [0.12, -0.2, -0.08] },
  nod: { aL: [0, 0, 0], aR: [0, 0, 0], fL: [0, 0, 0], fR: [0, 0, 0], h: [0.25, 0, 0] },
  count: { aL: [-0.8, 0, -0.1], aR: [-0.9, 0, 0.15], fL: [-1.0, 0, 0.2], fR: [-1.1, 0, -0.3], h: [0.06, 0, 0] },
};

const MOODS = {
  neutral: { browY: 0, browR: 0, mw: 0.85, mh: 0.5, frown: false },
  cheerful: { browY: 0.008, browR: 0.05, mw: 1.15, mh: 1.15, frown: false },
  eager: { browY: 0.012, browR: 0.12, mw: 1.1, mh: 1.0, frown: false },
  relieved: { browY: 0.006, browR: 0.18, mw: 1.0, mh: 0.9, frown: false },
  wary: { browY: -0.004, browR: -0.15, mw: 0.7, mh: 0.35, frown: false },
  stern: { browY: -0.006, browR: -0.22, mw: 0.8, mh: 0.4, frown: true },
  angry: { browY: -0.01, browR: -0.45, mw: 0.9, mh: 0.7, frown: true },
  sad: { browY: 0.004, browR: 0.38, mw: 0.75, mh: 0.6, frown: true },
  hurt: { browY: 0.002, browR: 0.3, mw: 0.7, mh: 0.5, frown: true },
  afraid: { browY: 0.016, browR: 0.4, mw: 0.6, mh: 1.2, frown: true },
};

function spotTexture(state) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2);
  x.fillStyle = state === 'done' ? 'rgba(80,76,70,.85)' : state === 'locked' ? 'rgba(60,60,64,.7)' : 'rgba(242,212,155,.95)';
  x.fill();
  x.lineWidth = 6; x.strokeStyle = state === 'done' ? '#b8b0a0' : '#2b2622'; x.stroke();
  x.strokeStyle = state === 'done' ? '#e9e2d0' : '#2b2622'; x.lineWidth = 9;
  if (state === 'done') { x.beginPath(); x.moveTo(40, 66); x.lineTo(58, 84); x.lineTo(90, 46); x.stroke(); }
  else if (state === 'locked') { x.strokeRect(46, 60, 36, 28); x.beginPath(); x.arc(64, 58, 12, Math.PI, 0); x.stroke(); }
  else { x.beginPath(); x.arc(58, 58, 20, 0, Math.PI * 2); x.stroke(); x.beginPath(); x.moveTo(73, 73); x.lineTo(92, 92); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

let _dotTex = null;
function dotTexture() {
  if (_dotTex) return _dotTex;
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 15);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  _dotTex = new THREE.CanvasTexture(c);
  return _dotTex;
}

let _fogTex = null;
function fogTexture() {
  if (_fogTex) return _fogTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const px = 20 + Math.random() * 216, py = 20 + Math.random() * 24, r = 14 + Math.random() * 26;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 64);
  }
  _fogTex = new THREE.CanvasTexture(c); _fogTex.colorSpace = THREE.SRGBColorSpace;
  return _fogTex;
}
