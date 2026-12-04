/* three.js view of a run. Reads the simulation state; never changes it
   (except `spawnRadius`, which depends on how much of the island the screen shows). */
import * as T from '../../vendor/three.js';
import { ENEMY_TYPES } from '../data/islands.js';
import { FX, SHOT, CAP } from '../sim/run.js';
import { enemyGeometries, propGeometries, buildCaptain, buildAnchor, toon, vtoon } from './models.js';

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

const ENEMY_TINT = { crab: 0xff7a45, gull: 0xffffff, jelly: 0xff9fd2, jellet: 0xff9fd2, brute: 0x9b6bff };

export function createScene(canvas, quality) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: quality.antialias, powerPreference: 'high-performance' });
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.background = new T.Color(0x4fc6d6);
  const camera = new T.PerspectiveCamera(34, 1, 0.5, 200);
  const sun = new T.DirectionalLight(0xfff1d6, 2.2);
  sun.position.set(-6, 14, 8);
  scene.add(sun, sun.target, new T.HemisphereLight(0xcff6ff, 0xe8c78f, 1.3));

  /* ---------- ground ---------- */
  const groundMat = new T.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${GROUND_GLSL}
      uniform float uTime; varying vec2 vW;
      void main(){
        vec2 p = vW;
        float m = fbm(p * 0.045 + vec2(3.7, -1.3));
        float n = fbm(p * 0.35);
        vec3 sand = mix(vec3(0.93, 0.83, 0.62), vec3(0.97, 0.9, 0.72), n);
        sand *= 0.96 + 0.04 * sin(p.x * 2.6 + n * 6.0 + p.y * 0.8);
        vec2 c = floor(p * 1.3); vec2 f = fract(p * 1.3) - 0.5;
        float shell = step(0.965, h21(c)) * smoothstep(0.12, 0.05, length(f + (vec2(h21(c + 7.0), h21(c + 3.0)) - 0.5) * 0.6));
        sand = mix(sand, vec3(1.0, 0.86, 0.82), shell);
        float wet = smoothstep(0.5, 0.56, m);
        sand = mix(sand, sand * vec3(0.82, 0.8, 0.76), wet);
        float water = smoothstep(0.56, 0.6, m);
        float deep = smoothstep(0.6, 0.72, m);
        vec3 sea = mix(vec3(0.33, 0.83, 0.82), vec3(0.12, 0.55, 0.72), deep);
        float ca = sin(p.x * 1.7 + uTime * 1.3 + sin(p.y * 1.3 + uTime)) * sin(p.y * 1.9 - uTime * 1.1 + sin(p.x * 1.1));
        sea += vec3(0.25, 0.3, 0.3) * smoothstep(0.55, 0.95, ca) * (1.0 - deep * 0.6);
        float foam = smoothstep(0.03, 0.0, abs(m - 0.585 - 0.01 * sin(uTime * 2.0 + p.x * 0.7)));
        vec3 col = mix(sand, sea, water);
        col = mix(col, vec3(1.0), foam * 0.85);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const ground = new T.Mesh(new T.PlaneGeometry(110, 110), groundMat);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  /* ---------- decor ---------- */
  const propGeo = propGeometries();
  const propMat = vtoon();
  const PROP_KINDS = ['palm', 'rock', 'coral', 'wreck'];
  const props = Object.fromEntries(PROP_KINDS.map(k => {
    const m = new T.InstancedMesh(propGeo[k], propMat, 220);
    m.count = 0; m.frustumCulled = false;
    scene.add(m);
    return [k, m];
  }));
  const CHUNK = 12;
  let chunkKey = '';
  const dummy = new T.Object3D();
  function placeProps(px, py) {
    const cx = Math.floor(px / CHUNK), cy = Math.floor(py / CHUNK), key = cx + ',' + cy;
    if (key === chunkKey) return;
    chunkKey = key;
    const counts = { palm: 0, rock: 0, coral: 0, wreck: 0 };
    for (let gy = cy - 4; gy <= cy + 4; gy++) {
      for (let gx = cx - 4; gx <= cx + 4; gx++) {
        const n = Math.floor(h21(gx * 1.7, gy * 2.3) * 4);
        for (let k = 0; k < n; k++) {
          const x = (gx + h21(gx + k * 3.1, gy - k)) * CHUNK, y = (gy + h21(gx - k, gy + k * 5.3)) * CHUNK;
          const wet = waterAt(x, y) > 0.565;
          const r = h21(x, y);
          const kind = wet ? (r < 0.75 ? 'coral' : 'rock') : r < 0.55 ? 'palm' : r < 0.85 ? 'rock' : 'wreck';
          const m = props[kind];
          if (counts[kind] >= m.instanceMatrix.count) continue;
          const s = (kind === 'palm' ? 0.55 : 0.8) + h21(y, x) * (kind === 'palm' ? 0.3 : 0.6);
          dummy.position.set(x, wet ? -0.15 : 0, y);
          dummy.rotation.set(0, r * 40, 0);
          dummy.scale.set(s, s, s);
          dummy.updateMatrix();
          m.setMatrixAt(counts[kind]++, dummy.matrix);
        }
      }
    }
    for (const k of PROP_KINDS) { props[k].count = counts[k]; props[k].instanceMatrix.needsUpdate = true; }
  }

  /* ---------- shadows ---------- */
  const shadowMat = new T.MeshBasicMaterial({ color: 0x1b3346, transparent: true, opacity: 0.28, depthWrite: false });
  const shadowGeo = new T.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
  const shadows = new T.InstancedMesh(shadowGeo, shadowMat, CAP.enemies + 8);
  shadows.frustumCulled = false;
  shadows.renderOrder = 1;
  scene.add(shadows);

  /* ---------- enemies ---------- */
  const eGeo = enemyGeometries();
  const eMat = vtoon();
  const jellyMat = vtoon({ transparent: true, opacity: 0.88 });
  const enemyMeshes = ENEMY_TYPES.map(type => {
    const m = new T.InstancedMesh(eGeo[type], type.startsWith('jell') ? jellyMat : eMat, CAP.enemies);
    m.frustumCulled = false;
    m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(CAP.enemies * 3).fill(1), 3);
    scene.add(m);
    return m;
  });
  const enemyCounts = new Array(ENEMY_TYPES.length).fill(0);
  const RADIUS = ENEMY_TYPES.map(t => ({ crab: 0.45, gull: 0.38, jelly: 0.55, jellet: 0.3, brute: 1.05 }[t]));

  /* ---------- player ---------- */
  let captain = null;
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
  ];
  for (const m of shotMeshes) { m.frustumCulled = false; scene.add(m); }
  const gemMesh = new T.InstancedMesh(new T.OctahedronGeometry(0.2, 0).scale(1, 1.5, 1), new T.MeshToonMaterial({ color: 0xffffff, emissive: 0x135a66, gradientMap: eMat.gradientMap }), CAP.gems);
  gemMesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(CAP.gems * 3).fill(1), 3);
  gemMesh.frustumCulled = false;
  scene.add(gemMesh);
  const gemCol = [new T.Color(0x4ff0d8), new T.Color(0x5fa8ff), new T.Color(0xffc94a)];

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
  let shake = 0, camX = 0, camY = 0, viewH = 8;
  const camDir = new T.Vector3(0, 1, 0.95).normalize();
  function resize(w, h, state) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    viewH = Math.max(7, 5.6 / camera.aspect);
    camera.updateProjectionMatrix();
    if (state) state.spawnRadius = Math.max(viewH, viewH * camera.aspect) * 1.25 + 2;
  }

  function setCaptain(crew) {
    if (captain) scene.remove(captain);
    captain = buildCaptain(crew);
    scene.add(captain);
  }

  /* ---------- per frame ---------- */
  function render(s, dt, time) {
    const p = s.player;
    groundMat.uniforms.uTime.value = time;
    halo.material.uniforms.uTime.value = time;
    ground.position.set(Math.round(p.x / 10) * 10, 0, Math.round(p.y / 10) * 10);
    placeProps(p.x, p.y);
    camX += (p.x - camX) * Math.min(1, dt * 8);
    camY += (p.y - camY) * Math.min(1, dt * 8);
    shake = Math.max(0, shake - dt * 2.5);
    const dist = viewH / Math.tan((camera.fov * Math.PI) / 360);
    const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
    camera.position.set(camX + camDir.x * dist + sx, camDir.y * dist, camY + camDir.z * dist + sy);
    camera.lookAt(camX + sx, 0, camY + sy);
    sun.position.set(camX - 6, 14, camY + 8);
    sun.target.position.set(camX, 0, camY);

    /* captain */
    let sh = 0;
    if (captain) {
      const u = captain.userData;
      captain.position.set(p.x, 0, p.y);
      const target = Math.atan2(p.fx, p.fy);
      let d = target - captain.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      captain.rotation.y += d * Math.min(1, dt * 14);
      const w = p.moving ? Math.sin(time * 13) : 0;
      u.legs[0].rotation.x = w * 0.7; u.legs[1].rotation.x = -w * 0.7;
      u.arms[0].rotation.x = -w * 0.6; u.arms[1].rotation.x = w * 0.6;
      u.body.position.y = p.moving ? Math.abs(Math.sin(time * 13)) * 0.06 : Math.sin(time * 2.5) * 0.015;
      u.body.rotation.x = p.moving ? 0.12 : 0;
      const hurtBlink = p.hurt > 0 && p.hurt < 0.5 && Math.floor(time * 20) % 2 === 0;
      captain.visible = !hurtBlink;
      if (p.ultFlash > 0) { u.arms[0].rotation.x = u.arms[1].rotation.x = -2.6; }
      dummy.position.set(p.x, 0.02, p.y); dummy.rotation.set(0, 0, 0); dummy.scale.set(0.42, 1, 0.42); dummy.updateMatrix();
      shadows.setMatrixAt(sh++, dummy.matrix);
    }

    /* weapons */
    let ai = 0, haloOn = false;
    for (const w of s.weapons) {
      if (w.id === 'anchor' || w.id === 'leviathan') {
        const size = w.id === 'leviathan' ? 1.35 : 1;
        for (let k = 0; k < w.count && ai < 4; k++, ai++) {
          const a = anchors[ai], c = chains[ai];
          const ax = w.pts[k * 2], ay = w.pts[k * 2 + 1];
          a.visible = c.visible = true;
          a.position.set(ax, 0.55, ay);
          a.rotation.y = Math.atan2(ax - p.x, ay - p.y) + Math.PI;
          a.scale.setScalar(size * (0.9 + (s.stats.area - 1) * 0.6));
          const mx = (ax + p.x) / 2, my = (ay + p.y) / 2, len = Math.hypot(ax - p.x, ay - p.y);
          c.position.set(mx, 0.6, my);
          c.rotation.set(0, -Math.atan2(ay - p.y, ax - p.x), 0);
          c.scale.set(len, 1, 1);
        }
      } else if (w.id === 'halo' && w.radius) {
        haloOn = true;
        halo.position.x = p.x; halo.position.z = p.y;
        halo.scale.setScalar(w.radius);
      }
    }
    for (; ai < 4; ai++) anchors[ai].visible = chains[ai].visible = false;
    halo.visible = haloOn;

    /* enemies */
    const e = s.enemies, counts = enemyCounts.fill(0);
    for (let i = 0; i < e.n; i++) {
      const t = e.type[i], m = enemyMeshes[t], k = counts[t]++;
      const ph = e.phase[i];
      const type = ENEMY_TYPES[t];
      let y = 0, sx = 1, sy = 1;
      if (type === 'gull') { y = 0.9 + Math.sin(time * 4 + ph) * 0.15; sx = 1 + Math.sin(time * 16 + ph) * 0.3; }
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
        const r = RADIUS[t] * (type === 'gull' ? 0.8 : 1.1);
        dummy.position.set(e.x[i], 0.02, e.y[i]); dummy.rotation.set(0, 0, 0); dummy.scale.set(r, 1, r); dummy.updateMatrix();
        shadows.setMatrixAt(sh++, dummy.matrix);
      }
    }
    enemyMeshes.forEach((m, t) => { m.count = counts[t]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
    shadows.count = sh;
    shadows.instanceMatrix.needsUpdate = true;

    /* shots */
    const sc = [0, 0, 0], shots = s.shots;
    for (let i = 0; i < shots.n; i++) {
      const kind = shots.kind[i], m = shotMeshes[kind], k = sc[kind]++;
      dummy.position.set(shots.x[i], 0.6 + shots.z[i], shots.y[i]);
      dummy.rotation.set(0, kind === SHOT.storm ? Math.atan2(shots.vx[i], shots.vy[i]) : 0, 0);
      dummy.scale.setScalar(kind === SHOT.cannon ? 1 + shots.z[i] * 0.08 : 1);
      dummy.updateMatrix();
      m.setMatrixAt(k, dummy.matrix);
    }
    shotMeshes.forEach((m, k) => { m.count = sc[k]; m.instanceMatrix.needsUpdate = true; });

    /* gems */
    const g = s.gems;
    for (let i = 0; i < g.n; i++) {
      dummy.position.set(g.x[i], 0.35 + Math.sin(time * 3 + i) * 0.08, g.y[i]);
      dummy.rotation.set(0, time * 2 + i, 0);
      const v = g.v[i];
      dummy.scale.setScalar(v >= 10 ? 1.8 : v >= 2 ? 1.25 : 1);
      dummy.updateMatrix();
      gemMesh.setMatrixAt(i, dummy.matrix);
      const c = gemCol[v >= 10 ? 2 : v >= 2 ? 1 : 0];
      gemMesh.instanceColor.setXYZ(i, c.r, c.g, c.b);
    }
    gemMesh.count = g.n;
    gemMesh.instanceMatrix.needsUpdate = true;
    gemMesh.instanceColor.needsUpdate = true;

    /* effects from the simulation */
    const f = s.fx;
    for (let i = 0; i < f.n; i++) {
      const x = f.x[i], y = f.y[i], a = f.a[i];
      switch (f.type[i]) {
        case FX.pop: burst(x, y, 0.4, ENEMY_TYPES[a] === 'brute' ? 26 : 6, ENEMY_TINT[ENEMY_TYPES[a]], 3.5, 0.13, 0.5); break;
        case FX.hit: if (Math.random() < 0.5) burst(x, y, 0.5, 1, 0xffffff, 2, 0.08, 0.18, 2); break;
        case FX.blast: burst(x, y, 0.3, 14, 0xffa640, 5, 0.16, 0.45, 4); ring(x, y, a, 0xffc070, 0.35); shake = Math.max(shake, 0.12); break;
        case FX.slam: ring(x, y, a, 0x7fe9ff, 0.55); ring(x, y, a * 0.6, 0xffffff, 0.4); burst(x, y, 0.2, 40, 0xbff6ff, 9, 0.18, 0.7, 5); shake = 0.6; break;
        case FX.quake: ring(x, y, a, 0x5ad1ff, 0.5); shake = Math.max(shake, 0.2); break;
        case FX.levelup: ring(x, y, 2.2, 0xffd84a, 0.6); burst(x, y, 0.3, 24, 0xffe27a, 2, 0.12, 0.9, 7); break;
        case FX.evolve: ring(x, y, 4, 0xff6bf0, 0.8); burst(x, y, 0.3, 50, 0xff9cf7, 6, 0.16, 1, 6); break;
        case FX.hurt: burst(x, y, 0.8, 5, 0xff4040, 3, 0.1, 0.35); shake = Math.max(shake, 0.18); break;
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

  return { render, resize, setCaptain, toScreen, renderer, setPixelRatio: r => renderer.setPixelRatio(r) };
}
