/* The 3D world: sky, terrain, water, instanced props from the Blender models, landmarks, clouds, rings, thermals, the bird and the chase camera.
 * Nothing here decides gameplay; main.js feeds it the state. Everything per-frame reuses scratch objects (no allocations). */
import * as THREE from './three.js';
import { terrainH, groundY, WATER_Y, WORLD_R } from './core/terrain.js';
import { THERMAL_R } from './core/thermals.js';
import { AHEAD } from './core/course.js';
import { clamp, clamp01, mulberry32 } from './core/util.js';
import { mats } from './models.js';

export const SKIES = [
  { name: 'Pomeriggio', top: [0.26, 0.5, 0.88], mid: [0.98, 0.82, 0.62], low: [1.0, 0.72, 0.5], fog: 0xf6c9a0, sun: [-0.5, 0.45, 0.62], sunCol: 0xfff0c8, hemiSky: 0xcfe2ff, hemiGround: 0xa87a58, hemi: 1.25, dir: 1.0 },
  { name: 'Alba', top: [0.4, 0.46, 0.82], mid: [1.0, 0.76, 0.74], low: [1.0, 0.84, 0.64], fog: 0xf2c8b8, sun: [0.55, 0.3, 0.7], sunCol: 0xffe0b8, hemiSky: 0xe0d4ff, hemiGround: 0xb08068, hemi: 1.2, dir: 0.95 },
  { name: 'Tramonto', top: [0.28, 0.34, 0.7], mid: [0.98, 0.58, 0.48], low: [1.0, 0.6, 0.34], fog: 0xeaa684, sun: [-0.62, 0.22, 0.62], sunCol: 0xffbe84, hemiSky: 0xc4b8f0, hemiGround: 0x9a6450, hemi: 1.2, dir: 1.05 },
];

const POOL = AHEAD + 3;

function glowTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class World {
  constructor(canvas, models, { reduceMotion = false, lowPower = false } = {}) {
    this.models = models; this.reduceMotion = reduceMotion; this.lowPower = lowPower;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, powerPreference: 'high-performance' });
    this.dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2);
    this.renderer.setPixelRatio(this.dpr);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.5, 3300);
    this.baseFov = 62; this.fov = 62;
    this.camPos = new THREE.Vector3(0, 100, -16);
    this._v = new THREE.Vector3(); this._look = new THREE.Vector3(); this._want = new THREE.Vector3();
    this.t = 0; this.skyIdx = 0;
    this.rng = mulberry32(2024);

    this.scene.fog = new THREE.Fog(0xf6c9a0, 520, 1350);
    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x9a6a4a, 0.95); this.scene.add(this.hemi);
    this.sunLight = new THREE.DirectionalLight(0xffe2a8, 1.15); this.scene.add(this.sunLight);

    this.buildSky();
    this.buildTerrain();
    this.buildWater();
    this.buildProps();
    this.buildLandmarks();
    this.buildClouds();
    this.buildRings();
    this.buildThermals();
    this.buildBird();
    this.setSky(0);
  }

  /* ---------------- sky ---------------- */
  buildSky() {
    this.sky = new THREE.Group(); this.scene.add(this.sky);
    this.skyU = { top: { value: new THREE.Vector3() }, mid: { value: new THREE.Vector3() }, low: { value: new THREE.Vector3() } };
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 low;' +
        'void main(){ float h = normalize(vP).y; vec3 c = mix(mid, top, smoothstep(0.02, 0.6, h)); c = mix(low, c, smoothstep(-0.3, 0.06, h));' +
        // output is sRGB-ish already: no tone mapping in this renderer, so write the colour as is
        'gl_FragColor = vec4(c, 1.0); }',
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1700, 24, 14), mat); dome.renderOrder = -2; dome.frustumCulled = false; this.sky.add(dome);
    const tex = glowTexture();
    this.sunDisc = new THREE.Mesh(new THREE.CircleGeometry(38, 24), new THREE.MeshBasicMaterial({ color: 0xfff2c9, fog: false, depthWrite: false }));
    this.sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffcf8a, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.8 }));
    this.sunGlow.scale.set(420, 420, 1);
    this.sky.add(this.sunDisc, this.sunGlow);
    this.glowTex = tex;
  }

  setSky(i) {
    const s = SKIES[((i % SKIES.length) + SKIES.length) % SKIES.length];
    this.skyIdx = i; this.skyName = s.name;
    this.skyU.top.value.set(...s.top); this.skyU.mid.value.set(...s.mid); this.skyU.low.value.set(...s.low);
    this.scene.fog.color.setHex(s.fog);
    this.hemi.color.setHex(s.hemiSky); this.hemi.groundColor.setHex(s.hemiGround); this.hemi.intensity = s.hemi;
    this.sunLight.color.setHex(s.sunCol); this.sunLight.intensity = s.dir; this.sunLight.position.set(s.sun[0] * -400, s.sun[1] * 400, s.sun[2] * -400);
    this.sunLight.position.set(-s.sun[0] * 400, s.sun[1] * 400 + 80, -s.sun[2] * 400);
    const d = this._v.set(s.sun[0], s.sun[1], s.sun[2]).normalize().multiplyScalar(1500);
    this.sunDisc.position.copy(d); this.sunDisc.lookAt(0, 0, 0); this.sunGlow.position.copy(d);
    this.sunGlow.material.color.setHex(s.sunCol);
  }

  /* ---------------- terrain ---------------- */
  buildTerrain() {
    const SIZE = 2400, SEG = this.lowPower ? 96 : 120;
    const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
    const sand = new THREE.Color(0.8, 0.7, 0.52), grassA = new THREE.Color(0.42, 0.66, 0.3), grassB = new THREE.Color(0.3, 0.52, 0.26), dry = new THREE.Color(0.62, 0.62, 0.3);
    const rock = new THREE.Color(0.5, 0.47, 0.44), snow = new THREE.Color(0.9, 0.92, 0.96), c = new THREE.Color();
    const E = 7;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), h = terrainH(x, z);
      pos.setY(i, h);
      const hx = terrainH(x + E, z) - terrainH(x - E, z), hz = terrainH(x, z + E) - terrainH(x, z - E);
      const slope = Math.hypot(hx, hz) / (2 * E);
      // baked occlusion: hollows are darker, crests lighter
      const avg = (terrainH(x + 16, z) + terrainH(x - 16, z) + terrainH(x, z + 16) + terrainH(x, z - 16)) / 4;
      const ao = clamp(1 - (avg - h) * 0.045, 0.7, 1.12);
      const n = 0.94 + 0.06 * Math.sin(x * 0.31) * Math.cos(z * 0.27);
      if (h < WATER_Y + 0.9) c.copy(sand);
      else {
        c.copy(grassA).lerp(grassB, clamp01((h - 4) / 30)).lerp(dry, clamp01(Math.sin(x * 0.004 + z * 0.0031) * 0.5 + 0.1) * clamp01(1 - (h - 3) / 20) * 0.5);
        c.lerp(rock, clamp01((slope - 0.35) / 0.35)).lerp(rock, clamp01((h - 48) / 24));
        c.lerp(snow, clamp01((h - 78) / 24) * (1 - clamp01((slope - 0.8) / 0.5) * 0.5));
      }
      c.multiplyScalar(ao * n);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    this.terrain = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x1c2c0e }));
    this.scene.add(this.terrain);
  }

  buildWater() {
    const geo = new THREE.PlaneGeometry(2500, 2500, 36, 36); geo.rotateX(-Math.PI / 2);
    this.waterBase = geo.attributes.position.array.slice();
    this.water = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color: 0x4f9fd0, specular: 0xfff0d0, shininess: 55, transparent: true, opacity: 0.84, flatShading: true }));
    this.water.position.y = WATER_Y; this.scene.add(this.water);
  }

  /* ---------------- props ---------------- */
  instanced(name, count, accept) {
    const p = this.models.props[name]; if (!p) return null;
    const mesh = new THREE.InstancedMesh(p.geometry, mats.base, count);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), rng = this.rng;
    let n = 0, tries = 0;
    while (n < count && tries++ < count * 40) {
      const x = (rng() - 0.5) * 2200, z = (rng() - 0.5) * 2200, h = terrainH(x, z);
      const sc = accept(x, z, h, rng); if (!sc) continue;
      q.setFromAxisAngle(up, rng() * Math.PI * 2); s.set(sc, sc * (0.9 + rng() * 0.35), sc); pos.set(x, h - 0.3, z);
      m.compose(pos, q, s); mesh.setMatrixAt(n++, m);
    }
    mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.frustumCulled = false;
    this.scene.add(mesh); return mesh;
  }

  buildProps() {
    const lowPow = this.lowPower ? 0.7 : 1;
    const forest = (x, z) => Math.sin(x * 0.011 + 1) * Math.sin(z * 0.009 + 2) + 0.5 * Math.sin((x + z) * 0.02);
    this.instanced('pine', Math.round(320 * lowPow), (x, z, h, r) => (h > 12 && h < 62 && forest(x, z) > -0.1 ? 0.8 + r() * 0.9 : 0));
    this.instanced('tree_round', Math.round(240 * lowPow), (x, z, h, r) => (h > WATER_Y + 1.5 && h < 22 && forest(x, z) > 0.05 ? 0.8 + r() * 0.7 : 0));
    this.instanced('tree_autumn', Math.round(80 * lowPow), (x, z, h, r) => (h > 5 && h < 30 && forest(x, z) > 0.45 ? 0.8 + r() * 0.6 : 0));
    this.instanced('bush', Math.round(180 * lowPow), (x, z, h, r) => (h > WATER_Y + 1.2 && h < 40 && r() < 0.8 ? 0.7 + r() * 0.8 : 0));
    for (const n of ['rock_a', 'rock_b', 'rock_c']) this.instanced(n, Math.round(46 * lowPow), (x, z, h, r) => (h > WATER_Y + 0.6 ? 0.6 + r() * 1.6 : 0));
  }

  mesh(name, x, y, z, scale = 1) {
    const p = this.models.props[name]; if (!p) return null;
    const m = new THREE.Mesh(p.geometry, mats.base); m.position.set(x, y, z); m.scale.setScalar(scale); this.scene.add(m); return m;
  }

  buildLandmarks() {
    const rng = mulberry32(99), find = (test, tries = 3000) => {
      for (let i = 0; i < tries; i++) { const x = (rng() - 0.5) * 1900, z = (rng() - 0.5) * 1900, h = terrainH(x, z); if (test(x, z, h)) return [x, z, h]; }
      return null;
    };
    this.windmills = []; this.balloons = []; this.boats = [];
    for (let i = 0; i < 3; i++) {
      const f = find((x, z, h) => h > 14 && h < 40 && Math.abs(terrainH(x + 9, z) - h) < 4); if (!f) continue;
      const w = this.mesh('windmill', f[0], f[2] - 0.4, f[1], 1.8); if (!w) continue;
      w.rotation.y = rng() * 6.28;
      const bp = this.models.props.windmill_blades;
      if (bp) { const b = new THREE.Mesh(bp.geometry, mats.base); b.position.copy(bp.position); w.add(b); this.windmills.push(b); }
    }
    for (let i = 0; i < 2; i++) {      // lighthouses on the coast
      const f = find((x, z, h) => h > 3.4 && h < 9 && terrainH(x + 45, z) < WATER_Y && Math.abs(x) < 900 && Math.abs(z) < 900); if (!f) continue;
      const l = this.mesh('lighthouse', f[0], f[2] - 0.5, f[1], 2.4); if (l) l.rotation.y = rng() * 6.28;
    }
    for (let v = 0; v < 3; v++) {      // little villages on flat low ground
      const f = find((x, z, h) => h > 5 && h < 16 && Math.abs(terrainH(x + 14, z) - h) < 1.6 && Math.abs(terrainH(x, z + 14) - h) < 1.6); if (!f) continue;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + rng(), d = 8 + rng() * 10, x = f[0] + Math.cos(a) * d, z = f[1] + Math.sin(a) * d;
        const h = this.mesh('hut', x, terrainH(x, z) - 0.2, z, 1.3 + rng() * 0.4); if (h) h.rotation.y = a + Math.PI;
      }
    }
    for (let i = 0; i < 4; i++) {
      const x = (rng() - 0.5) * 1500, z = (rng() - 0.5) * 1500, b = this.mesh('balloon', x, 55 + rng() * 55, z, 2.2);
      if (b) { b.userData = { cx: x, cz: z, r: 40 + rng() * 80, a: rng() * 6.28, sp: 0.03 + rng() * 0.04, y: b.position.y }; this.balloons.push(b); }
    }
    for (let i = 0; i < 7; i++) {
      const f = find((x, z, h) => h < -3 && Math.abs(x) < 1000 && Math.abs(z) < 1000); if (!f) continue;
      const b = this.mesh('sailboat', f[0], WATER_Y, f[1], 2); if (b) { b.rotation.y = rng() * 6.28; b.userData = { ph: rng() * 6.28 }; this.boats.push(b); }
    }
  }

  buildClouds() {
    this.clouds = []; const names = ['cloud_a', 'cloud_b', 'cloud_c'], rng = mulberry32(5), n = this.lowPower ? 10 : 15;
    const cmat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a2630, fog: true });
    for (let i = 0; i < n; i++) {
      const p = this.models.props[names[i % 3]]; if (!p) continue;
      const m = new THREE.Mesh(p.geometry, cmat);
      m.position.set((rng() - 0.5) * 2000, 105 + rng() * 85, (rng() - 0.5) * 2000); m.scale.setScalar(0.9 + rng() * 1.1); m.rotation.y = rng() * 6.28;
      m.userData.speed = 2 + rng() * 3; this.scene.add(m); this.clouds.push(m);
    }
  }

  /* ---------------- rings and thermals ---------------- */
  buildRings() {
    this.ringMeshes = []; const p = this.models.props.ring;
    for (let i = 0; i < POOL; i++) {
      const m = new THREE.Mesh(p.geometry, mats.glow); m.rotation.order = 'YXZ'; m.visible = false; m.frustumCulled = false;
      this.scene.add(m); this.ringMeshes.push(m);
    }
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: 0xffd060, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
    this.halo.visible = false; this.scene.add(this.halo);
  }

  syncRings(course, t) {
    for (let i = 0; i < POOL; i++) this.ringMeshes[i].visible = false;
    this.halo.visible = false;
    for (let k = course.next; k < course.next + AHEAD && k < course.pts.length; k++) {
      const r = course.pts[k]; if (r.got || r.gone) continue;
      const m = this.ringMeshes[k % POOL], tgt = k === course.next;
      m.visible = true; m.position.set(r.x, r.y, r.z);
      m.rotation.y = r.heading; m.rotation.z = t * (tgt ? 1.6 : 0.8);
      const pulse = tgt && !this.reduceMotion ? 1 + 0.05 * Math.sin(t * 7) : 1;
      m.scale.setScalar(r.scale * pulse); m.material = tgt ? mats.glow : mats.glowDim;
      if (tgt) { this.halo.visible = true; this.halo.position.set(r.x, r.y, r.z); this.halo.scale.setScalar(11 * r.scale); }
    }
  }

  buildThermals() {
    this.thermalMeshes = [];
    this.thermalMat = new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  }
  setThermals(list) {
    for (const m of this.thermalMeshes) this.scene.remove(m);
    this.thermalMeshes.length = 0;
    for (const t of list) {
      const h = t.top - t.base, g = new THREE.CylinderGeometry(THERMAL_R * 0.55, THERMAL_R, h, 18, 1, true);
      const m = new THREE.Mesh(g, this.thermalMat); m.position.set(t.x, t.base + h / 2, t.z); m.frustumCulled = false; this.scene.add(m); this.thermalMeshes.push(m);
    }
  }

  /* ---------------- bird, shadow ---------------- */
  buildBird() {
    this.bird = this.models.bird; this.bird.group.rotation.order = 'YXZ'; this.scene.add(this.bird.group);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false }));
    this.shadow.renderOrder = 1; this.scene.add(this.shadow);
  }

  placeBird(b, c, exhausted) {
    const g = this.bird.group;
    g.position.set(b.x, b.y, b.z); g.rotation.y = b.yaw; g.rotation.x = -b.pitch; g.rotation.z = -b.roll;
    const amp = c.dive ? 0.12 : exhausted ? 0.25 : 0.45 + Math.max(0, c.climb) * 0.55;
    const w = Math.sin(b.flap) * amp;
    this.bird.wingL.rotation.z = -w; this.bird.wingR.rotation.z = w;
    if (this.bird.source === 'glb' && this.bird.tail) this.bird.tail.rotation.x = Math.sin(b.flap * 0.5) * 0.1 - b.pitch * 0.2;
    const gy = groundY(b.x, b.z), alt = Math.max(0, b.y - gy), s = 3 + alt * 0.06;
    this.shadow.position.set(b.x, gy + 0.35, b.z); this.shadow.scale.set(s, 1, s);
    this.shadow.material.opacity = clamp(1 - alt / 150, 0.18, 1);
  }

  /* ---------------- camera ---------------- */
  updateCamera(b, c, dt, shake = 0) {
    const sy = Math.sin(b.yaw), cy = Math.cos(b.yaw), dive = c.dive ? 1 : 0;
    const back = 11 + dive * 2.5, w = this._want;
    w.set(b.x - sy * back, b.y + 4.4 - dive * 0.8, b.z - cy * back);
    const gy = groundY(w.x, w.z); if (w.y < gy + 2.5) w.y = gy + 2.5;
    this.camPos.lerp(w, 1 - Math.exp(-(dive ? 6 : 4.5) * dt));
    const cam = this.camera; cam.position.copy(this.camPos);
    if (shake > 0) cam.position.set(this.camPos.x + (Math.random() - 0.5) * shake, this.camPos.y + (Math.random() - 0.5) * shake, this.camPos.z + (Math.random() - 0.5) * shake);
    this._look.set(b.x + sy * 6, b.y + 1.4, b.z + cy * 6); cam.lookAt(this._look);
    cam.rotateZ(b.roll * (this.reduceMotion ? 0.05 : 0.16));
    const wantFov = this.baseFov + (this.reduceMotion ? 0 : dive * 9 + clamp((b.speed - 18) * 0.15, 0, 3));
    this.fov += (wantFov - this.fov) * Math.min(1, 5 * dt);
    if (Math.abs(cam.fov - this.fov) > 0.02) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    this.sky.position.copy(cam.position);
  }

  snapCamera(b) { this.camPos.set(b.x - Math.sin(b.yaw) * 11, b.y + 4.4, b.z - Math.cos(b.yaw) * 11); }

  /** Where the target ring is on screen: fills out {x, y (-1..1), behind}. */
  project(x, y, z, out) {
    const v = this._v.set(x, y, z).project(this.camera);
    out.behind = v.z > 1; out.x = out.behind ? -v.x : v.x; out.y = out.behind ? -v.y : v.y; return out;
  }

  /* ---------------- ambient motion ---------------- */
  updateAmbient(dt, t, nearWater) {
    this.t = t;
    for (const c of this.clouds) { c.position.x += c.userData.speed * dt; if (c.position.x > 1200) c.position.x = -1200; }
    for (const b of this.windmills) b.rotation.z += dt * 0.7;
    for (const b of this.balloons) { const u = b.userData; u.a += u.sp * dt; b.position.set(u.cx + Math.cos(u.a) * u.r, u.y + Math.sin(t * 0.4 + u.a) * 2, u.cz + Math.sin(u.a) * u.r); b.rotation.y = -u.a; }
    for (const b of this.boats) { b.position.y = WATER_Y + Math.sin(t * 1.2 + b.userData.ph) * 0.12; b.rotation.z = Math.sin(t * 0.9 + b.userData.ph) * 0.04; }
    if (nearWater && !this.reduceMotion && (this._wf = (this._wf || 0) + 1) % 3 === 0) {
      const a = this.water.geometry.attributes.position, base = this.waterBase;
      for (let i = 0; i < a.count; i++) { const x = base[i * 3], z = base[i * 3 + 2]; a.array[i * 3 + 1] = Math.sin(x * 0.012 + t * 1.1) * 0.35 + Math.cos(z * 0.015 + t * 0.9) * 0.3; }
      a.needsUpdate = true;
    }
  }

  setSize(w, h) { this.renderer.setSize(w, h, false); this.camera.aspect = w / Math.max(1, h); this.camera.updateProjectionMatrix(); }
  setPixelRatio(r) { this.dpr = r; this.renderer.setPixelRatio(r); }
  render() { this.renderer.render(this.scene, this.camera); }
}
