/* three.js view of a run. Reads the simulation state; never changes it
   (except `spawnRadius`, which depends on how much of the island the screen shows). */
import * as T from '../../vendor/three.js';
import { ENEMIES, ENEMY_TYPES, ISLANDS } from '../data/islands.js';
import { FX, SHOT, ZONE, ALLY, CAP } from '../sim/run.js';
import { ABILITY_IDS } from '../data/abilities.js';
import { enemyGeometries, propGeometries, buildCaptain, buildAnchor, toon, vtoon } from './models.js';
import { crewModel, geometries, outlineMaterial, patchVertex, dress, loadGltf } from './assets.js';

const GROUND_GLSL = /* glsl */`
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
`;

/* JS twin of the shader's water mask, so palms stay on sand and coral in the lagoons */
const h21 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h21(ix, iy), b = h21(ix + 1, iy), c = h21(ix, iy + 1), d = h21(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm(x, y) { let a = 0.5, s = 0; for (let i = 0; i < 4; i++) { s += a * vnoise(x, y); x *= 2.03; y *= 2.03; a *= 0.5; } return s; }
export const waterAt = (x, y) => fbm(x * 0.045 + 3.7, y * 0.045 - 1.3);

/* island decor: [model, weight] on dry ground and in the pools */
const DECOR = {
  shoals: {
    land: [['palm_a', 3], ['palm_b', 2], ['rock_a', 2], ['rock_b', 1], ['wreck', 0.6], ['barrel', 0.8], ['chest', 0.15], ['starfish', 1], ['shells', 1.2]],
    water: [['coral_a', 3], ['coral_b', 2], ['rock_b', 0.8], ['starfish', 0.6]],
  },
  fogbone: { land: [['deadtree', 2], ['grave', 2.5], ['bones', 2], ['lantern', 0.6], ['mossrock', 1.5]], water: [['mossrock', 2], ['bones', 0.5]] },
  ember: { land: [['basalt', 2], ['lavarock', 2], ['vent', 0.7], ['charred', 1.5], ['crystal', 0.5]], water: [['basalt', 2], ['lavarock', 1]] },
  frostmast: { land: [['snowrock', 2.5], ['icespike', 2], ['mast', 0.7], ['crate', 0.8]], water: [['floe', 3], ['icespike', 1], ['mast', 0.4]] },
  fortress: { land: [['pillar', 2], ['gear', 2], ['cannon', 0.8], ['banner', 0.7], ['ironcrate', 1.5]], water: [['gear', 1], ['pillar', 1]] },
};
/* ability models are drawn this much bigger than their hit radius, where it reads better */
const FIT = { greatharpoon: 1.6, rivets: 1.9, venom: 1.1, soullantern: 1.1, sentry: 0.9, flashstep: 1.2 };
/* bulky models kept flatter so the crowd stays visible */
const LOW = { pepper: 0.75, cyclone: 1.05, gravebloom: 1.1 };
/* what is left on the ground by a flask or a bloom */
const POOL = { venom: 0x5fd82a, gravebloom: 0x8a3ab8 };
/* colour of what each island's enemies throw */
const HAZARD_COLOR = { shoals: 0xff4fa0, fogbone: 0x6fffd0, ember: 0xffb02e, frostmast: 0x2f9dff, fortress: 0xff4a2a };

export function createScene(canvas, quality) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: quality.antialias, powerPreference: 'high-performance' });
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.background = new T.Color(0x4fc6d6);
  const camera = new T.PerspectiveCamera(34, 1, 0.5, 200);
  const sun = new T.DirectionalLight(0xfff1d6, 2.2);
  const hemi = new T.HemisphereLight(0xcff6ff, 0xe8c78f, 1.3);
  sun.position.set(-6, 14, 8);
  scene.add(sun, sun.target, hemi);

  /* ---------- ground ---------- */
  const groundMat = new T.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      ...Object.fromEntries(['uLandA', 'uLandB', 'uPoolA', 'uPoolB', 'uEdge', 'uSpeck'].map(k => [k, { value: new T.Vector3() }])),
    },
    vertexShader: `varying vec2 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${GROUND_GLSL}
      uniform float uTime; varying vec2 vW;
      uniform vec3 uLandA, uLandB, uPoolA, uPoolB, uEdge, uSpeck;
      void main(){
        vec2 p = vW;
        float m = fbm(p * 0.045 + vec2(3.7, -1.3));
        float n = fbm(p * 0.35);
        vec3 sand = mix(uLandA, uLandB, n);
        sand *= 0.96 + 0.04 * sin(p.x * 2.6 + n * 6.0 + p.y * 0.8);
        vec2 c = floor(p * 1.3); vec2 f = fract(p * 1.3) - 0.5;
        float shell = step(0.965, h21(c)) * smoothstep(0.12, 0.05, length(f + (vec2(h21(c + 7.0), h21(c + 3.0)) - 0.5) * 0.6));
        sand = mix(sand, uSpeck, shell);
        float wet = smoothstep(0.5, 0.56, m);
        sand = mix(sand, sand * vec3(0.82, 0.8, 0.76), wet);
        float water = smoothstep(0.56, 0.6, m);
        float deep = smoothstep(0.6, 0.72, m);
        vec3 sea = mix(uPoolA, uPoolB, deep);
        float ca = sin(p.x * 1.7 + uTime * 1.3 + sin(p.y * 1.3 + uTime)) * sin(p.y * 1.9 - uTime * 1.1 + sin(p.x * 1.1));
        sea += uEdge * 0.28 * smoothstep(0.55, 0.95, ca) * (1.0 - deep * 0.6);
        float foam = smoothstep(0.03, 0.0, abs(m - 0.585 - 0.01 * sin(uTime * 2.0 + p.x * 0.7)));
        vec3 col = mix(sand, sea, water);
        col = mix(col, uEdge, foam * 0.85);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const ground = new T.Mesh(new T.PlaneGeometry(110, 110), groundMat);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  /* ---------- decor ---------- */
  /* kinds without a model (the stand-ins only have four) are skipped */
  let decor = DECOR.shoals;
  const propMat = vtoon(), propLine = outlineMaterial(0.025);
  let props = {}, land = [], water = [];
  function setProps(geos) {
    for (const m of Object.values(props)) { scene.remove(m.mesh, m.line); }
    props = {};
    for (const [k, g] of Object.entries(geos)) {
      const mesh = new T.InstancedMesh(g, g.groups.length > 1 ? [propMat, glowMat] : propMat, 160);
      if (g.groups.length === 1 && g.userData.paintCount === 0) mesh.material = glowMat;
      const line = new T.InstancedMesh(g, propLine, 160);
      line.instanceMatrix = mesh.instanceMatrix;
      line.visible = outlines;
      mesh.count = line.count = 0; mesh.frustumCulled = line.frustumCulled = false;
      scene.add(mesh, line);
      props[k] = { mesh, line, n: 0 };
    }
    const pickable = list => { const l = list.filter(([k]) => props[k]); const t = l.reduce((n, [, w]) => n + w, 0); return l.map(([k, w]) => [k, w / t]); };
    land = pickable(decor.land); water = pickable(decor.water);
    chunkKey = '';
  }
  const choose = (list, r) => { for (const [k, w] of list) { r -= w; if (r <= 0) return k; } return list[list.length - 1][0]; };
  const glowMat = new T.MeshBasicMaterial({ vertexColors: true });
  const CHUNK = 12;
  let chunkKey = '';
  const dummy = new T.Object3D();
  function placeProps(px, py) {
    const cx = Math.floor(px / CHUNK), cy = Math.floor(py / CHUNK), key = cx + ',' + cy;
    if (key === chunkKey) return;
    chunkKey = key;
    for (const m of Object.values(props)) m.n = 0;
    for (let gy = cy - 4; gy <= cy + 4; gy++) {
      for (let gx = cx - 4; gx <= cx + 4; gx++) {
        const n = Math.floor(h21(gx * 1.7, gy * 2.3) * 5);
        for (let k = 0; k < n; k++) {
          const x = (gx + h21(gx + k * 3.1, gy - k)) * CHUNK, y = (gy + h21(gx - k, gy + k * 5.3)) * CHUNK;
          const wet = waterAt(x, y) > 0.565;
          const list = wet ? water : land;
          if (!list.length) continue;
          const kind = choose(list, h21(x, y));
          const m = props[kind];
          if (m.n >= m.mesh.instanceMatrix.count) continue;
          const big = kind.startsWith('palm');
          const sc = (big ? 0.8 : 0.85) + h21(y, x) * (big ? 0.35 : 0.5);
          dummy.position.set(x, wet ? -0.12 : 0, y);
          dummy.rotation.set(0, h21(x * 3, y) * 40, 0);
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          m.mesh.setMatrixAt(m.n++, dummy.matrix);
        }
      }
    }
    for (const m of Object.values(props)) { m.mesh.count = m.line.count = m.n; m.mesh.instanceMatrix.needsUpdate = true; }
  }
  /* ---------- shadows ---------- */
  const shadowMat = new T.MeshBasicMaterial({ color: 0x1b3346, transparent: true, opacity: 0.28, depthWrite: false });
  const shadowGeo = new T.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
  const shadows = new T.InstancedMesh(shadowGeo, shadowMat, CAP.enemies + 8);
  shadows.frustumCulled = false;
  shadows.renderOrder = 1;
  scene.add(shadows);

  /* ---------- enemies ---------- */
  /* little vertex animations so a crowd of instances never looks frozen; phase comes
     from each instance's position (three.js axes: y up, front +Z) */
  const uTime = { value: 0 };
  const PH = 'float ph = dot(instanceMatrix[3].xz, vec2(1.7, 2.3));';
  const WOBBLE = {
    crab: `${PH} float sx = sign(transformed.x);
      if (abs(transformed.x) > 0.34 && transformed.y < 0.33) transformed.z += sin(uTime * 22.0 + ph + sx * 1.6 + transformed.z * 9.0) * 0.06;
      if (transformed.z > 0.3 && transformed.y > 0.28) transformed.y += sin(uTime * 7.0 + ph + sx) * 0.04;`,
    brute: `${PH} float sx = sign(transformed.x);
      if (abs(transformed.x) > 0.75 && transformed.y < 0.75) transformed.z += sin(uTime * 14.0 + ph + sx * 1.6 + transformed.z * 4.0) * 0.12;
      if (transformed.z > 0.7 && transformed.y > 0.6) transformed.y += sin(uTime * 4.0 + ph + sx) * 0.1;`,
    gull: `${PH} float ax = abs(transformed.x) - 0.12; if (ax > 0.0) transformed.y += sin(uTime * 14.0 + ph) * ax * 0.9;`,
    jelly: `${PH} float k = sin(uTime * 5.0 + ph); transformed.xz *= 1.0 + k * 0.07 * smoothstep(0.1, 0.5, transformed.y);
      if (transformed.y < 0.28) transformed.x += sin(uTime * 6.0 + ph + transformed.y * 12.0) * 0.05;`,
  };
  WOBBLE.jellet = WOBBLE.jelly.replace('0.28', '0.16').replace('0.1, 0.5', '0.05, 0.28');
  /* walking legs for the two-legged crews; `k` is the model's size */
  const legs = k => `${PH} if (transformed.y < ${(0.27 * k).toFixed(2)}) transformed.z += sin(uTime * ${(14 / Math.sqrt(k)).toFixed(1)} + ph + sign(transformed.x) * 1.57) * ${(0.08 * k).toFixed(2)};`;
  for (const t of ['deckhand', 'soldier', 'gunner']) WOBBLE[t] = legs(1);
  for (const t of ['bonebrute', 'magmabrute', 'icebrute', 'ironbrute']) WOBBLE[t] = legs(2.15);
  WOBBLE.eel = `${PH} transformed.x += sin(uTime * 11.0 + ph + transformed.z * 7.0) * 0.09;`;
  WOBBLE.imp = `${PH} float ax = abs(transformed.x) - 0.2; if (ax > 0.0) transformed.z += sin(uTime * 16.0 + ph) * ax * 0.7;`;
  WOBBLE.wraith = `${PH} if (transformed.y < 0.0) transformed.x += sin(uTime * 6.0 + ph + transformed.y * 9.0) * 0.09;`;
  WOBBLE.walrus = `${PH} transformed.y *= 1.0 + sin(uTime * 7.0 + ph + transformed.z * 5.0) * 0.07;`;
  const enemyMats = Object.fromEntries(ENEMY_TYPES.map(type => {
    const opts = { chunk: WOBBLE[type] || '', uniforms: { uTime }, key: type };
    const paint = patchVertex(vtoon(type.startsWith('jell') ? { transparent: true, opacity: 0.9 } : {}), opts);
    const glow = patchVertex(new T.MeshBasicMaterial({ vertexColors: true }), opts);
    return [type, { paint, glow, line: outlineMaterial(quality.tier === 'low' ? 0 : 0.03, opts) }];
  }));
  const eGeo = enemyGeometries();
  const enemyMeshes = ENEMY_TYPES.map(type => {
    const cap = ENEMIES[type].boss ? 2 : CAP.enemies;
    const m = new T.InstancedMesh(eGeo[type], enemyMats[type].paint, cap);
    m.frustumCulled = false;
    m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    const line = new T.InstancedMesh(eGeo[type], enemyMats[type].line, cap);
    line.instanceMatrix = m.instanceMatrix;
    line.frustumCulled = false;
    line.visible = quality.tier !== 'low';
    m.userData.line = line;
    scene.add(m, line);
    return m;
  });
  function setEnemyGeometry(geos) {
    ENEMY_TYPES.forEach((type, i) => {
      const g = geos[type];
      if (!g) return;
      const m = enemyMeshes[i];
      m.geometry = m.userData.line.geometry = g;
      m.material = g.groups.length > 1 ? [enemyMats[type].paint, enemyMats[type].glow] : enemyMats[type].paint;
    });
  }
  const enemyCounts = new Array(ENEMY_TYPES.length).fill(0);
  const RADIUS = ENEMY_TYPES.map(t => ENEMIES[t].radius);
  const FLIES = ENEMY_TYPES.map(t => ENEMIES[t].fly || 0);

  /* ---------- player ---------- */
  let captain = null, rig = null, rigToken = 0;
  const anchors = [], chains = [];
  const chainMat = toon(0x39414d);
  for (let k = 0; k < 4; k++) {
    const a = buildAnchor();
    a.visible = false;
    scene.add(a);
    anchors.push(a);
    const c = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 1, 5).rotateZ(Math.PI / 2), chainMat);
    c.visible = false;
    scene.add(c);
    chains.push(c);
  }
  const halo = new T.Mesh(new T.RingGeometry(0.78, 1, 48).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; varying vec2 vUv;
      void main(){ float a = atan(vUv.y - 0.5, vUv.x - 0.5); float w = 0.55 + 0.45 * sin(a * 9.0 + uTime * 4.0);
      gl_FragColor = vec4(mix(vec3(0.6, 0.95, 1.0), vec3(1.0), w * 0.5), 0.35 + 0.35 * w); }`,
  }));
  halo.position.y = 0.05;
  halo.visible = false;
  scene.add(halo);
  const haloFill = new T.Mesh(new T.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x8fe9ff, transparent: true, opacity: 0.12, depthWrite: false }));
  haloFill.position.y = 0.04;
  halo.add(haloFill);

  /* ---------- shots and gems ---------- */
  const shotMeshes = [
    new T.InstancedMesh(new T.SphereGeometry(0.15, 8, 6), new T.MeshBasicMaterial({ color: 0xffd25a }), CAP.shots),
    new T.InstancedMesh(new T.OctahedronGeometry(0.22, 0).scale(0.6, 0.6, 1.8), new T.MeshBasicMaterial({ color: 0x9ff3ff }), CAP.shots),
    new T.InstancedMesh(new T.SphereGeometry(0.3, 10, 8), toon(0x23272e), CAP.shots),
    new T.InstancedMesh(new T.TorusGeometry(0.8, 0.1, 4, 14, 2.2).rotateZ(0.47).rotateX(Math.PI / 2).translate(0, 0, -0.45), new T.MeshBasicMaterial({ color: 0x6fe0ff }), CAP.shots),
    new T.InstancedMesh(new T.CylinderGeometry(0.4, 0.4, 0.1, 12), toon(0x3d434c), CAP.shots),
    new T.InstancedMesh(new T.BoxGeometry(0.1, 0.1, 1.2), new T.MeshBasicMaterial({ color: 0xd5dde8 }), CAP.shots),
  ];
  for (const m of shotMeshes) { m.frustumCulled = false; scene.add(m); }
  const gemMat = new T.MeshToonMaterial({ vertexColors: true, emissive: 0x0e3a40, gradientMap: propMat.gradientMap });
  const gemStand = [0x4ff0d8, 0x5fa8ff, 0xffc94a].map((c, i) => {
    const g = new T.OctahedronGeometry(0.2 * [1, 1.25, 1.7][i], 0).scale(1, 1.5, 1);
    const col = new T.Color(c), arr = new Float32Array(g.attributes.position.count * 3);
    for (let k = 0; k < arr.length; k += 3) { arr[k] = col.r; arr[k + 1] = col.g; arr[k + 2] = col.b; }
    g.setAttribute('color', new T.BufferAttribute(arr, 3));
    return g;
  });
  const gemMeshes = gemStand.map(g => {
    const m = new T.InstancedMesh(g, gemMat, CAP.gems);
    m.frustumCulled = false;
    scene.add(m);
    return m;
  });
  const gemCounts = [0, 0, 0];

  /* ---------- zones, allies, wisps, stew ---------- */
  const instanced = (geo, mat, count) => {
    const m = new T.InstancedMesh(geo, mat, count);
    m.frustumCulled = false; m.count = 0;
    scene.add(m);
    return m;
  };
  const zoneMesh = instanced(new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }), CAP.zones);
  zoneMesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(CAP.zones * 3).fill(1), 3);
  const ZONE_COL = [new T.Color(0x3b2a6b), new T.Color(0xff7a1f), new T.Color(0x3fbfe0)];
  const flameMesh = instanced(new T.ConeGeometry(0.28, 0.9, 6).translate(0, 0.45, 0), new T.MeshBasicMaterial({ color: 0xffb02e, transparent: true, opacity: 0.85 }), CAP.zones * 3);
  const mineMesh = instanced(new T.SphereGeometry(0.22, 8, 6).translate(0, 0.18, 0), toon(0x2b2f38), CAP.zones);
  const turretMesh = instanced(new T.CylinderGeometry(0.25, 0.36, 0.5, 8).translate(0, 0.25, 0), toon(0x4a5568), CAP.allies);
  const phantomMesh = instanced(new T.ConeGeometry(0.3, 1.1, 8).translate(0, 0.55, 0), new T.MeshBasicMaterial({ color: 0x8ff0dd, transparent: true, opacity: 0.75 }), CAP.allies);
  const wispMesh = instanced(new T.SphereGeometry(0.24, 8, 6), new T.MeshBasicMaterial({ color: 0x9ff3e0 }), 8);
  const stewMesh = instanced(new T.CylinderGeometry(0.28, 0.18, 0.22, 8).translate(0, 0.11, 0), toon(0xd9762e), 40);
  const hazardMesh = instanced(new T.IcosahedronGeometry(0.22, 1), new T.MeshBasicMaterial({ color: 0xff4fa0 }), CAP.hazards);
  const hazardCore = instanced(new T.IcosahedronGeometry(0.11, 0), new T.MeshBasicMaterial({ color: 0xffffff, depthTest: false }), CAP.hazards);
  const hazardRim = instanced(new T.IcosahedronGeometry(0.29, 1), new T.MeshBasicMaterial({ color: 0x24121c, side: T.BackSide }), CAP.hazards);
  hazardCore.renderOrder = 3;
  const markRim = instanced(new T.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff2a20, transparent: true, depthWrite: false }), CAP.marks);
  const markFill = instanced(new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.35, depthWrite: false }), CAP.marks);
  markRim.renderOrder = markFill.renderOrder = 2;
  const bolts = [];
  const boltGeo = new T.BoxGeometry(1, 0.07, 0.07);
  for (let k = 0; k < 48; k++) {
    const m = new T.Mesh(boltGeo, new T.MeshBasicMaterial({ color: 0xe8fbff, transparent: true }));
    m.visible = false; m.userData.t = 0;
    scene.add(m);
    bolts.push(m);
  }
  let boltIdx = 0;
  /* a lightning strike drawn as three jagged segments */
  function bolt(x0, y0, x1, y1) {
    let px = x0, py = y0;
    for (let k = 1; k <= 3; k++) {
      const j = k < 3 ? 0.35 : 0;
      const nx = x0 + (x1 - x0) * (k / 3) + (Math.random() - 0.5) * j, ny = y0 + (y1 - y0) * (k / 3) + (Math.random() - 0.5) * j;
      const m = bolts[boltIdx++ % bolts.length];
      m.visible = true; m.userData.t = 0.14;
      m.position.set((px + nx) / 2, 0.65, (py + ny) / 2);
      m.rotation.set(0, -Math.atan2(ny - py, nx - px), 0);
      m.scale.set(Math.hypot(nx - px, ny - py), 1, 1);
      px = nx; py = ny;
    }
  }

  /* ---------- effects ---------- */
  const PMAX = 500;
  const parts = {
    n: 0, x: new Float32Array(PMAX), y: new Float32Array(PMAX), z: new Float32Array(PMAX),
    vx: new Float32Array(PMAX), vy: new Float32Array(PMAX), vz: new Float32Array(PMAX),
    life: new Float32Array(PMAX), max: new Float32Array(PMAX), size: new Float32Array(PMAX),
    r: new Float32Array(PMAX), g: new Float32Array(PMAX), b: new Float32Array(PMAX),
  };
  const partMesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0xffffff }), PMAX);
  partMesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(PMAX * 3).fill(1), 3);
  partMesh.frustumCulled = false;
  scene.add(partMesh);
  const tmpC = new T.Color();
  function burst(x, y, z, count, color, speed, size, life, up = 3) {
    tmpC.set(color);
    for (let k = 0; k < count; k++) {
      if (parts.n >= PMAX) return;
      const i = parts.n++, a = Math.random() * Math.PI * 2, sp = speed * (0.4 + Math.random() * 0.8);
      parts.x[i] = x; parts.y[i] = y; parts.z[i] = z;
      parts.vx[i] = Math.cos(a) * sp; parts.vy[i] = Math.sin(a) * sp; parts.vz[i] = up * (0.5 + Math.random());
      parts.life[i] = parts.max[i] = life * (0.7 + Math.random() * 0.6);
      parts.size[i] = size * (0.6 + Math.random() * 0.8);
      parts.r[i] = tmpC.r; parts.g[i] = tmpC.g; parts.b[i] = tmpC.b;
    }
  }
  const rings = [];
  for (let k = 0; k < 10; k++) {
    const m = new T.Mesh(new T.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
    m.visible = false; m.position.y = 0.08;
    m.userData = { t: 0, dur: 0.4, r: 1 };
    scene.add(m);
    rings.push(m);
  }
  let ringIdx = 0;
  function ring(x, y, r, color, dur = 0.45) {
    const m = rings[ringIdx++ % rings.length];
    m.visible = true; m.position.x = x; m.position.z = y;
    m.material.color.set(color);
    m.userData.t = 0; m.userData.dur = dur; m.userData.r = r;
  }

  /* ---------- camera ---------- */
  let allowShake = true, outlines = quality.tier !== 'low', shake = 0, camX = 0, camY = 0, viewH = 8;
  const camDir = new T.Vector3(0, 1, 0.95).normalize();
  function resize(w, h, state) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    viewH = Math.max(7, 4.6 / camera.aspect);
    camera.updateProjectionMatrix();
    if (state) state.spawnRadius = Math.max(viewH, viewH * camera.aspect) * 1.25 + 2;
  }

  /* the procedural captain shows at once; the Blender model replaces it when loaded */
  function setCaptain(crew) {
    if (captain) scene.remove(captain);
    rig = null;
    captain = buildCaptain(crew);
    scene.add(captain);
    const token = ++rigToken;
    crewModel(crew.id).then(r => {
      if (token !== rigToken) return;
      scene.remove(captain);
      captain = r.root;
      rig = r;
      scene.add(captain);
    }).catch(err => console.warn('crew model', crew.id, err.message));
  }

  /* ---------- per frame ---------- */
  function render(s, dt, time) {
    const p = s.player;
    groundMat.uniforms.uTime.value = time;
    uTime.value = time;
    halo.material.uniforms.uTime.value = time;
    ground.position.set(Math.round(p.x / 10) * 10, 0, Math.round(p.y / 10) * 10);
    placeProps(p.x, p.y);
    camX += (p.x - camX) * Math.min(1, dt * 8);
    camY += (p.y - camY) * Math.min(1, dt * 8);
    shake = Math.max(0, shake - dt * 2.5);
    const dist = viewH / Math.tan((camera.fov * Math.PI) / 360);
    const amp = allowShake ? shake : 0;
    const sx = (Math.random() - 0.5) * amp, sy = (Math.random() - 0.5) * amp;
    camera.position.set(camX + camDir.x * dist + sx, camDir.y * dist, camY + camDir.z * dist + sy);
    camera.lookAt(camX + sx, 0, camY + sy);
    sun.position.set(camX - 6, 14, camY + 8);
    sun.target.position.set(camX, 0, camY);

    /* captain */
    let sh = 0;
    if (captain) {
      const u = captain.userData;
      captain.position.set(p.x, 0, p.y);
      if (rig) {
        rig.play(p.moving ? 'run' : 'idle');
        rig.update(dt);
      }
      const target = Math.atan2(p.fx, p.fy);
      let d = target - captain.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      captain.rotation.y += d * Math.min(1, dt * 14);
      if (!rig) {
        const w = p.moving ? Math.sin(time * 13) : 0;
        u.legs[0].rotation.x = w * 0.7; u.legs[1].rotation.x = -w * 0.7;
        u.arms[0].rotation.x = -w * 0.6; u.arms[1].rotation.x = w * 0.6;
        u.body.position.y = p.moving ? Math.abs(Math.sin(time * 13)) * 0.06 : Math.sin(time * 2.5) * 0.015;
        u.body.rotation.x = p.moving ? 0.12 : 0;
      }
      const hurtBlink = p.hurt > 0 && p.hurt < 0.5 && Math.floor(time * 20) % 2 === 0;
      captain.visible = !hurtBlink;
      if (p.ultFlash > 0 && !rig) { u.arms[0].rotation.x = u.arms[1].rotation.x = -2.6; }
      dummy.position.set(p.x, 0.02, p.y); dummy.rotation.set(0, 0, 0); dummy.scale.set(0.42, 1, 0.42); dummy.updateMatrix();
      shadows.setMatrixAt(sh++, dummy.matrix);
    }

    /* weapons */
    let ai = 0, haloOn = false, wi = 0;
    for (const w of s.weapons) {
      if (w.id === 'anchor' || w.id === 'leviathan') {
        const size = w.id === 'leviathan' ? 1.35 : 1;
        for (let k = 0; k < w.count && ai < 4; k++, ai++) {
          const a = anchors[ai], c = chains[ai];
          const ax = w.pts[k * 2], ay = w.pts[k * 2 + 1];
          a.visible = c.visible = true;
          a.position.set(ax, 0.55, ay);
          a.rotation.y = Math.atan2(p.x - ax, p.y - ay);
          a.scale.setScalar(size * (0.9 + (s.stats.area - 1) * 0.6));
          const mx = (ax + p.x) / 2, my = (ay + p.y) / 2, len = Math.hypot(ax - p.x, ay - p.y);
          c.position.set(mx, 0.6, my);
          c.rotation.set(0, -Math.atan2(ay - p.y, ax - p.x), 0);
          c.scale.set(len, 1, 1);
        }
      } else if (w.id === 'wisps' || w.id === 'fleet') {
        for (let k = 0; k < w.count && wi < 8; k++) {
          dummy.position.set(w.pts[k * 2], 0.7 + Math.sin(time * 5 + k) * 0.12, w.pts[k * 2 + 1]);
          dummy.rotation.set(0, Math.atan2(w.pts[k * 2] - p.x, w.pts[k * 2 + 1] - p.y), 0);
          dummy.scale.setScalar(w.id === 'fleet' ? 1.5 : 1.1);
          dummy.updateMatrix();
          wispMesh.setMatrixAt(wi++, dummy.matrix);
        }
      } else if (w.id === 'halo' && w.radius) {
        haloOn = true;
        halo.position.x = p.x; halo.position.z = p.y;
        halo.scale.setScalar(w.radius);
      }
    }
    for (; ai < 4; ai++) anchors[ai].visible = chains[ai].visible = false;
    halo.visible = haloOn;
    wispMesh.count = wi;
    wispMesh.instanceMatrix.needsUpdate = true;

    /* zones and allies */
    const z = s.zones;
    let zn = 0, fn = 0, mn = 0;
    for (let i = 0; i < z.n; i++) {
      dummy.rotation.set(0, 0, 0);
      if (z.kind[i] === ZONE.mine) {
        dummy.position.set(z.x[i], 0, z.y[i]);
        dummy.scale.setScalar(1 + Math.max(0, Math.sin(time * 8 + i)) * 0.08);
        dummy.updateMatrix();
        mineMesh.setMatrixAt(mn++, dummy.matrix);
        continue;
      }
      dummy.position.set(z.x[i], 0.03 + (i % 8) * 0.002, z.y[i]);
      const grow = Math.min(1, z.life[i] * 2);
      dummy.scale.set(z.r[i] * grow, 1, z.r[i] * grow);
      dummy.updateMatrix();
      zoneMesh.setMatrixAt(zn, dummy.matrix);
      const c = ZONE_COL[z.kind[i]];
      zoneMesh.instanceColor.setXYZ(zn++, c.r, c.g, c.b);
      if (z.kind[i] === ZONE.fire) {
        for (let k = 0; k < 3; k++) {
          const a = k * 2.1 + i, r = z.r[i] * 0.5;
          dummy.position.set(z.x[i] + Math.cos(a) * r, 0, z.y[i] + Math.sin(a) * r);
          dummy.scale.set(grow, (0.7 + Math.sin(time * 14 + a * 3) * 0.35) * grow, grow);
          dummy.updateMatrix();
          flameMesh.setMatrixAt(fn++, dummy.matrix);
        }
      }
    }
    const al = s.allies;
    let tn = 0, pn = 0;
    for (let i = 0; i < al.n; i++) {
      const turret = al.kind[i] === ALLY.turret;
      dummy.position.set(al.x[i], turret ? 0 : 0.15 + Math.sin(time * 4 + i * 2) * 0.1, al.y[i]);
      dummy.rotation.set(0, al.face[i], 0);
      dummy.scale.setScalar(Math.min(1, al.life[i] * 3));
      dummy.updateMatrix();
      if (turret) turretMesh.setMatrixAt(tn++, dummy.matrix); else phantomMesh.setMatrixAt(pn++, dummy.matrix);
    }
    for (const [m, n] of [[zoneMesh, zn], [flameMesh, fn], [mineMesh, mn], [turretMesh, tn], [phantomMesh, pn]]) {
      m.count = n; m.instanceMatrix.needsUpdate = true;
    }
    zoneMesh.instanceColor.needsUpdate = true;

    /* enemies */
    const e = s.enemies, counts = enemyCounts.fill(0);
    for (let i = 0; i < e.n; i++) {
      const t = e.type[i], m = enemyMeshes[t], k = counts[t]++;
      const ph = e.phase[i];
      const type = ENEMY_TYPES[t];
      let y = 0, sx = 1, sy = 1;
      const def = ENEMIES[type];
      if (def.boss) sy = 1 + Math.sin(time * 3) * 0.03;
      else if (type === 'gull') { y = def.fly + Math.sin(time * 4 + ph) * 0.15; sx = 1 + Math.sin(time * 16 + ph) * 0.3; }
      else if (FLIES[t]) y = FLIES[t] + Math.sin(time * 4 + ph) * 0.14;
      else if (type.startsWith('jell')) { sy = 1 + Math.sin(time * 5 + ph) * 0.15; sx = 1 - Math.sin(time * 5 + ph) * 0.08; y = 0.1 + Math.sin(time * 5 + ph) * 0.06; }
      else { sy = 1 + Math.abs(Math.sin(time * 9 + ph)) * 0.08; }
      dummy.position.set(e.x[i], y, e.y[i]);
      dummy.rotation.set(0, Math.atan2(p.x - e.x[i], p.y - e.y[i]), 0);
      dummy.scale.set(sx, sy, 1);
      dummy.updateMatrix();
      m.setMatrixAt(k, dummy.matrix);
      if (e.flash[i] > 0.04) m.instanceColor.setXYZ(k, 3.5, 3.5, 3.5);
      else if (e.stun[i] > 0) m.instanceColor.setXYZ(k, 0.65, 0.85, 1.7);
      else if (e.slow[i] > 0) m.instanceColor.setXYZ(k, 0.8, 1.0, 1.35);
      else m.instanceColor.setXYZ(k, 1, 1, 1);
      if (sh < shadows.instanceMatrix.count) {
        const r = RADIUS[t] * (FLIES[t] ? 0.8 : 1.1);
        dummy.position.set(e.x[i], 0.02, e.y[i]); dummy.rotation.set(0, 0, 0); dummy.scale.set(r, 1, r); dummy.updateMatrix();
        shadows.setMatrixAt(sh++, dummy.matrix);
      }
    }
    enemyMeshes.forEach((m, t) => { m.count = m.userData.line.count = counts[t]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
    shadows.count = sh;
    shadows.instanceMatrix.needsUpdate = true;

    /* enemy fire and warning circles */
    const hz = s.hazards;
    dummy.rotation.set(0, 0, 0);
    for (let i = 0; i < hz.n; i++) {
      dummy.position.set(hz.x[i], 0.55, hz.y[i]);
      dummy.scale.setScalar(1 + Math.sin(time * 18 + i) * 0.12);
      dummy.updateMatrix();
      for (const m of [hazardMesh, hazardCore, hazardRim]) m.setMatrixAt(i, dummy.matrix);
    }
    for (const m of [hazardMesh, hazardCore, hazardRim]) { m.count = hz.n; m.instanceMatrix.needsUpdate = true; }
    const mk = s.marks;
    for (let i = 0; i < mk.n; i++) {
      const k = Math.min(1, mk.t[i] / mk.delay[i]);
      for (const [m, r, h] of [[markRim, mk.r[i], 0.07], [markFill, mk.r[i] * k, 0.06]]) {
        dummy.position.set(mk.x[i], h, mk.y[i]);
        dummy.scale.set(r, 1, r);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      }
    }
    for (const m of [markRim, markFill]) { m.count = mk.n; m.instanceMatrix.needsUpdate = true; }

    drawAbilities(s, time);

    /* shots */
    const sc = [0, 0, 0, 0, 0, 0], shots = s.shots;
    for (let i = 0; i < shots.n; i++) {
      const kind = shots.kind[i], m = shotMeshes[kind], k = sc[kind]++;
      dummy.position.set(shots.x[i], 0.6 + shots.z[i], shots.y[i]);
      const aimed = kind === SHOT.storm || kind === SHOT.crescent || kind === SHOT.harpoon;
      dummy.rotation.set(0, aimed ? Math.atan2(shots.vx[i], shots.vy[i]) : kind === SHOT.pan ? time * 18 + i : 0, 0);
      dummy.scale.setScalar(kind === SHOT.cannon ? 1 + shots.z[i] * 0.08 : kind === SHOT.crescent || kind === SHOT.pan ? shots.radius[i] : 1);
      dummy.updateMatrix();
      m.setMatrixAt(k, dummy.matrix);
    }
    shotMeshes.forEach((m, k) => { m.count = sc[k]; m.instanceMatrix.needsUpdate = true; });

    /* gems */
    const g = s.gems;
    gemCounts.fill(0);
    let stews = 0;
    for (let i = 0; i < g.n; i++) {
      const v = g.v[i], kind = v >= 10 ? 2 : v >= 2 ? 1 : 0;
      if (!v) {
        if (stews < 40) {
          dummy.position.set(g.x[i], 0.1, g.y[i]); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1.2); dummy.updateMatrix();
          stewMesh.setMatrixAt(stews++, dummy.matrix);
        }
        continue;
      }
      dummy.position.set(g.x[i], 0.35 + Math.sin(time * 3 + i) * 0.08, g.y[i]);
      dummy.rotation.set(0, time * 2 + i, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      gemMeshes[kind].setMatrixAt(gemCounts[kind]++, dummy.matrix);
    }
    gemMeshes.forEach((m, k) => { m.count = gemCounts[k]; m.instanceMatrix.needsUpdate = true; });
    stewMesh.count = stews;
    stewMesh.instanceMatrix.needsUpdate = true;

    /* effects from the simulation */
    const f = s.fx;
    for (let i = 0; i < f.n; i++) {
      const x = f.x[i], y = f.y[i], a = f.a[i];
      switch (f.type[i]) {
        case FX.pop: {
          const def = ENEMIES[ENEMY_TYPES[a]];
          burst(x, y, 0.4, def.boss ? 90 : def.elite ? 26 : 6, def.color, def.boss ? 8 : 3.5, def.boss ? 0.3 : 0.13, def.boss ? 1.1 : 0.5);
          break;
        }
        case FX.warn: ring(x, y, a ? 7 : 4, 0xff3b30, 0.9); shake = Math.max(shake, a ? 0.5 : 0.2); break;
        case FX.hit: if (Math.random() < 0.5) burst(x, y, 0.5, 1, 0xffffff, 2, 0.08, 0.18, 2); break;
        case FX.blast: burst(x, y, 0.3, 14, 0xffa640, 5, 0.16, 0.45, 4); ring(x, y, a, 0xffc070, 0.35); shake = Math.max(shake, 0.12); break;
        case FX.bolt: bolt(x, y, f.x2[i], f.y2[i]); burst(f.x2[i], f.y2[i], 0.6, 3, 0xbff6ff, 2.5, 0.09, 0.2, 2); break;
        case FX.ult: rig?.play('ult', true); ring(x, y, 3, 0xffe27a, 0.4); break;
        case FX.heal: burst(x, y, 0.6, 10, 0x7dff8a, 1.5, 0.12, 0.7, 4); break;
        case FX.slam: ring(x, y, a, 0x7fe9ff, 0.55); ring(x, y, a * 0.6, 0xffffff, 0.4); burst(x, y, 0.2, 40, 0xbff6ff, 9, 0.18, 0.7, 5); shake = 0.6; break;
        case FX.quake: ring(x, y, a, 0x5ad1ff, 0.5); shake = Math.max(shake, 0.2); break;
        case FX.levelup: ring(x, y, 2.2, 0xffd84a, 0.6); burst(x, y, 0.3, 24, 0xffe27a, 2, 0.12, 0.9, 7); break;
        case FX.evolve: ring(x, y, 4, 0xff6bf0, 0.8); burst(x, y, 0.3, 50, 0xff9cf7, 6, 0.16, 1, 6); break;
        case FX.hurt: rig?.play('hit', true); burst(x, y, 0.8, 5, 0xff4040, 3, 0.1, 0.35); shake = Math.max(shake, 0.18); break;
        case FX.shoot: rig?.play('attack', true); break;
        case FX.cast: rig?.play('attack', true); ring(x, y, 1.6, 0x7fd8ff, 0.3); break;
        default: break;
      }
    }
    f.n = 0;

    /* particles */
    let w = 0;
    for (let i = 0; i < parts.n; i++) {
      parts.life[i] -= dt;
      if (parts.life[i] <= 0) continue;
      parts.vz[i] -= 12 * dt;
      parts.x[i] += parts.vx[i] * dt; parts.y[i] += parts.vy[i] * dt; parts.z[i] = Math.max(0.05, parts.z[i] + parts.vz[i] * dt);
      if (w !== i) for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'life', 'max', 'size', 'r', 'g', 'b']) parts[key][w] = parts[key][i];
      const k = parts.life[w] / parts.max[w];
      dummy.position.set(parts.x[w], parts.z[w], parts.y[w]);
      dummy.rotation.set(k * 6, k * 4, 0);
      dummy.scale.setScalar(parts.size[w] * (0.3 + 0.7 * k));
      dummy.updateMatrix();
      partMesh.setMatrixAt(w, dummy.matrix);
      partMesh.instanceColor.setXYZ(w, parts.r[w], parts.g[w], parts.b[w]);
      w++;
    }
    parts.n = w;
    partMesh.count = w;
    partMesh.instanceMatrix.needsUpdate = true;
    partMesh.instanceColor.needsUpdate = true;
    for (const m of bolts) {
      if (!m.visible) continue;
      m.userData.t -= dt;
      m.material.opacity = Math.max(0, m.userData.t / 0.14);
      if (m.userData.t <= 0) m.visible = false;
    }
    for (const m of rings) {
      if (!m.visible) continue;
      const u = m.userData;
      u.t += dt;
      const k = u.t / u.dur;
      if (k >= 1) { m.visible = false; continue; }
      m.scale.setScalar(u.r * (0.2 + 0.8 * Math.sqrt(k)));
      m.material.opacity = 1 - k;
    }

    renderer.render(scene, camera);
  }

  /* project a world point to screen pixels (for DOM overlays) */
  const pv = new T.Vector3();
  function toScreen(x, y, h, w, hgt) {
    pv.set(x, h, y).project(camera);
    return [(pv.x * 0.5 + 0.5) * w, (-pv.y * 0.5 + 0.5) * hgt];
  }

  /* ---------- abilities ---------- */
  const abilityMeshes = {};
  geometries('abilities').then(geos => {
    const paintMat = vtoon(), flat = new T.MeshBasicMaterial({ vertexColors: true }), line = outlineMaterial(0.025);
    for (const id of ABILITY_IDS) {
      const g = geos[id];
      if (!g) continue;
      const mesh = new T.InstancedMesh(g, g.groups.length > 1 ? [paintMat, flat] : g.userData.paintCount ? paintMat : flat, 16);
      const ink = new T.InstancedMesh(g, line, 16);
      ink.instanceMatrix = mesh.instanceMatrix;
      mesh.count = ink.count = 0;
      mesh.frustumCulled = ink.frustumCulled = false;
      scene.add(mesh, ink);
      abilityMeshes[id] = { mesh, ink, n: 0 };
    }
  }).catch(err => console.warn('abilities', err.message));
  const poolMesh = instanced(new T.CircleGeometry(1, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false }), 12);
  poolMesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(36).fill(1), 3);
  const aimMesh = instanced(new T.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.8, depthWrite: false }), 12);
  const shieldMesh = new T.Mesh(new T.SphereGeometry(0.95, 20, 14), new T.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.25, depthWrite: false }));
  shieldMesh.visible = false;
  scene.add(shieldMesh);
  const poolColor = new T.Color();

  function drawAbilities(s, time) {
    for (const m of Object.values(abilityMeshes)) m.n = 0;
    let pools = 0, aims = 0;
    dummy.rotation.set(0, 0, 0);
    for (const fx of s.effects) {
      const d = fx.def, spec = fx.spec;
      /* a leap leaves its net behind rather than carrying it along */
      if (d.back && fx.kind !== 'field') continue;
      if (spec?.quiet || (fx.kind === 'field' && spec !== d && POOL[fx.id])) {
        if (pools < 12) {
          dummy.position.set(fx.x, 0.045, fx.y); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(fx.r * Math.min(1, fx.t * 5, (fx.dur - fx.t) * 3)); dummy.updateMatrix();
          poolMesh.setMatrixAt(pools, dummy.matrix);
          poolColor.set(POOL[fx.id] || 0xffffff);
          poolMesh.instanceColor.setXYZ(pools++, poolColor.r, poolColor.g, poolColor.b);
        }
        continue;
      }
      const m = abilityMeshes[fx.id];
      if (!m || m.n >= 16) continue;
      let size = fx.r * (FIT[fx.id] || 1), height = 0, tall = null;
      let turn = Math.atan2(Math.cos(fx.dir), Math.sin(fx.dir)) + (d.spin || 0) * fx.t;
      if (fx.kind === 'strike') {
        if (fx.t < fx.delay) {
          /* falls from the sky onto a marked circle */
          const k = fx.t / fx.delay;
          height = (1 - k * k) * 7;
          size *= 0.55 + 0.45 * k;
          if (aims < 12) {
            dummy.position.set(fx.x, 0.05, fx.y); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(fx.r); dummy.updateMatrix();
            aimMesh.setMatrixAt(aims++, dummy.matrix);
          }
        } else size *= 1 + (fx.t - fx.delay) * 0.5 - Math.max(0, fx.t - fx.delay - 0.3) * 5;
      } else if (fx.kind === 'proj') size *= Math.min(1, 0.4 + fx.t * 8);
      else {
        const grow = Math.min(1, fx.t * 5, (fx.dur - fx.t) * 4);
        size *= Math.max(0.01, grow) * (1 + Math.sin(time * 6) * 0.025);
        if (fx.kind === 'buff') turn = time * (d.spin || 1.2);
      }
      /* wide areas stay low enough to see over */
      tall = Math.min(size, LOW[fx.id] || 1.5);
      dummy.position.set(fx.x, height, fx.y);
      dummy.rotation.set(0, turn, 0);
      dummy.scale.set(Math.max(0.01, size), Math.max(0.01, tall), Math.max(0.01, size));
      dummy.updateMatrix();
      m.mesh.setMatrixAt(m.n++, dummy.matrix);
    }
    for (const m of Object.values(abilityMeshes)) { m.mesh.count = m.ink.count = m.n; m.mesh.instanceMatrix.needsUpdate = true; }
    for (const [m, n] of [[poolMesh, pools], [aimMesh, aims]]) { m.count = n; m.instanceMatrix.needsUpdate = true; }
    poolMesh.instanceColor.needsUpdate = true;
    shieldMesh.visible = s.shield > 0;
    shieldMesh.position.set(s.player.x, 0.8, s.player.y);
    shieldMesh.scale.setScalar(1 + Math.sin(time * 8) * 0.04);
  }

  /* ---------- island ---------- */
  let island = '', islandToken = 0;
  function setIsland(id) {
    if (id === island) return;
    island = id;
    const th = ISLANDS[id].theme, u = groundMat.uniforms;
    for (const [k, v] of [['uLandA', th.land[0]], ['uLandB', th.land[1]], ['uPoolA', th.pool[0]], ['uPoolB', th.pool[1]], ['uEdge', th.edge], ['uSpeck', th.speck]]) u[k].value.set(...v);
    scene.background.set(th.sky);
    sun.color.set(th.light);
    hemi.color.set(th.hemi[0]); hemi.groundColor.set(th.hemi[1]);
    hazardMesh.material.color.set(HAZARD_COLOR[id]);
    decor = DECOR[id];
    setProps(id === 'shoals' ? propGeometries() : {});
    const token = ++islandToken;
    geometries(id).then(geos => { if (token === islandToken) setProps(geos); }).catch(err => console.warn('decor', id, err.message));
  }
  setIsland('shoals');

  /* ---------- Blender models ---------- */
  const ready = (async () => {
    const [enemyGeo, bossGeo, gearGeo] = await Promise.all([geometries('enemies'), geometries('bosses'), geometries('gear')]);
    setEnemyGeometry({ ...enemyGeo, ...bossGeo });
    const flat = new T.MeshBasicMaterial({ vertexColors: true });
    const swap = (mesh, name) => {
      const geo = gearGeo[name];
      if (!geo) return;
      mesh.geometry = geo;
      mesh.material = geo.groups.length > 1 ? [vtoon(), flat] : vtoon();
    };
    swap(mineMesh, 'mine'); swap(turretMesh, 'turret'); swap(wispMesh, 'wisp'); swap(stewMesh, 'stew'); swap(phantomMesh, 'phantom');
    swap(shotMeshes[SHOT.crescent], 'crescent'); swap(shotMeshes[SHOT.pan], 'pan'); swap(shotMeshes[SHOT.harpoon], 'harpoon');
    ['shot', 'bolt', 'cannonball'].forEach((name, k) => {
      const geo = gearGeo[name];
      if (!geo) return;
      shotMeshes[k].geometry = geo;
      if (k === 2) shotMeshes[k].material = [vtoon(), new T.MeshBasicMaterial({ vertexColors: true })];
      else shotMeshes[k].material = new T.MeshBasicMaterial({ vertexColors: true });
    });
    ['gem', 'gem_big', 'gem_gold'].forEach((name, k) => { if (gearGeo[name]) gemMeshes[k].geometry = gearGeo[name]; });
    const anchorGltf = await loadGltf('gear');
    const src = anchorGltf.scene.getObjectByName('anchor');
    if (src) {
      anchors.forEach((holder, k) => {
        holder.clear();
        const a = new T.Group();
        const mesh = src.clone();
        mesh.position.set(0, 0, 0);
        a.add(mesh);
        dress(a, 0.02);
        a.rotation.set(Math.PI / 2, 0, 0);
        a.position.z = -0.55;
        holder.add(a);
      });
    }
  })().catch(err => console.warn('models', err.message));

  const setShake = on => { allowShake = on; };
  /* the first thing to give up on a slow phone: the second draw of every enemy */
  const setOutlines = on => {
    if (on === outlines) return;
    outlines = on;
    for (const m of enemyMeshes) m.userData.line.visible = on;
    for (const m of Object.values(props)) m.line.visible = on;
  };

  return { render, resize, setCaptain, setIsland, setShake, setOutlines, toScreen, ready, renderer, setPixelRatio: r => renderer.setPixelRatio(r) };
}
