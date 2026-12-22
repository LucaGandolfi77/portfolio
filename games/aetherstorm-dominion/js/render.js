// Three.js view of the simulation. Reads world state; never changes it.
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import { RULES, ENEMIES } from './data.js';
import { linkRange, canPlace } from './sim.js';

const MODEL_NAMES = ['island', 'rock', 'beacon', 'pylon', 'veil', 'insulated', 'leaper', 'leech', 'gemmule', 'spore', 'mist', 'bell', 'serpent_head', 'serpent_seg', 'silencer'];

// Sky moods per island: [zenith, horizon, cloud sea, fog, accent]
const MOODS = [
  [0x1b1638, 0x9a5a7a, 0x3a3560, 0x3b2d55, 0xffc27a],
  [0x101a33, 0x5f6f9a, 0x2c3c63, 0x24304f, 0xa8d8ff],
  [0x0b1d24, 0x2f7a7a, 0x1d4650, 0x173640, 0x7cf0d0],
  [0x07081a, 0x3a2a6a, 0x1a1840, 0x141232, 0xc9a2ff],
];

const ENEMY_TINT = {
  veil: 0xc8cbe0, insulated: 0xf0e6d0, leaper: 0xd0b8e8, leech: 0xb8f0ff, gemmule: 0xe0c8ff,
  spore: 0xe0c8ff, mist: 0x9aa6c0, bell: 0xffb080, serpent: 0x90c8ff, silencer: 0xffffff,
};

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const _tmp = new THREE.Vector3(), _side = new THREE.Vector3(), _view = new THREE.Vector3();
const _va = new THREE.Vector3(), _vb = new THREE.Vector3();
const C = {
  calm: new THREE.Color(0xffb070), mist: new THREE.Color(0x8890a8), over: new THREE.Color(0xffd27a),
  wire: new THREE.Color(0x7fe8ff), dart: new THREE.Color(0xd0a0ff), sky: new THREE.Color(0xfff2c0),
};
// show a fraction of a RingGeometry(…, 32 segments) without rebuilding it
function setArc(mesh, f) { mesh.geometry.setDrawRange(0, 6 * Math.max(1, Math.ceil(32 * Math.min(1, f)))); }

class Bolt {
  // A jagged camera-facing ribbon from a to b, two layers: core and glow.
  constructor(scene, segs = 12) {
    this.segs = segs;
    this.core = this.makeLayer(scene, 1.0);
    this.glow = this.makeLayer(scene, 0.32);
    this.pts = Array.from({ length: segs + 1 }, () => new THREE.Vector3());
  }
  makeLayer(scene, opacity) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array((this.segs + 1) * 2 * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const idx = [];
    for (let i = 0; i < this.segs; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    scene.add(mesh);
    return mesh;
  }
  set(a, b, jitter, camPos, coreW, glowW, color, rnd) {
    const n = this.segs;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const env = Math.sin(t * Math.PI);
      this.pts[i].set(a.x + dx * t + (rnd() - 0.5) * jitter * env, a.y + dy * t + (rnd() - 0.5) * jitter * env, a.z + dz * t + (rnd() - 0.5) * jitter * env);
    }
    this.fill(this.core, coreW, camPos);
    this.fill(this.glow, glowW, camPos);
    this.core.material.color.set(0xffffff).lerp(color, 0.35);
    this.glow.material.color.copy(color);
    this.core.visible = this.glow.visible = true;
  }
  fill(mesh, width, camPos) {
    const pos = mesh.geometry.attributes.position.array;
    const tmp = _tmp, side = _side, view = _view;
    for (let i = 0; i <= this.segs; i++) {
      const p = this.pts[i];
      const q = this.pts[Math.min(this.segs, i + 1)], o = this.pts[Math.max(0, i - 1)];
      tmp.subVectors(q, o);
      view.subVectors(camPos, p);
      side.crossVectors(tmp, view).normalize().multiplyScalar(width / 2);
      pos[i * 6] = p.x + side.x; pos[i * 6 + 1] = p.y + side.y; pos[i * 6 + 2] = p.z + side.z;
      pos[i * 6 + 3] = p.x - side.x; pos[i * 6 + 4] = p.y - side.y; pos[i * 6 + 5] = p.z - side.z;
    }
    mesh.geometry.attributes.position.needsUpdate = true;
  }
  hide() { this.core.visible = this.glow.visible = false; }
  setOpacity(k) { this.core.material.opacity = k; this.glow.material.opacity = 0.32 * k; }
}

