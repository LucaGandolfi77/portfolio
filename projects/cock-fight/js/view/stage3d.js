/* The 3D ring: renderer, camera, arena, two roosters, telegraph rings and slapstick FX.
   It only reads the fight state; it never changes it. */
import * as THREE from '../../../../games/_vendor/three.module.js';
import { buildProcRooster, poseProc } from './rooster-proc.js';
import { viewPose } from './poses.js';
import { telegraph } from '../sim/fight.js';

const KIND_COLOR = { light: 0xffd23c, heavy: 0xff3b3b, special: 0xb36bff, unblockable: 0xff3bd0, taunt: 0x5ad1ff };

function canvasTexture(draw, w = 64, h = 64) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const starTex = () => canvasTexture((g, w) => {
  g.fillStyle = '#fff6a0'; g.strokeStyle = '#ff9f1c'; g.lineWidth = 4; g.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? w * 0.2 : w * 0.46, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); }
  g.closePath(); g.fill(); g.stroke();
});
const featherTex = () => canvasTexture((g, w, h) => {
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.18, h * 0.46, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w / 2, h - 2); g.stroke();
});

export class Stage3D {
  constructor(canvas, { quality = 'auto', reducedMotion = false } = {}) {
    this.canvas = canvas; this.reducedMotion = reducedMotion;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
    if (!renderer.getContext()) throw new Error('no webgl');
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = quality !== 'low';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer = renderer;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, quality === 'low' ? 1 : quality === 'high' ? 2 : 1.6);
    renderer.setPixelRatio(this.pixelRatio);
    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color('#ffb38a');
    scene.fog = new THREE.Fog('#ffb38a', 9, 22);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
    this.camBase = new THREE.Vector3(0, 1.25, 4.6);
    this.lookAt = new THREE.Vector3(0, 0.55, 0);
    this.hemi = new THREE.HemisphereLight(0xfff1dd, 0x7a4a3a, 1.4); scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xfff0d0, 2.2);
    sun.position.set(2.5, 5, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 15 });
    scene.add(sun);
    this.arena = new THREE.Group(); scene.add(this.arena);
    this.buildProcArena();
    this.buildCrowd();
    this.fighters = [null, null];
    this.trauma = 0; this.time = 0; this.zoom = 0;
    this.starTex = starTex(); this.featherTex = featherTex();
    this.particles = [];
    this.rings = [0, 1].map(() => this.makeRing());
    this.glows = [0, 1].map(() => this.makeGlow());
    this.dizzy = [0, 1].map(() => this.makeDizzy());
    this.readSide = 1;
  }

  buildProcArena() {
    const A = this.arena;
    const mat = (c) => new THREE.MeshToonMaterial({ color: c });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.45, 0.28, 32), mat('#b5793f')); ring.position.y = -0.14; ring.receiveShadow = true; A.add(ring);
    const matTop = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.02, 32), mat('#f2d27a')); matTop.position.y = 0.005; matTop.receiveShadow = true; A.add(matTop);
    const circle = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 40), new THREE.MeshBasicMaterial({ color: '#e8542f' })); circle.rotation.x = -Math.PI / 2; circle.position.y = 0.02; A.add(circle);
    // posts and ropes (back half only, so the camera sees through the front)
    const postM = mat('#3a2a6a'), ropeM = mat('#ff5d8f');
    const posts = [[-2.0, -1.1], [2.0, -1.1], [-2.0, 1.1], [2.0, 1.1]];
    for (const [x, z] of posts) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 8), postM); p.position.set(x, 0.55, z); A.add(p); }
    for (const h of [0.45, 0.75]) {
      const back = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 4, 6), ropeM); back.rotation.z = Math.PI / 2; back.position.set(0, h, -1.1); A.add(back);
      for (const x of [-2, 2]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.2, 6), ropeM); s.rotation.x = Math.PI / 2; s.position.set(x, h, 0); A.add(s); }
    }
    // barn wall and banner
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(16, 5), mat('#a8402c')); wall.position.set(0, 2.2, -4.5); A.add(wall);
    for (let i = -7; i <= 7; i++) { const plank = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 5), mat('#7a2a1c')); plank.position.set(i, 2.2, -4.49); A.add(plank); }
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.7), new THREE.MeshBasicMaterial({ map: canvasTexture((g, w, h) => {
      g.fillStyle = '#ffd23c'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a2a6a'; g.font = 'bold 54px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('★ COPPA DELL’ALBA ★', w / 2, h / 2 + 4);
    }, 512, 86) }));
    banner.position.set(0, 2.6, -4.4); A.add(banner);
    for (let r = 0; r < 3; r++) { const b = new THREE.Mesh(new THREE.BoxGeometry(12, 0.12, 0.4), mat('#6a4a2a')); b.position.set(0, 0.17 + r * 0.42, -3.0 - r * 0.45); A.add(b); }
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), mat('#c9a35a')); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.28; A.add(ground);
  }

  buildCrowd() {
    // crowd of chicks on bleachers
    const chickGeo = new THREE.SphereGeometry(0.16, 8, 6);
    const crowd = new THREE.InstancedMesh(chickGeo, new THREE.MeshToonMaterial({ color: '#ffe066' }), 60);
    const m = new THREE.Matrix4(); this.crowdBase = [];
    for (let i = 0; i < 60; i++) {
      const row = Math.floor(i / 20), x = -5.4 + (i % 20) * 0.57 + (row % 2) * 0.28, y = 0.35 + row * 0.42, z = -3.0 - row * 0.45;
      this.crowdBase.push([x, y, z, Math.random() * 6]); m.setPosition(x, y, z); crowd.setMatrixAt(i, m);
      crowd.setColorAt(i, new THREE.Color().setHSL(0.12 + Math.random() * 0.05, 0.9, 0.55 + Math.random() * 0.15));
    }
    this.crowd = crowd; this.scene.add(crowd);
  }

  /** Replace the procedural arena with a loaded one (Blender GLB) and set the venue's light. */
  setArena(obj, theme = {}) {
    this.scene.remove(this.arena); this.arena = obj; this.scene.add(obj);
    obj.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
    this.setTheme(theme);
  }
  setTheme({ sky = '#ffb38a', hemi = 1.4, sun = 2.2, sunColor = 0xfff0d0 } = {}) {
    this.scene.background.set(sky); this.scene.fog.color.set(sky);
    this.hemi.intensity = hemi; this.sun.intensity = sun; this.sun.color.set(sunColor);
  }

  makeRing() {
    const g = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false }));
    const target = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.25, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthTest: false }));
    outer.renderOrder = target.renderOrder = 10;
    g.add(outer, target); g.visible = false; this.scene.add(g);
    return { g, outer, target };
  }
  makeGlow() {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.55, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.03; this.scene.add(m); return m;
  }
  makeDizzy() {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.starTex || (this.starTex = starTex()), depthTest: false })); s.scale.setScalar(0.14); g.add(s); }
    g.visible = false; this.scene.add(g); return g;
  }

  /** Attach a rooster view: { object, update(pose, dt, time) } or a procedural one. */
  setFighter(side, view) {
    const old = this.fighters[side]; if (old) this.scene.remove(old.object);
    view.object.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.scene.add(view.object); this.fighters[side] = view;
  }
  procFighter(def) {
    const r = buildProcRooster(def); r.special = def.special;
    return { object: r.object, kind: 'proc', update: (pose, dt, time) => poseProc(r, { ...pose, time }) };
  }

  resize(w, h) {
    this.renderer.setSize(w, h, false);
    const cam = this.camera; cam.aspect = w / h;
    // keep the whole ring width (±1.55 m) in view whatever the aspect: widen the vertical FOV in portrait
    const dist = 5.2, halfW = 1.6;
    cam.fov = Math.min(72, Math.max(30, 2 * Math.atan(halfW / (dist * cam.aspect)) * 180 / Math.PI));
    this.camBase.set(0, 1.3 + (cam.fov - 38) * 0.008, dist);
    this.lookAt.set(0, 0.78 + (cam.fov - 38) * 0.012, 0);
    cam.updateProjectionMatrix();
  }

  /** Automatic quality: 'high' | 'medium' | 'low'. Lower levels drop resolution and shadows. */
  setQuality(level) {
    if (this.quality === level) return; this.quality = level;
    const dpr = window.devicePixelRatio || 1;
    this.pixelRatio = level === 'low' ? 1 : level === 'medium' ? Math.min(dpr, 1.5) : Math.min(dpr, 2);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.shadowMap.enabled = level !== 'low';
    this.sun.castShadow = level !== 'low';
    const c = this.renderer.domElement; this.resize(c.clientWidth || 1, c.clientHeight || 1);
  }

  shake(amount) { if (!this.reducedMotion) this.trauma = Math.min(1, this.trauma + amount); }

  burst(x, y, color, { stars = 4, feathers = 6 } = {}) {
    const z = 0.2;
    for (let i = 0; i < stars + feathers; i++) {
      const isStar = i < stars;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: isStar ? this.starTex : this.featherTex, color: isStar ? 0xffffff : color, transparent: true, depthWrite: false }));
      s.scale.setScalar(isStar ? 0.18 : 0.12);
      s.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2, sp = isStar ? 1.8 + Math.random() : 0.8 + Math.random() * 0.8;
      this.scene.add(s);
      this.particles.push({ s, vx: Math.cos(a) * sp, vy: Math.abs(Math.sin(a)) * sp + (isStar ? 0.6 : 0.2), vz: (Math.random() - 0.5) * 1.2, life: isStar ? 0.5 : 1.4, max: isStar ? 0.5 : 1.4, star: isStar, rot: (Math.random() - 0.5) * 8 });
    }
    if (this.particles.length > 120) for (const p of this.particles.splice(0, this.particles.length - 120)) this.scene.remove(p.s);
  }

  /** Handle simulation events for visual feedback. */
  onEvents(events, f) {
    for (const e of events) {
      const tgt = e.target != null ? f.fighters[e.target] : null;
      if (e.type === 'hit') {
        const hx = tgt.x * 0.9, col = new THREE.Color(tgt.def.colors.body);
        this.burst(hx, 0.85 * tgt.def.size, col, { stars: e.big ? 6 : 3, feathers: e.big ? 10 : 4 });
        this.shake(e.big ? 0.55 : 0.22);
      } else if (e.type === 'block') { this.burst(f.fighters[e.side].x * 0.9, 0.8, new THREE.Color('#ffffff'), { stars: 2, feathers: 0 }); this.shake(0.08); }
      else if (e.type === 'counter') { this.shake(0.3); this.zoom = 1; }
      else if (e.type === 'ko') { this.shake(0.8); this.zoom = 1.6; const F = f.fighters[e.side]; this.burst(F.x, 0.7, new THREE.Color(F.def.colors.body), { stars: 8, feathers: 22 }); }
      else if (e.type === 'guardbreak') this.shake(0.4);
    }
  }

  update(f, dt) {
    this.time += dt;
    for (let s = 0; s < 2; s++) {
      const F = f.fighters[s], view = this.fighters[s]; if (!view) continue;
      const pose = viewPose(F, f);
      const o = view.object;
      o.position.x = F.x + (F.behind ? (s ? -1.1 : 1.1) : 0);
      o.position.z = 0;
      const face = (F.behind ? -1 : 1) * (s ? -1 : 1);
      o.rotation.y = face > 0 ? 0 : Math.PI;
      view.update(pose, dt, this.time, F);
      // telegraph ring on the fighter the player has to read
      const R = this.rings[s], tel = telegraph(F);
      const showRing = tel && tel.kind !== 'taunt' && (s === this.readSide || this.readSide === 'both');
      R.g.visible = !!showRing;
      if (showRing) {
        const k = Math.max(0, tel.left / tel.total);
        const opp = f.fighters[1 - s];
        const inPerfect = tel.left <= opp.perfect && tel.kind !== 'light';
        R.g.position.set(F.x * 0.6 + opp.x * 0.4, 1.05 * F.def.size + 0.25, 0.4);
        R.g.quaternion.copy(this.camera.quaternion);
        const sc = 0.25 + k * 0.6; R.outer.scale.setScalar(sc);
        R.outer.material.color.set(inPerfect ? 0xffffff : KIND_COLOR[tel.kind]);
        R.outer.material.opacity = 0.95;
        R.target.material.color.set(KIND_COLOR[tel.kind]);
      }
      const G = this.glows[s];
      G.position.x = o.position.x;
      const glowColor = tel ? KIND_COLOR[tel.kind] : F.counter > 0 ? 0x7cff6b : pose.glow ? 0x9fe8ff : null;
      G.material.opacity += ((glowColor ? 0.55 : 0) - G.material.opacity) * Math.min(1, dt * 12);
      if (glowColor) G.material.color.set(glowColor);
      const D = this.dizzy[s];
      D.visible = pose.anim === 'dizzy' || (pose.anim === 'ko' && pose.p > 0.5);
      if (D.visible) D.children.forEach((c, i) => { const a = this.time * 5 + i * 2.1; c.position.set(o.position.x + Math.cos(a) * 0.22, (pose.anim === 'ko' ? 0.35 : 1.05 * F.def.size) + Math.sin(a * 2) * 0.03, Math.sin(a) * 0.22); });
    }
    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]; p.life -= dt;
      if (p.life <= 0) { this.scene.remove(p.s); p.s.material.dispose(); this.particles.splice(i, 1); continue; }
      if (p.star) { p.vy -= 6 * dt; } else { p.vy = Math.max(-0.45, p.vy - 2.5 * dt); p.vx *= 0.97; p.s.material.rotation += p.rot * dt; }
      p.s.position.x += p.vx * dt; p.s.position.y = Math.max(0.03, p.s.position.y + p.vy * dt); p.s.position.z += p.vz * dt;
      p.s.material.opacity = Math.min(1, p.life / p.max * 2);
    }
    // crowd bob, faster when something big happens
    if (this.crowd) {
      const m = new THREE.Matrix4(), hype = 1 + this.trauma * 4;
      this.crowdBase.forEach(([x, y, z, ph], i) => { m.setPosition(x, y + Math.abs(Math.sin(this.time * 4 * hype + ph)) * 0.08 * hype, z); this.crowd.setMatrixAt(i, m); });
      this.crowd.instanceMatrix.needsUpdate = true;
    }
    // camera: centre on the fighters, shake by trauma, push in on counters and KOs
    const mid = (f.fighters[0].x + f.fighters[1].x) / 2;
    this.zoom = Math.max(0, this.zoom - dt * 1.2);
    const z = this.reducedMotion ? 0 : Math.min(1, this.zoom);
    const cam = this.camera, sh = this.trauma * this.trauma;
    cam.position.set(this.camBase.x + mid * 0.5 + (Math.random() - 0.5) * 0.25 * sh, this.camBase.y - z * 0.25 + (Math.random() - 0.5) * 0.2 * sh, this.camBase.z - z * 1.1);
    cam.lookAt(this.lookAt.x + mid * 0.5, this.lookAt.y, this.lookAt.z);
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
  }

  render() { this.renderer.render(this.scene, this.camera); }
  info() { const i = this.renderer.info.render; return { calls: i.calls, triangles: i.triangles }; }
  dispose() { this.renderer.dispose(); }
}