class Particles {
  constructor(scene, max, tex) {
    this.max = max;
    this.n = 0;
    this.p = new Float32Array(max * 3);
    this.v = new Float32Array(max * 3);
    this.c = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.age = new Float32Array(max);
    this.size = new Float32Array(max);
    this.grav = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(new Float32Array(max * 3), 3);
    this.colAttr = new THREE.BufferAttribute(new Float32Array(max * 3), 3);
    this.sizeAttr = new THREE.BufferAttribute(new Float32Array(max), 1);
    g.setAttribute('position', this.posAttr);
    g.setAttribute('color', this.colAttr);
    g.setAttribute('size', this.sizeAttr);
    const m = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, scale: { value: 300 } },
      vertexShader: `attribute float size; varying vec3 vColor; uniform float scale;
        void main(){ vColor = color; vec4 mv = modelViewMatrix * vec4(position,1.0);
        gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec3 vColor;
        void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vColor * t.a, t.a); }`,
      vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    scene.add(this.points);
  }
  emit(x, y, z, count, color, speed = 3, life = 0.6, size = 0.35, grav = -4, up = 1) {
    const col = new THREE.Color(color);
    for (let k = 0; k < count; k++) {
      let i = this.n;
      if (i >= this.max) { i = Math.floor(Math.random() * this.max); } else this.n++;
      const a = Math.random() * Math.PI * 2, e = Math.random() * up;
      const s = speed * (0.4 + Math.random() * 0.6);
      this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
      this.v[i * 3] = Math.cos(a) * s; this.v[i * 3 + 1] = e * s; this.v[i * 3 + 2] = Math.sin(a) * s;
      this.c[i * 3] = col.r; this.c[i * 3 + 1] = col.g; this.c[i * 3 + 2] = col.b;
      this.life[i] = life * (0.6 + Math.random() * 0.6); this.age[i] = 0; this.size[i] = size; this.grav[i] = grav;
    }
  }
  update(dt) {
    let j = 0;
    const P = this.posAttr.array, C = this.colAttr.array, S = this.sizeAttr.array;
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) continue;
      if (j !== i) {
        for (let k = 0; k < 3; k++) { this.p[j * 3 + k] = this.p[i * 3 + k]; this.v[j * 3 + k] = this.v[i * 3 + k]; this.c[j * 3 + k] = this.c[i * 3 + k]; }
        this.life[j] = this.life[i]; this.age[j] = this.age[i]; this.size[j] = this.size[i]; this.grav[j] = this.grav[i];
      }
      this.v[j * 3 + 1] += this.grav[j] * dt;
      for (let k = 0; k < 3; k++) this.p[j * 3 + k] += this.v[j * 3 + k] * dt;
      const f = 1 - this.age[j] / this.life[j];
      P[j * 3] = this.p[j * 3]; P[j * 3 + 1] = this.p[j * 3 + 1]; P[j * 3 + 2] = this.p[j * 3 + 2];
      C[j * 3] = this.c[j * 3] * f; C[j * 3 + 1] = this.c[j * 3 + 1] * f; C[j * 3 + 2] = this.c[j * 3 + 2] * f;
      S[j] = this.size[j] * (0.5 + f * 0.5);
      j++;
    }
    this.n = j;
    this.points.geometry.setDrawRange(0, j);
    this.posAttr.needsUpdate = this.colAttr.needsUpdate = this.sizeAttr.needsUpdate = true;
  }
}

export class View {
  constructor(container, opts = {}) {
    this.container = container;
    this.quality = opts.quality || 'medium';
    this.reduced = !!opts.reducedMotion;
    this.renderer = new THREE.WebGLRenderer({ antialias: this.quality !== 'low', powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = this.quality === 'high';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);
    this.canvas = this.renderer.domElement;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 400);
    this.ray = new THREE.Raycaster();
    this.ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.models = {};
    this.glowTex = glowTexture();
    this.time = 0;
    this.trauma = 0;
    this.flash = 0;
    this.rnd = Math.random;
    this.enemyObjs = new Map();
    this.dying = [];
    this.rings = [];
    this.skyBolts = [];
    this.drag = null;
    this.aim = null;
    this.camTarget = new THREE.Vector3(0, 0, 0.4);
    this.buildStatic();
    this.resize();
  }

  async load(base = './models/') {
    const loader = new GLTFLoader();
    await Promise.all(MODEL_NAMES.map((n) => new Promise((res) => {
      loader.load(base + n + '.glb', (g) => {
        g.scene.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = n !== 'island'; o.receiveShadow = n === 'island';
          // no environment map here: keep metals readable instead of black
          const m = o.material;
          if (m && m.metalness !== undefined) { m.metalness = Math.min(m.metalness, 0.3); m.roughness = Math.max(m.roughness, 0.45); }
        });
        this.models[n] = g.scene; res();
      }, undefined, () => res());
    })));
    this.installModels();
  }

  model(name, fallbackColor = 0x888899, r = 0.4) {
    if (this.models[name]) return this.models[name].clone(true);
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ color: fallbackColor, flatShading: true }));
    m.position.y = r;
    const g = new THREE.Group(); g.add(m); return g;
  }

  buildStatic() {
    const s = this.scene;
    // sky dome with gradient
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, time: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform float time; varying vec3 vP;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
        void main(){ float k = smoothstep(-0.15, 0.7, vP.y); vec3 c = mix(bottom, top, k);
          vec3 q = floor(vP * 180.0); float st = step(0.9965, h(q)) * smoothstep(0.1, 0.5, vP.y);
          c += st * (0.6 + 0.4 * sin(time * 2.0 + h(q) * 40.0));
          gl_FragColor = vec4(c, 1.0); }`,
    });
    s.add(new THREE.Mesh(new THREE.SphereGeometry(220, 24, 16), this.skyMat));
    // cloud sea
    this.cloudMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { time: { value: 0 }, col: { value: new THREE.Color() }, fogc: { value: new THREE.Color() } },
      vertexShader: 'varying vec2 vU; varying float vD; void main(){ vU = position.xy; vec4 mv = modelViewMatrix * vec4(position,1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform float time; uniform vec3 col; uniform vec3 fogc; varying vec2 vU; varying float vD;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<4;i++){ v+=a*noise(p); p*=2.03; a*=0.5; } return v; }
        void main(){ vec2 p = vU * 0.045 + vec2(time*0.01, time*0.006); float n = fbm(p) * 0.7 + fbm(p*2.7 - time*0.02) * 0.3;
          vec3 c = mix(col * 0.55, col * 1.35, smoothstep(0.35, 0.75, n));
          float f = smoothstep(30.0, 160.0, vD); gl_FragColor = vec4(mix(c, fogc, f), 1.0); }`,
    });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), this.cloudMat);
    sea.rotation.x = -Math.PI / 2; sea.position.y = -11;
    s.add(sea);

    this.hemi = new THREE.HemisphereLight(0xb8b0ff, 0x2a3a40, 0.9);
    s.add(this.hemi);
    this.moon = new THREE.DirectionalLight(0xdfe6ff, 1.4);
    this.moon.position.set(-8, 18, 10);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(1024, 1024);
    this.moon.shadow.bias = -0.0015;
    this.moon.shadow.normalBias = 0.06;
    Object.assign(this.moon.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 });
    s.add(this.moon);
    this.flashLight = new THREE.PointLight(0xbfefff, 0, 30, 1.5);
    this.flashLight.position.set(0, 6, 0);
    s.add(this.flashLight);
    this.beaconLight = new THREE.PointLight(0xffc888, 18, 14, 1.6);
    this.beaconLight.position.set(0, 3.1, 0);
    s.add(this.beaconLight);

    this.world = new THREE.Group();
    s.add(this.world);
    this.rockGroup = new THREE.Group();
    this.world.add(this.rockGroup);

    // calm of the beacon
    const calm = new THREE.Mesh(new THREE.RingGeometry(RULES.calmR - 0.08, RULES.calmR, 64),
      new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    calm.rotation.x = -Math.PI / 2; calm.position.y = 0.04;
    this.world.add(calm);
    const calmFill = new THREE.Mesh(new THREE.CircleGeometry(RULES.calmR, 48),
      new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false }));
    calmFill.rotation.x = -Math.PI / 2; calmFill.position.y = 0.03;
    this.world.add(calmFill);

    // beacon sweeping beam
    const beamGeo = new THREE.ConeGeometry(1.6, 9, 16, 1, true);
    beamGeo.translate(0, -4.5, 0);
    beamGeo.rotateZ(Math.PI / 2);
    this.beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffd8a0, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.beam.position.y = 3.0;
    this.world.add(this.beam);

    // network layers
    this.bolts = [];
    this.cageMeshes = [];
    this.gateMarks = [];
    this.particles = new Particles(s, this.quality === 'low' ? 260 : 700, this.glowTex);

    // drag preview
    this.ghostRing = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.55, 32), new THREE.MeshBasicMaterial({ color: 0x9ff, transparent: true, opacity: 0.8, depthWrite: false }));
    this.ghostRing.rotation.x = -Math.PI / 2; this.ghostRing.position.y = 0.06; this.ghostRing.visible = false;
    this.world.add(this.ghostRing);
    this.rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.98, 1, 96), new THREE.MeshBasicMaterial({ color: 0x8ff, transparent: true, opacity: 0.25, depthWrite: false }));
    this.rangeRing.rotation.x = -Math.PI / 2; this.rangeRing.position.y = 0.05; this.rangeRing.visible = false;
    this.world.add(this.rangeRing);
    this.aimRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.7, depthWrite: false }));
    this.aimRing.rotation.x = -Math.PI / 2; this.aimRing.position.y = 0.07; this.aimRing.visible = false;
    this.world.add(this.aimRing);
    this.holdRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 32, 1), new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.9, depthWrite: false }));
    this.holdRing.rotation.x = -Math.PI / 2; this.holdRing.position.y = 0.08; this.holdRing.visible = false;
    this.world.add(this.holdRing);
  }

  installModels() {
    for (const p of this.pylonObjs || []) this.world.remove(p.obj);
    for (const o of this.enemyObjs.values()) { this.world.remove(o.obj); this.world.remove(o.halo); }
    this.enemyObjs.clear();
    if (this.islandObj) this.world.remove(this.islandObj);
    this.islandObj = this.model('island', 0x5a7a66, 10);
    this.world.add(this.islandObj);
    if (this.beaconObj) this.world.remove(this.beaconObj);
    this.beaconObj = this.model('beacon', 0xeeddcc, 1);
    this.world.add(this.beaconObj);
    const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: 0xffcf8a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    lamp.scale.set(3.2, 3.2, 1); lamp.position.y = 3.0;
    this.beaconObj.add(lamp);
    this.lamp = lamp;
    // grass tufts
    if (this.tufts) this.world.remove(this.tufts);
    const tuftGeo = new THREE.ConeGeometry(0.08, 0.32, 4);
    tuftGeo.translate(0, 0.16, 0);
    const n = this.quality === 'low' ? 120 : 320;
    this.tufts = new THREE.InstancedMesh(tuftGeo, new THREE.MeshStandardMaterial({ color: 0x6f9a74, flatShading: true }), n);
    const m4 = new THREE.Matrix4();
    let seed = 99;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = 3 + Math.sqrt(r()) * 7.2;
      m4.makeScale(1, 0.6 + r() * 1.2, 1).setPosition(Math.cos(a) * d, 0, Math.sin(a) * d);
      this.tufts.setMatrixAt(i, m4);
    }
    this.world.add(this.tufts);
    this.pylonObjs = [];
  }

  setQuality(q) {
    this.quality = q;
    this.renderer.shadowMap.enabled = q === 'high';
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1));
    this.resize();
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth, h = this.container.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.quality === 'high' ? 2 : this.quality === 'medium' ? 1.5 : 1));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.enemyScale = w / h < 0.8 ? 1.45 : 1.2;
    // fit the island ring in view; on portrait screens, fit the width
    const R = this.camera.aspect < 0.8 ? 11.2 : 12.8;
    const vfov = (this.camera.fov * Math.PI) / 180;
    const fitH = R / Math.tan(vfov / 2);
    const fitW = R / (Math.tan(vfov / 2) * this.camera.aspect);
    this.camDist = Math.max(fitH * 0.92, fitW * 1.02);
    this.camera.updateProjectionMatrix();
    this.particles.points.material.uniforms.scale.value = h * 0.9;
  }

  bindWorld(w) {
    const mood = MOODS[w.island.tint % MOODS.length];
    this.mood = mood;
    this.skyMat.uniforms.top.value.set(mood[0]);
    this.skyMat.uniforms.bottom.value.set(mood[1]);
    this.cloudMat.uniforms.col.value.set(mood[2]);
    this.cloudMat.uniforms.fogc.value.set(mood[1]);
    this.scene.fog = new THREE.Fog(mood[3], 60, 200);
    this.hemi.color.set(mood[4]).lerp(new THREE.Color(0xb8b0ff), 0.6);
    while (this.rockGroup.children.length) this.rockGroup.remove(this.rockGroup.children[0]);
    w.island.rocks.forEach(([x, z], i) => {
      const r = this.model('rock', 0x777788, 0.7);
      r.position.set(x, 0, z); r.rotation.y = i * 1.7; r.scale.setScalar(1 + (i % 2) * 0.25);
      this.rockGroup.add(r);
    });
    for (const o of this.enemyObjs.values()) { this.world.remove(o.obj); this.world.remove(o.halo); }
    this.enemyObjs.clear();
    for (const p of this.pylonObjs || []) this.world.remove(p.obj);
    this.pylonObjs = [];
    for (const d of this.dying) this.world.remove(d.obj);
    this.dying = [];
    this.lastWorld = w;
  }

  ensurePylons(w) {
    while (this.pylonObjs.length < w.pylons.length) {
      const obj = this.model('pylon', 0xc07040, 0.3);
      const orb = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: 0x8ff0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      orb.scale.set(1.3, 1.3, 1); orb.position.y = 1.72;
      obj.add(orb);
      const cd = new THREE.Mesh(new THREE.RingGeometry(0.48, 0.58, 32, 1), new THREE.MeshBasicMaterial({ color: 0x9ff, transparent: true, opacity: 0.6, depthWrite: false }));
      cd.rotation.x = -Math.PI / 2; cd.position.y = 0.05;
      obj.add(cd);
      this.world.add(obj);
      this.pylonObjs.push({ obj, orb, cd, x: 0, z: 0, y: 0 });
    }
  }

  // ---------- picking ----------
  screenToGround(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const out = new THREE.Vector3();
    if (!this.ray.ray.intersectPlane(this.ground, out)) return null;
    return { x: out.x, z: out.z };
  }

  worldToScreen(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }

  pylonAt(w, cx, cy, radius = 46) {
    let best = -1, bd = radius;
    for (const p of w.pylons) {
      if (p.stolen) continue;
      const o = this.pylonObjs[p.id];
      const px = o ? o.x : p.x, pz = o ? o.z : p.z;
      for (const yy of [0.2, 1.0, 1.7]) {
        const s = this.worldToScreen(px, yy, pz);
        const d = Math.hypot(s.x - cx, s.y - cy);
        if (d < bd) { bd = d; best = p.id; }
      }
    }
    return best;
  }

  // ---------- effects from sim events ----------
  handle(events, w) {
    const P = this.particles;
    for (const e of events) {
      switch (e.k) {
        case 'kill': {
          const tint = ENEMY_TINT[e.type] || 0xffffff;
          P.emit(e.x, 0.6, e.z, this.quality === 'low' ? 8 : 18, tint, 3.2, 0.7, 0.4, -3);
          P.emit(e.x, 0.6, e.z, 6, 0x8ff6ff, 1.2, 1.1, 0.3, 3, 1);
          if (ENEMIES[e.type]?.tags.includes('boss')) this.addTrauma(0.6);
          break;
        }
        case 'thunder':
          this.ring(e.x, e.z, e.r, 0x9ff3ff, 0.45);
          P.emit(e.x, 0.3, e.z, this.quality === 'low' ? 10 : 24, 0xbff8ff, 6, 0.45, 0.35, -8, 0.6);
          this.addTrauma(0.18);
          this.flash = Math.max(this.flash, 0.35);
          break;
        case 'strike':
          this.skyBolt(e.x, e.z);
          this.ring(e.x, e.z, e.r, 0xffe9a0, 0.5);
          P.emit(e.x, 0.3, e.z, this.quality === 'low' ? 14 : 36, 0xfff0b0, 8, 0.6, 0.45, -9, 0.8);
          this.addTrauma(0.35);
          this.flash = 1;
          break;
        case 'aim': this.aim = { x: e.x, z: e.z, r: e.r, t: RULES.strikeDelay }; break;
        case 'hit':
          this.addTrauma(0.4);
          P.emit(0, 2.2, 0, 20, 0xff7060, 4, 0.6, 0.4, -6);
          break;
        case 'pulse':
          this.ring(e.x, e.z, e.r, 0x302840, 0.9, false);
          this.addTrauma(0.25);
          break;
        case 'split': P.emit(e.x, 0.5, e.z, 12, 0xe0c8ff, 2.5, 0.5, 0.3, -2); break;
        case 'steal': this.addTrauma(0.5); P.emit(e.x, 1.5, e.z, 30, 0xffffff, 5, 0.8, 0.4, -2); break;
        case 'over': P.emit(w.pylons[e.id].x, 1.7, w.pylons[e.id].z, 16, 0xffd060, 2.5, 0.6, 0.35, 0); break;
        case 'bolt': {
          const from = e.from >= 0 ? w.pylons[e.from] : { x: 0, z: 0 };
          this.skyBolt(e.x, e.z, from ? { x: from.x, y: e.from >= 0 ? 1.7 : 3.0, z: from.z } : null, 0.18);
          break;
        }
        case 'deny': this.ring(e.x, e.z, 0.7, 0xff6060, 0.3); break;
        case 'land': { const p = w.pylons[e.id]; P.emit(p.x, 0.1, p.z, 10, 0xd8c8a8, 2, 0.4, 0.3, -3, 0.4); break; }
      }
    }
  }

  ring(x, z, r, color, life, additive = true) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.9, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.09, z);
    this.world.add(m);
    this.rings.push({ m, r, life, age: 0 });
  }

  skyBolt(x, z, from = null, life = 0.28) {
    const b = new Bolt(this.scene, 14);
    const a = from ? new THREE.Vector3(from.x, from.y, from.z) : new THREE.Vector3(x + (Math.random() - 0.5) * 4, 22, z + (Math.random() - 0.5) * 4);
    this.skyBolts.push({ b, a, to: new THREE.Vector3(x, 0.2, z), life, age: 0, thin: !!from });
  }

  addTrauma(k) { if (!this.reduced) this.trauma = Math.min(1, this.trauma + k); }

  // ---------- per frame ----------
  render(w, dt, ui = {}) {
    this.time += dt;
    const t = this.time;
    const lerpK = 1 - Math.exp(-dt * 18);
    this.skyMat.uniforms.time.value = t;
    this.cloudMat.uniforms.time.value = t;

    // camera
    const ang = (58 * Math.PI) / 180;
    const sway = this.reduced ? 0 : Math.sin(t * 0.13) * 0.6;
    const base = new THREE.Vector3(sway, Math.sin(ang) * this.camDist, Math.cos(ang) * this.camDist);
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    const sh = this.trauma * this.trauma * 0.6;
    base.x += (Math.random() - 0.5) * sh; base.y += (Math.random() - 0.5) * sh;
    this.camera.position.copy(base); this.camera.position.z += 0.8;
    this.camera.lookAt(this.camTarget);

    // flash
    this.flash = Math.max(0, this.flash - dt * 3.5);
    this.flashLight.intensity = (this.reduced ? 0.3 : 1) * this.flash * 60;
    this.beam.rotation.y = t * 0.6;
    if (this.lamp) {
      const hit = w.beacon.flash > 0;
      this.lamp.material.color.set(hit ? 0xff6050 : 0xffcf8a);
      this.beaconLight.color.set(hit ? 0xff6050 : 0xffc888);
      const life = w.beacon.hp / w.beacon.max;
      this.beaconLight.intensity = 6 + life * 14 + Math.sin(t * 3) * 1.5;
      this.lamp.scale.setScalar(2.2 + life * 1.4);
    }

    // pylons
    this.ensurePylons(w);
    for (const p of w.pylons) {
      const o = this.pylonObjs[p.id];
      o.obj.visible = !p.stolen;
      if (p.stolen) continue;
      const k = p.flying ? 1 : lerpK;
      o.x += (p.x - o.x) * k; o.z += (p.z - o.z) * k;
      let y = 0;
      if (p.flying) y = Math.sin(Math.min(1, p.flyT / p.flyDur) * Math.PI) * 2.2;
      if (p.docked) y = 0.35 + Math.sin(t * 2 + p.id) * 0.08;
      if (this.drag && this.drag.id === p.id) y = Math.max(y, 0.6);
      o.obj.position.set(o.x, y, o.z);
      o.obj.scale.setScalar(p.docked ? 0.55 : 1);
      const dead = p.disabled > 0 || p.leech;
      o.orb.material.color.set(p.over > 0 ? 0xffd060 : dead ? 0x404858 : 0x8ff0ff);
      o.orb.scale.setScalar((p.over > 0 ? 1.9 : 1.2) + Math.sin(t * 7 + p.id) * 0.08);
      o.cd.visible = p.cooldown > 0 && !p.docked;
      if (o.cd.visible) setArc(o.cd, p.cooldown / RULES.pylonCooldown);
    }

    // links
    let bi = 0;
    const cam = this.camera.position;
    const R = Math.random;
    for (const l of w.links) {
      const A = w.pylons[l.a], B = w.pylons[l.b];
      if (!this.bolts[bi]) this.bolts[bi] = new Bolt(this.scene, this.quality === 'low' ? 8 : 12);
      const bolt = this.bolts[bi++];
      const oa = this.pylonObjs[l.a], ob = this.pylonObjs[l.b];
      const a = _va.set(oa.x, 1.72, oa.z), b = _vb.set(ob.x, 1.72, ob.z);
      if (l.blocked) {
        bolt.set(a, b, 0.25, cam, 0.02, 0.1, l.calm ? C.calm : C.mist, R);
        bolt.setOpacity(0.15 + Math.random() * 0.2);
      } else {
        const jit = this.reduced ? 0.25 : 0.55;
        bolt.set(a, b, jit, cam, l.over ? 0.11 : 0.07, l.over ? 0.7 : 0.45, l.over ? C.over : C.wire, R);
        bolt.setOpacity(0.85 + Math.random() * 0.15);
      }
    }
    for (; bi < this.bolts.length; bi++) this.bolts[bi].hide();

    // cages
    let ci = 0;
    for (const c of w.cages) {
      if (!this.cageMeshes[ci]) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x7a6cff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        m.frustumCulled = false;
        this.world.add(m);
        this.cageMeshes[ci] = m;
      }
      const m = this.cageMeshes[ci++];
      const pa = m.geometry.attributes.position.array;
      [c.a, c.b, c.c].forEach((id, i) => { const o = this.pylonObjs[id]; pa[i * 3] = o.x; pa[i * 3 + 1] = 0.06; pa[i * 3 + 2] = o.z; });
      m.geometry.attributes.position.needsUpdate = true;
      m.visible = true;
      m.material.opacity = (c.n > 0 ? 0.38 : 0.2) + Math.sin(t * 4 + ci) * 0.05;
      m.material.color.set(c.n > 0 ? 0xa080ff : 0x6a7cff);
    }
    for (; ci < this.cageMeshes.length; ci++) this.cageMeshes[ci].visible = false;

    // enemies
    const seen = new Set();
    for (const e of w.enemies) {
      seen.add(e.id);
      let o = this.enemyObjs.get(e.id);
      if (!o) {
        const name = e.type === 'serpent' ? (e.leader ? 'serpent_seg' : 'serpent_head') : e.type;
        const obj = this.model(name, ENEMY_TINT[e.type], ENEMIES[e.type].r);
        obj.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.userData.baseEmissive = m.material.emissive ? m.material.emissive.clone() : null; } });
        if (e.type === 'mist') {
          const cloud = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: 0x6a7490, transparent: true, opacity: 0.55, depthWrite: false }));
          cloud.scale.set(ENEMIES.mist.mistR * 2.4, ENEMIES.mist.mistR * 2.4, 1); cloud.position.y = 0.6;
          obj.add(cloud);
        }
        const halo = new THREE.Mesh(new THREE.CircleGeometry(ENEMIES[e.type].r * 1.5, 20), new THREE.MeshBasicMaterial({ color: ENEMY_TINT[e.type], transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));
        halo.rotation.x = -Math.PI / 2;
        this.world.add(halo);
        this.world.add(obj);
        o = { obj, halo, x: e.x, z: e.z, spawn: 0, head: !e.leader };
        this.enemyObjs.set(e.id, o);
      }
      o.x += (e.x - o.x) * lerpK; o.z += (e.z - o.z) * lerpK;
      o.spawn = Math.min(1, o.spawn + dt * 3);
      const def = ENEMIES[e.type];
      let y = 0;
      if (e.air > 0 && def.hopTime) y = Math.sin((1 - e.air / def.hopTime) * Math.PI) * 1.6;
      else if (e.type !== 'serpent' && e.type !== 'bell' && e.type !== 'silencer') y = Math.abs(Math.sin(t * 6 + e.phase)) * 0.12;
      if (e.type === 'bell' || e.type === 'silencer' || e.type === 'mist') y = 0.3 + Math.sin(t * 1.5 + e.phase) * 0.15;
      if (e.attached >= 0) y = 1.0;
      o.obj.position.set(o.x, y, o.z);
      const heading = Math.atan2(-o.x, -o.z);
      o.obj.rotation.y = e.type === 'bell' ? t * 0.3 : heading + Math.PI;
      const squash = 1 + Math.sin(t * 9 + e.phase) * 0.05;
      const s = o.spawn * (e.hurt > 0 ? 1.12 : 1) * (def.tags.includes('boss') ? 1 : this.enemyScale);
      o.halo.position.set(o.x, 0.05, o.z);
      o.halo.scale.setScalar(o.spawn * (def.tags.includes('boss') ? 1 : this.enemyScale) * (e.caged ? 1.3 : 1));
      o.halo.material.color.set(e.caged ? 0xb090ff : ENEMY_TINT[e.type]);
      o.obj.scale.set(s / squash, s * squash, s / squash);
      const hurt = e.hurt > 0, caged = e.caged;
      o.obj.traverse((m) => {
        if (!m.isMesh || !m.material.emissive) return;
        if (hurt) m.material.emissive.setRGB(0.9, 0.95, 1);
        else if (caged) m.material.emissive.setRGB(0.25, 0.15, 0.5);
        else if (m.userData.baseEmissive) m.material.emissive.copy(m.userData.baseEmissive);
      });
      if (caged && Math.random() < dt * 6) this.particles.emit(o.x, 0.5, o.z, 1, 0xb090ff, 1, 0.4, 0.25, 1);
    }
    for (const [id, o] of this.enemyObjs) {
      if (!seen.has(id)) { this.enemyObjs.delete(id); this.world.remove(o.halo); this.dying.push({ obj: o.obj, age: 0 }); }
    }
    this.dying = this.dying.filter((d) => {
      d.age += dt;
      const k = Math.max(0, 1 - d.age / 0.25);
      d.obj.scale.setScalar(k);
      d.obj.position.y += dt * 2;
      if (k <= 0) { this.world.remove(d.obj); return false; }
      return true;
    });

    // gates
    const showGates = w.phase === 'prep' || w.phase === 'wave' || w.phase === 'draft';
    const gates = showGates ? w.nextGates : [];
    while (this.gateMarks.length < gates.length) {
      const g = new THREE.Group();
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 3), new THREE.MeshBasicMaterial({ color: 0xff9a7a, transparent: true, opacity: 0.85, depthWrite: false }));
      cone.rotation.x = -Math.PI / 2; cone.position.y = 0.4;
      g.add(cone);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: 0xff7a5a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      glow.scale.set(3, 3, 1); glow.position.y = 0.4;
      g.add(glow);
      this.world.add(g);
      this.gateMarks.push({ g, cone, glow });
    }
    this.gateMarks.forEach((m, i) => {
      const gt = gates[i];
      m.g.visible = !!gt && (w.phase !== 'wave' || w.waveT < 6);
      if (!gt) return;
      const a = (gt.gate * Math.PI) / 180;
      const r = 11.4 + Math.sin(t * 4) * 0.25;
      m.g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      m.g.rotation.y = -a - Math.PI / 2;
      const col = gt.boss ? 0xff4060 : 0xff9a7a;
      m.cone.material.color.set(col); m.glow.material.color.set(col);
      m.glow.material.opacity = 0.5 + Math.sin(t * 6) * 0.3;
    });

    // rings, sky bolts
    this.rings = this.rings.filter((r) => {
      r.age += dt;
      const k = r.age / r.life;
      r.m.scale.setScalar(0.2 + r.r * Math.min(1, k * 1.4));
      r.m.material.opacity = Math.max(0, 0.9 * (1 - k));
      if (k >= 1) { this.world.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); return false; }
      return true;
    });
    this.skyBolts = this.skyBolts.filter((s) => {
      s.age += dt;
      const k = 1 - s.age / s.life;
      if (k <= 0) { this.scene.remove(s.b.core); this.scene.remove(s.b.glow); s.b.core.geometry.dispose(); s.b.glow.geometry.dispose(); return false; }
      s.b.set(s.a, s.to, s.thin ? 0.4 : 2.4, cam, s.thin ? 0.05 : 0.18, s.thin ? 0.35 : 1.4, s.thin ? C.dart : C.sky, R);
      s.b.setOpacity(k);
      return true;
    });
    if (this.aim) {
      this.aim.t -= dt;
      this.aimRing.visible = this.aim.t > 0;
      this.aimRing.position.set(this.aim.x, 0.07, this.aim.z);
      this.aimRing.scale.setScalar(this.aim.r * (0.4 + this.aim.t / RULES.strikeDelay * 0.8));
      if (this.aim.t <= 0) this.aim = null;
    } else this.aimRing.visible = false;

    // drag preview
    const d = this.drag;
    this.ghostRing.visible = this.rangeRing.visible = !!(d && d.to);
    if (d && d.to) {
      const ok = canPlace(w, d.id, d.to.x, d.to.z);
      this.ghostRing.position.set(d.to.x, 0.06, d.to.z);
      this.ghostRing.material.color.set(ok ? 0x9ff : 0xff6060);
      this.rangeRing.position.set(d.to.x, 0.05, d.to.z);
      this.rangeRing.scale.setScalar(linkRange(w));
      this.rangeRing.material.color.set(ok ? 0x8ff : 0xff8080);
    }
    const h = ui.hold;
    this.holdRing.visible = !!h;
    if (h) {
      const o = this.pylonObjs[h.id];
      this.holdRing.position.set(o.x, 0.08, o.z);
      setArc(this.holdRing, h.k);
      this.holdRing.material.color.set(h.k >= 1 ? 0xfff0a0 : 0xffd060);
    }

    this.particles.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
