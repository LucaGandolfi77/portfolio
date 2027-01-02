/* Spoon River — sky, aerial perspective and depth layers (procedural).
 *
 * - Gradient sky dome that follows the camera (zenith / horizon / afterglow), moon or rising sun disc, stars.
 * - Layered distant scenery with its own soft fog and valley haze: treeline ring, an original
 *   prairie village across the river with lit windows, and two far ridges.
 * - Low ground mist sheets, wind-swayed grass tufts recycled around the player.
 * - Quality tiers (high / medium / low) with an automatic pick and reduced-motion support.
 * - Static batching helper that merges cloned GLB meshes per material and spatial chunk.
 */
import * as T from '../../vendor/three.js';
import { film, FILM_GLSL } from './film.js';
import { weatherize } from './surface.js';
import { leafy } from './assets.js';
import { texture } from './textures.js';

/* --------------------------------------------------------------------------------------------
 * Atmospheres
 * ------------------------------------------------------------------------------------------ */
export const ATMOSPHERES = {
  dusk: {
    zenith: 0x0e1430, horizon: 0x3a2c48, fog: 0x2f2740, fogDensity: 0.0118,
    glowCol: 0xff7a3c, glowStr: 0.62, glowDir: [-0.86, 0.04, -0.5],
    discCol: 0xfff0d2, discDir: [-0.34, 0.34, -0.88], discSize: 1.0, discGlow: 0.55,
    stars: 0.5,
    hemiSky: 0x7b8fc6, hemiGround: 0x3b3029, hemiInt: 0.66,
    keyCol: 0xffc496, keyInt: 1.05, keyPos: [-36, 28, -68],
    fillCol: 0x9fb4e8, fillInt: 0.32,
    lanternInt: 5.2, exposure: 1.12, mist: 0.13, envInt: 0.42, windows: 1.0,
    riverCol: 0x2a3550, silhouette: 0x141526, ground: 0x17171f,
  },
  night: {
    zenith: 0x02050e, horizon: 0x15203a, fog: 0x121a2e, fogDensity: 0.0142,
    glowCol: 0x4f6db8, glowStr: 0.38, glowDir: [-0.3, 0.42, -0.86],
    discCol: 0xeef3ff, discDir: [-0.3, 0.42, -0.86], discSize: 1.05, discGlow: 0.75,
    stars: 1.0,
    hemiSky: 0x4b6399, hemiGround: 0x1a1d27, hemiInt: 0.5,
    keyCol: 0xaec8ff, keyInt: 0.98, keyPos: [-28, 34, -70],
    fillCol: 0x7f97d6, fillInt: 0.3,
    lanternInt: 6.4, exposure: 1.16, mist: 0.22, envInt: 0.32, windows: 0.55,
    riverCol: 0x17243b, silhouette: 0x070a14, ground: 0x0a0d16,
  },
  dawn: {
    zenith: 0x4a6896, horizon: 0xd29a88, fog: 0xa88290, fogDensity: 0.0158,
    glowCol: 0xffb36e, glowStr: 0.95, glowDir: [0.9, 0.05, -0.42],
    discCol: 0xfff2d8, discDir: [0.88, 0.09, -0.46], discSize: 1.7, discGlow: 1.0,
    stars: 0.06,
    hemiSky: 0xf2c4a2, hemiGround: 0x4b4038, hemiInt: 0.9,
    keyCol: 0xffc18a, keyInt: 1.65, keyPos: [64, 13, -30],
    fillCol: 0xc9b6d8, fillInt: 0.28,
    lanternInt: 2.8, exposure: 1.0, mist: 0.4, envInt: 0.58, windows: 0.2,
    riverCol: 0x8b7f98, silhouette: 0x56485c, ground: 0x4a3f4c,
  },
  // A hushed, overcast October day: only reached through the living hours
  day: {
    zenith: 0x5f7f9e, horizon: 0xc3c1b4, fog: 0xa9adaa, fogDensity: 0.0098,
    glowCol: 0xffe6bc, glowStr: 0.3, glowDir: [0.2, 0.6, -0.7],
    discCol: 0xfffaf0, discDir: [0.2, 0.75, -0.62], discSize: 1.3, discGlow: 0.8,
    stars: 0,
    hemiSky: 0xc9d6e2, hemiGround: 0x5a5244, hemiInt: 1.15,
    keyCol: 0xfff0d6, keyInt: 1.7, keyPos: [26, 58, -34],
    fillCol: 0xc6d2de, fillInt: 0.3,
    lanternInt: 1.4, exposure: 0.98, mist: 0.06, envInt: 0.6, windows: 0,
    riverCol: 0x7f929c, silhouette: 0x65716e, ground: 0x59594e,
  },
};

const COLOR_KEYS = ['zenith', 'horizon', 'fog', 'glowCol', 'discCol', 'hemiSky', 'hemiGround', 'keyCol', 'fillCol', 'riverCol', 'silhouette', 'ground'];
const SCALAR_KEYS = ['fogDensity', 'glowStr', 'discSize', 'discGlow', 'stars', 'hemiInt', 'keyInt', 'fillInt', 'lanternInt', 'exposure', 'mist', 'envInt', 'windows'];
const VECTOR_KEYS = ['glowDir', 'discDir', 'keyPos'];

const tmpColor = new T.Color();
const tmpVector = new T.Vector3();

/** A live, smoothly interpolated copy of one atmosphere. */
export function createLiveAtmosphere(initialKey) {
  const src = ATMOSPHERES[initialKey] || ATMOSPHERES.dusk;
  const live = { key: initialKey };
  const target = { key: initialKey };
  for (const k of COLOR_KEYS) { live[k] = new T.Color(src[k]); target[k] = new T.Color(src[k]); }
  for (const k of SCALAR_KEYS) { live[k] = src[k]; target[k] = src[k]; }
  for (const k of VECTOR_KEYS) { live[k] = new T.Vector3(...src[k]); target[k] = new T.Vector3(...src[k]); }
  return {
    live,
    setTarget(key) {
      const a = ATMOSPHERES[key] || ATMOSPHERES.dusk;
      target.key = key;
      live.key = key;
      for (const k of COLOR_KEYS) target[k].setHex(a[k]);
      for (const k of SCALAR_KEYS) target[k] = a[k];
      for (const k of VECTOR_KEYS) target[k].set(...a[k]);
    },
    /** Living hours: aim between two atmospheres, with the disc and the town windows set by the clock. */
    setBlend({ from, to, t, key }, disc, windows) {
      const a = ATMOSPHERES[from], b = ATMOSPHERES[to];
      target.key = live.key = key;
      for (const k of COLOR_KEYS) target[k].setHex(a[k]).lerp(tmpColor.setHex(b[k]), t);
      for (const k of SCALAR_KEYS) target[k] = a[k] + (b[k] - a[k]) * t;
      for (const k of VECTOR_KEYS) target[k].set(...a[k]).lerp(tmpVector.set(...b[k]), t);
      target.discDir.set(...disc.dir);
      target.discSize *= 0.35 + disc.fade * 0.65;
      target.discGlow *= disc.fade;
      target.windows = windows;
      // While the disc is out of sight, move it at once instead of dragging it across the sky
      if (disc.fade < 0.02) { live.discDir.copy(target.discDir); live.discGlow = 0; }
    },
    step(alpha) {
      for (const k of COLOR_KEYS) live[k].lerp(target[k], alpha);
      for (const k of SCALAR_KEYS) live[k] += (target[k] - live[k]) * alpha;
      for (const k of VECTOR_KEYS) live[k].lerp(target[k], alpha);
    },
  };
}

/* --------------------------------------------------------------------------------------------
 * Quality tiers & motion preferences
 * ------------------------------------------------------------------------------------------ */
export const QUALITY_PRESETS = {
  high: { pixelCap: 2, shadows: true, shadowSize: 2048, shadowBound: 30, grass: 5200, lod: 30, post: { samples: 4, ao: true, bloom: 0.55 }, mist: 14, leaves: 110, motes: 120, lights: 6, env: true, sky: true, drops: 2600, puddles: 60, epitaphs: 12 },
  medium: { pixelCap: 1.5, shadows: true, shadowSize: 1024, shadowBound: 26, grass: 2400, lod: 20, post: { samples: 2, ao: false, bloom: 0.5 }, mist: 8, leaves: 70, motes: 80, lights: 4, env: true, sky: true, drops: 1400, puddles: 36, epitaphs: 8 },
  low: { pixelCap: 1, shadows: false, shadowSize: 512, shadowBound: 24, grass: 700, lod: 10, post: null, mist: 4, leaves: 36, motes: 46, lights: 3, env: false, sky: false, drops: 600, puddles: 14, epitaphs: 5 },
};

export function detectQualityTier() {
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  if (memory <= 2 || cores <= 2) return 'low';
  if (coarse || cores < 6) return 'medium';
  return 'high';
}

export function resolveQuality(mode) {
  return QUALITY_PRESETS[mode] ? mode : detectQualityTier();
}

export function prefersReducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/* --------------------------------------------------------------------------------------------
 * Small procedural textures
 * ------------------------------------------------------------------------------------------ */
function canvasTex(size, draw, { repeat = false, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new T.CanvasTexture(c);
  if (srgb) tex.colorSpace = T.SRGBColorSpace;
  if (repeat) { tex.wrapS = tex.wrapT = T.RepeatWrapping; }
  tex.needsUpdate = true;
  return tex;
}

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeMistTexture() {
  return canvasTex(128, (ctx, n) => {
    const rnd = seeded(7);
    ctx.clearRect(0, 0, n, n);
    for (let i = 0; i < 26; i++) {
      const x = n * (0.2 + rnd() * 0.6), y = n * (0.2 + rnd() * 0.6), r = n * (0.12 + rnd() * 0.22);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.22)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, n, n);
    }
    // feather the square edge away
    const edge = ctx.createRadialGradient(n / 2, n / 2, n * 0.28, n / 2, n / 2, n * 0.5);
    edge.addColorStop(0, 'rgba(0,0,0,0)');
    edge.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, n, n);
  });
}

/* --------------------------------------------------------------------------------------------
 * Sky dome, celestial disc and stars (follow the camera)
 * ------------------------------------------------------------------------------------------ */
const SKY_VERT = /* glsl */`
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }
`;
const SKY_FRAG = /* glsl */`
  ${FILM_GLSL}
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uGlowCol;
  uniform vec3 uGlowDir;
  uniform float uGlowStr;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.5));
    col = mix(col, uHorizon * 0.82, clamp(-h * 4.0, 0.0, 1.0));
    float g = max(dot(d, normalize(uGlowDir)), 0.0);
    float band = exp(-abs(h - 0.02) * 10.0);
    col += uGlowCol * uGlowStr * (pow(g, 6.0) * 0.55 + pow(g, 2.0) * band * 0.55 + band * 0.08);
    gl_FragColor = vec4(toScene(col), 1.0);
    #include <colorspace_fragment>
  }
`;

export function createSky(scene, glowTex, live) {
  const group = new T.Group();
  group.renderOrder = -10;
  scene.add(group);

  const uniforms = {
    ...film,
    uZenith: { value: live.zenith.clone() },
    uHorizon: { value: live.horizon.clone() },
    uGlowCol: { value: live.glowCol.clone() },
    uGlowDir: { value: live.glowDir.clone() },
    uGlowStr: { value: live.glowStr },
  };
  const skyMat = new T.ShaderMaterial({
    uniforms,
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: T.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    toneMapped: false,
  });
  const dome = new T.Mesh(new T.SphereGeometry(480, 32, 16), skyMat);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  group.add(dome);

  // Celestial disc (moon at dusk/night, low sun at dawn) + soft glow sprite
  const discMat = new T.MeshBasicMaterial({ color: live.discCol.clone(), fog: false, toneMapped: false, depthWrite: false });
  const disc = new T.Mesh(new T.CircleGeometry(9, 32), discMat);
  disc.renderOrder = -8;
  group.add(disc);
  const discGlowMat = new T.SpriteMaterial({ map: glowTex, color: 0xffe2b0, transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending, fog: false, toneMapped: false });
  const discGlow = new T.Sprite(discGlowMat);
  discGlow.renderOrder = -7;
  group.add(discGlow);

  // Stars
  const starCount = 520;
  const rnd = seeded(1915);
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = rnd() * Math.PI * 2;
    const y = 0.06 + Math.pow(rnd(), 0.7) * 0.94;
    const r = Math.sqrt(1 - y * y);
    starPos[i * 3] = Math.cos(theta) * r * 440;
    starPos[i * 3 + 1] = y * 440;
    starPos[i * 3 + 2] = Math.sin(theta) * r * 440;
    const warm = rnd();
    const b = 0.55 + rnd() * 0.45;
    starCol[i * 3] = b * (warm > 0.8 ? 1.0 : 0.85);
    starCol[i * 3 + 1] = b * 0.9;
    starCol[i * 3 + 2] = b * (warm > 0.8 ? 0.75 : 1.0);
  }
  const starGeo = new T.BufferGeometry();
  starGeo.setAttribute('position', new T.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new T.BufferAttribute(starCol, 3));
  const starMat = new T.PointsMaterial({ size: 2.6, map: glowTex, vertexColors: true, transparent: true, opacity: live.stars, depthWrite: false, depthTest: true, blending: T.AdditiveBlending, fog: false, sizeAttenuation: true, toneMapped: false });
  const stars = new T.Points(starGeo, starMat);
  stars.renderOrder = -9;
  stars.frustumCulled = false;
  group.add(stars);

  // Rare shooting star (night/dusk only, off with reduced motion)
  const meteorMat = new T.MeshBasicMaterial({ color: 0xfff6e0, transparent: true, opacity: 0, depthWrite: false, depthTest: true, blending: T.AdditiveBlending, fog: false, toneMapped: false });
  const meteor = new T.Mesh(new T.PlaneGeometry(26, 0.5), meteorMat);
  meteor.renderOrder = -7;
  group.add(meteor);
  const meteorState = { t: -1, wait: 9, from: new T.Vector3(), to: new T.Vector3() };

  const tmp = new T.Vector3();

  function update(camera, dt, { reducedMotion = false, cloud = 0 } = {}) {
    const veil = 1 - cloud * 0.9;
    group.position.copy(camera.position);
    uniforms.uZenith.value.copy(live.zenith);
    uniforms.uHorizon.value.copy(live.horizon);
    uniforms.uGlowCol.value.copy(live.glowCol);
    uniforms.uGlowDir.value.copy(live.glowDir);
    uniforms.uGlowStr.value = live.glowStr * (1 - cloud * 0.55);
    uniforms.uZenith.value.lerp(live.horizon, cloud * 0.55);

    tmp.copy(live.discDir).normalize();
    disc.position.copy(tmp).multiplyScalar(400);
    disc.lookAt(0, 0, 0);
    disc.scale.setScalar(live.discSize);
    // with bloom the disc is a light, not a painted circle, and needs less of a painted halo
    const linear = film.uLinear.value > 0.5;
    discMat.color.copy(live.discCol).multiplyScalar(linear ? 2.6 : 1);
    discGlow.position.copy(tmp).multiplyScalar(395);
    discGlow.scale.setScalar(110 * live.discSize);
    discGlowMat.opacity = live.discGlow * (1 - cloud * 0.6) * (linear ? 0.5 : 1);
    disc.visible = live.discGlow > 0.03 && cloud < 0.8;
    discGlowMat.color.copy(live.discCol).lerp(live.glowCol, 0.35);

    const starlight = live.stars * veil;
    starMat.opacity = starlight;
    stars.visible = starlight > 0.03;

    // shooting star
    if (reducedMotion || starlight < 0.35) {
      meteorMat.opacity = 0;
      return;
    }
    if (meteorState.t < 0) {
      meteorState.wait -= dt;
      if (meteorState.wait <= 0) {
        const a = Math.random() * Math.PI * 2;
        meteorState.from.set(Math.cos(a) * 300, 220 + Math.random() * 100, Math.sin(a) * 300);
        meteorState.to.copy(meteorState.from).add(tmp.set(-Math.sin(a) * 160, -70, Math.cos(a) * 160));
        meteorState.t = 0;
      }
      meteorMat.opacity = 0;
    } else {
      meteorState.t += dt / 0.9;
      const t = meteorState.t;
      meteor.position.lerpVectors(meteorState.from, meteorState.to, t);
      meteor.lookAt(0, 0, 0);
      const dir = tmp.copy(meteorState.to).sub(meteorState.from);
      meteor.rotation.z = Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) * 0.6;
      meteorMat.opacity = Math.sin(Math.min(1, t) * Math.PI) * 0.8 * live.stars;
      if (t >= 1) { meteorState.t = -1; meteorState.wait = 14 + Math.random() * 22; }
    }
  }

  /** A tiny scene used to bake an environment map for the current sky. */
  function makeEnvScene(atmo) {
    const envScene = new T.Scene();
    const mat = skyMat.clone();
    mat.depthTest = true;
    mat.uniforms.uLinear.value = 0;
    mat.uniforms.uZenith.value = new T.Color(atmo.zenith);
    mat.uniforms.uHorizon.value = new T.Color(atmo.horizon);
    mat.uniforms.uGlowCol.value = new T.Color(atmo.glowCol);
    mat.uniforms.uGlowDir.value = new T.Vector3(...atmo.glowDir);
    mat.uniforms.uGlowStr.value = atmo.glowStr;
    const s = new T.Mesh(new T.SphereGeometry(50, 24, 12), mat);
    envScene.add(s);
    // a warm patch for the disc so metals pick up a highlight
    const discM = new T.Mesh(new T.CircleGeometry(5 * atmo.discSize, 16), new T.MeshBasicMaterial({ color: new T.Color(atmo.discCol).multiplyScalar(6) }));
    discM.position.set(...atmo.discDir).normalize().multiplyScalar(45);
    discM.lookAt(0, 0, 0);
    envScene.add(discM);
    // dark ground hemisphere
    const ground = new T.Mesh(new T.CircleGeometry(48, 24), new T.MeshBasicMaterial({ color: new T.Color(atmo.ground) }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2;
    envScene.add(ground);
    return { envScene, dispose() { s.geometry.dispose(); mat.dispose(); discM.geometry.dispose(); discM.material.dispose(); ground.geometry.dispose(); ground.material.dispose(); } };
  }

  return { group, update, makeEnvScene };
}

/* --------------------------------------------------------------------------------------------
 * Distant layered scenery with its own aerial perspective & valley haze
 * ------------------------------------------------------------------------------------------ */
const SIL_VERT = /* glsl */`
  attribute float shade;
  varying float vDist;
  varying float vY;
  varying float vShade;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vY = wp.y;
    vShade = shade;
    vec4 mv = viewMatrix * wp;
    vDist = length(mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const SIL_FRAG = /* glsl */`
  ${FILM_GLSL}
  uniform vec3 uColor;
  uniform vec3 uFog;
  uniform float uDensity;
  uniform float uMaxFog;
  uniform float uHazeLow;
  uniform float uHazeHigh;
  varying float vDist;
  varying float vY;
  varying float vShade;
  void main() {
    vec3 col = uColor * (0.75 + vShade * 0.5);
    float f = 1.0 - exp(-pow(uDensity * vDist, 2.0));
    float haze = 1.0 - smoothstep(uHazeLow, uHazeHigh, vY);
    f = clamp(max(f * uMaxFog, haze * 0.92), 0.0, 1.0);
    gl_FragColor = vec4(toScene(mix(col, uFog, f)), 1.0);
    #include <colorspace_fragment>
  }
`;

function silhouetteMaterial(shared, { density, maxFog, hazeLow, hazeHigh, tint = 1 }) {
  const color = new T.Color();
  const mat = new T.ShaderMaterial({
    uniforms: {
      ...film,
      uColor: { value: color },
      uFog: shared.uFog,
      uDensity: { value: density },
      uMaxFog: { value: maxFog },
      uHazeLow: { value: hazeLow },
      uHazeHigh: { value: hazeHigh },
    },
    vertexShader: SIL_VERT,
    fragmentShader: SIL_FRAG,
    fog: false,
    toneMapped: false,
  });
  mat.userData.tint = tint;
  return mat;
}

function withShade(geo, shade) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const n = g.attributes.position.count;
  const arr = new Float32Array(n);
  arr.fill(shade);
  g.setAttribute('shade', new T.BufferAttribute(arr, 1));
  return g;
}

function ridgeRing(radius, minH, maxH, seed, baseY, segments = 160) {
  const rnd = seeded(seed);
  const phases = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  const pos = [];
  const shade = [];
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const h = a => {
      const n = Math.sin(a * 3 + phases[0]) * 0.5 + Math.sin(a * 7 + phases[1]) * 0.3 + Math.sin(a * 17 + phases[2]) * 0.2;
      return baseY + minH + (maxH - minH) * (n * 0.5 + 0.5);
    };
    const x0 = Math.cos(a0) * radius, z0 = Math.sin(a0) * radius;
    const x1 = Math.cos(a1) * radius, z1 = Math.sin(a1) * radius;
    const y0 = h(a0), y1 = h(a1);
    const bottom = baseY - 30;
    pos.push(x0, bottom, z0, x1, bottom, z1, x1, y1, z1, x0, bottom, z0, x1, y1, z1, x0, y0, z0);
    shade.push(0, 0, 1, 0, 1, 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('shade', new T.Float32BufferAttribute(shade, 1));
  return g;
}

function treelineGeometry(cx, cz, rMin, rMax, count, seed, baseY, keep = () => true) {
  const rnd = seeded(seed);
  const parts = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rnd() * 0.04;
    const r = rMin + rnd() * (rMax - rMin);
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    if (!keep(x, z)) continue;
    const tall = 6 + rnd() * 9;
    const tone = 0.35 + rnd() * 0.6;
    if (rnd() < 0.42) {
      // a conifer: three ragged skirts on a spire
      const w = 1.7 + rnd() * 1.3;
      for (let k = 0; k < 3; k++) {
        const g = new T.ConeGeometry(w * (1 - k * 0.26), tall * 0.52, 9, 1, true);
        const at = g.attributes.position;
        for (let v = 0; v < at.count; v++) if (at.getY(v) < 0) at.setXYZ(v, at.getX(v) * (0.72 + rnd() * 0.5), at.getY(v) - rnd() * 0.8, at.getZ(v) * (0.72 + rnd() * 0.5));
        g.translate(x, baseY + 2.6 + tall * (0.24 + k * 0.25), z);
        parts.push(withShade(g, tone * 0.8));
      }
    } else {
      // a broad crown: a few boughs of foliage with broken edges
      const r = 2.4 + rnd() * 1.9;
      for (let k = 0; k < 5; k++) {
        const g = new T.IcosahedronGeometry(r * (k ? 0.5 + rnd() * 0.25 : 0.85), 1);
        const at = g.attributes.position;
        for (let v = 0; v < at.count; v++) {
          const n = 1 + 0.17 * Math.sin(at.getX(v) * 5.1 + k * 2 + i) * Math.cos(at.getY(v) * 4.3 + at.getZ(v) * 3.7);
          at.setXYZ(v, at.getX(v) * n, at.getY(v) * n * 0.82, at.getZ(v) * n);
        }
        const q = k * 1.6 + i;
        g.translate(x + (k ? Math.cos(q) * r * 0.75 : 0), baseY + tall * 0.75 + (k ? (rnd() - 0.45) * r * 0.9 : 0), z + (k ? Math.sin(q) * r * 0.75 : 0));
        parts.push(withShade(g, tone + (k % 2) * 0.12));
      }
    }
    const trunk = new T.CylinderGeometry(0.35, 0.5, 6, 4);
    trunk.translate(x, baseY, z);
    parts.push(withShade(trunk, 0.1));
  }
  return T.mergeGeometries(parts, false);
}

/** An original 1910s prairie river town: frame houses, a church, a grain elevator and a water tower. */
function villageGeometry(baseY, seed) {
  const rnd = seeded(seed);
  const parts = [];
  const windows = [];
  const house = (x, z, w, d, h, rot) => {
    const body = new T.BoxGeometry(w, h, d);
    body.translate(0, h / 2, 0);
    const roofShape = new T.Shape();
    roofShape.moveTo(-w / 2 - 0.3, 0);
    roofShape.lineTo(0, h * 0.55);
    roofShape.lineTo(w / 2 + 0.3, 0);
    roofShape.lineTo(-w / 2 - 0.3, 0);
    const roof = new T.ExtrudeGeometry(roofShape, { depth: d + 0.4, bevelEnabled: false });
    roof.translate(0, h, -d / 2 - 0.2);
    for (const g of [body, roof]) {
      g.rotateY(rot);
      g.translate(x, baseY, z);
    }
    parts.push(withShade(body, 0.45 + rnd() * 0.3), withShade(roof, 0.15));
    const nWin = 1 + Math.floor(rnd() * 3);
    for (let i = 0; i < nWin; i++) {
      const lx = (rnd() - 0.5) * w * 0.7;
      const ly = h * (0.3 + rnd() * 0.45);
      const lz = d / 2 + 0.05;
      const cs = Math.cos(rot), sn = Math.sin(rot);
      windows.push(x + lx * cs + lz * sn, baseY + ly, z - lx * sn + lz * cs);
    }
  };
  // Main street rows facing the river (south)
  for (let i = 0; i < 22; i++) {
    const x = -78 + i * 6.4 + (rnd() - 0.5) * 2;
    const z = -150 - rnd() * 6 - (i % 3) * 5;
    house(x, z, 4 + rnd() * 2.5, 4 + rnd() * 2, 3.2 + rnd() * 2.8, (rnd() - 0.5) * 0.25);
  }
  for (let i = 0; i < 14; i++) {
    const x = -60 + i * 8 + (rnd() - 0.5) * 3;
    house(x, -172 - rnd() * 8, 4 + rnd() * 3, 4 + rnd() * 2, 3.5 + rnd() * 3, (rnd() - 0.5) * 0.3);
  }
  // Church with steeple
  const nave = new T.BoxGeometry(7, 7, 12);
  nave.translate(-22, baseY + 3.5, -160);
  const tower = new T.BoxGeometry(3, 13, 3);
  tower.translate(-22, baseY + 6.5, -153.5);
  const spire = new T.ConeGeometry(2.3, 9, 4);
  spire.rotateY(Math.PI / 4);
  spire.translate(-22, baseY + 17.5, -153.5);
  parts.push(withShade(nave, 0.5), withShade(tower, 0.55), withShade(spire, 0.25));
  windows.push(-22, baseY + 9, -152, -24.2, baseY + 3.2, -154.2, -19.8, baseY + 3.2, -154.2);
  // Grain elevator
  const elev = new T.BoxGeometry(6, 20, 6);
  elev.translate(30, baseY + 10, -166);
  const elevCap = new T.BoxGeometry(4, 4, 4);
  elevCap.translate(30, baseY + 22, -166);
  parts.push(withShade(elev, 0.4), withShade(elevCap, 0.3));
  // Water tower
  const tank = new T.CylinderGeometry(3.2, 3.2, 4, 10);
  tank.translate(-52, baseY + 15, -168);
  const tankRoof = new T.ConeGeometry(3.4, 2, 10);
  tankRoof.translate(-52, baseY + 18, -168);
  parts.push(withShade(tank, 0.45), withShade(tankRoof, 0.2));
  for (const [lx, lz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) {
    const leg = new T.CylinderGeometry(0.25, 0.25, 14, 4);
    leg.translate(-52 + lx, baseY + 7, -168 + lz);
    parts.push(withShade(leg, 0.1));
  }
  return { geometry: T.mergeGeometries(parts, false), windows: new Float32Array(windows) };
}

export function createDistantScenery(scene, glowTex, live) {
  const shared = { uFog: { value: new T.Color() } };
  const mats = [];
  const add = (geo, opts) => {
    const mat = silhouetteMaterial(shared, opts);
    mats.push(mat);
    const mesh = new T.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -5;
    scene.add(mesh);
    return mesh;
  };

  // Ground skirt to the horizon below everything
  const skirt = new T.CircleGeometry(470, 48);
  skirt.rotateX(-Math.PI / 2);
  skirt.translate(0, -9.5, 0);
  add(withShade(skirt, 0.2), { density: 0.006, maxFog: 0.96, hazeLow: -40, hazeHigh: -39, tint: 0.9 });

  // Far ridges (palest), then the riverbank treeline, then the village across the river
  add(ridgeRing(330, 18, 46, 3, -9), { density: 0.0042, maxFog: 0.9, hazeLow: -6, hazeHigh: 14, tint: 1.1 });
  add(ridgeRing(215, 8, 26, 11, -9), { density: 0.0052, maxFog: 0.86, hazeLow: -7, hazeHigh: 8, tint: 1.0 });
  // Treeline ring around the hill, left open to the north so the river and the town stay in view
  add(treelineGeometry(0, -6, 104, 122, 190, 5, -8, (x, z) => !(z < -60 && x > -105 && x < 85)), { density: 0.0068, maxFog: 0.8, hazeLow: -9, hazeHigh: 2, tint: 0.85 });
  // Woods behind the town and a few riverbank willows
  add(treelineGeometry(-10, -210, 18, 80, 70, 17, -9, (x, z) => z < -182), { density: 0.0058, maxFog: 0.86, hazeLow: -10, hazeHigh: 0, tint: 0.92 });
  add(treelineGeometry(-10, -40, 58, 64, 46, 29, -10, (x, z) => z < -96 && z > -112), { density: 0.0064, maxFog: 0.84, hazeLow: -11, hazeHigh: -4, tint: 0.9 });
  const village = villageGeometry(-9, 1916);
  add(village.geometry, { density: 0.0058, maxFog: 0.82, hazeLow: -10, hazeHigh: -2, tint: 0.95 });

  // Lit village windows (some turn on and off as the evening goes)
  const winCount = village.windows.length / 3;
  const winGeo = new T.BufferGeometry();
  winGeo.setAttribute('position', new T.BufferAttribute(village.windows, 3));
  const winCol = new Float32Array(winCount * 3);
  const winOn = new Float32Array(winCount);
  const winRank = new Float32Array(winCount);
  const rnd = seeded(44);
  for (let i = 0; i < winCount; i++) { winRank[i] = rnd(); winOn[i] = 1; }
  winGeo.setAttribute('color', new T.BufferAttribute(winCol, 3));
  const winMat = new T.PointsMaterial({ size: 2.4, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, toneMapped: false });
  const winPoints = new T.Points(winGeo, winMat);
  winPoints.frustumCulled = false;
  scene.add(winPoints);
  let winTimer = 0;

  function update(dt, { reducedMotion = false } = {}) {
    shared.uFog.value.copy(live.fog);
    for (const m of mats) m.uniforms.uColor.value.copy(live.silhouette).multiplyScalar(m.userData.tint);
    // windows: lit share follows the atmosphere; a few flicker on/off over time
    winTimer -= dt;
    if (!reducedMotion && winTimer <= 0) {
      winTimer = 1.6 + Math.random() * 2.4;
      const i = Math.floor(Math.random() * winCount);
      winOn[i] = winOn[i] > 0.5 ? 0 : 1;
    }
    const level = live.windows;
    for (let i = 0; i < winCount; i++) {
      const lit = winRank[i] < level && (reducedMotion || winOn[i] > 0.5 || winRank[i] < level * 0.6) ? 1 : 0;
      const b = lit * (0.55 + winRank[i] * 0.45) * (film.uLinear.value > 0.5 ? 1.7 : 1);
      winCol[i * 3] = b;
      winCol[i * 3 + 1] = b * 0.72;
      winCol[i * 3 + 2] = b * 0.38;
    }
    winGeo.attributes.color.needsUpdate = true;
  }

  return { update };
}

/* --------------------------------------------------------------------------------------------
 * Low ground mist sheets drifting around the player
 * ------------------------------------------------------------------------------------------ */
export function createGroundMist(scene, live, terrainHeight, max = 14) {
  const tex = makeMistTexture();
  const mat = new T.MeshBasicMaterial({ map: tex, color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false, side: T.DoubleSide, fog: true });
  const geo = new T.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  const sheets = [];
  for (let i = 0; i < max; i++) {
    const mesh = new T.Mesh(geo, mat);
    mesh.renderOrder = 2;
    scene.add(mesh);
    sheets.push({ mesh, x: 0, z: 0, h: 0, size: 0, vx: 0, vz: 0, spin: 0 });
  }
  let active = max;
  const tmpCol = new T.Color();

  function respawn(s, px, pz, near = false) {
    const a = Math.random() * Math.PI * 2;
    const r = near ? Math.random() * 22 : 16 + Math.random() * 10;
    s.x = px + Math.cos(a) * r;
    s.z = pz + Math.sin(a) * r;
    s.h = 0.25 + Math.random() * 0.75;
    s.size = 9 + Math.random() * 10;
    s.vx = 0.25 + Math.random() * 0.35;
    s.vz = (Math.random() - 0.5) * 0.25;
    s.spin = (Math.random() - 0.5) * 0.05;
    s.mesh.rotation.y = Math.random() * Math.PI;
    s.mesh.scale.set(s.size, 1, s.size * (0.6 + Math.random() * 0.5));
  }
  let seeded0 = false;

  function update(dt, px, pz, { reducedMotion = false } = {}) {
    if (!seeded0) { for (const s of sheets) respawn(s, px, pz, true); seeded0 = true; }
    mat.opacity = live.mist;
    tmpCol.copy(live.fog).lerp(live.horizon, 0.5).offsetHSL(0, -0.05, 0.12);
    mat.color.copy(tmpCol);
    const speed = reducedMotion ? 0.25 : 1;
    for (let i = 0; i < sheets.length; i++) {
      const s = sheets[i];
      s.mesh.visible = i < active && live.mist > 0.02;
      if (!s.mesh.visible) continue;
      s.x += s.vx * dt * speed;
      s.z += s.vz * dt * speed;
      s.mesh.rotation.y += s.spin * dt * speed;
      if (Math.hypot(s.x - px, s.z - pz) > 30) respawn(s, px, pz);
      s.mesh.position.set(s.x, terrainHeight(s.x, s.z) + s.h, s.z);
    }
  }
  return { update, setCount(n) { active = Math.min(max, n); } };
}

/* --------------------------------------------------------------------------------------------
 * Wind-swayed grass tufts, rebuilt in cells around the player
 * ------------------------------------------------------------------------------------------ */
export function createGrass(scene, { terrainHeight, distanceToPath, avoid = () => false, max = 2400 }) {
  // two crossed cards; their corners are cut from one cell of the foliage atlas, chosen per tuft
  const g1 = new T.PlaneGeometry(0.92, 0.5);
  g1.translate(0, 0.235, 0);
  const geo = T.mergeGeometries([g1, g1.clone().rotateY(Math.PI / 2)], false);
  const nrm = geo.attributes.normal;
  for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0); // lit like the turf they grow from
  const windUniform = { value: 0 };
  const ampUniform = { value: 1 };
  const mat = new T.MeshLambertMaterial({
    side: T.DoubleSide, alphaTest: 0.38, alphaToCoverage: true,
    map: texture('foliage_color', { srgb: true, aniso: 4 }), alphaMap: texture('foliage_alpha', { aniso: 4 }),
  });
  weatherize(mat, { snow: 0.75, lit: false, soft: true });
  const weather = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    weather(shader, renderer);
    shader.uniforms.uWind = windUniform;
    shader.uniforms.uAmp = ampUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aCell;\nuniform float uWind;\nuniform float uAmp;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        vMapUv = vAlphaMapUv = aCell + vec2(0.006 + uv.x * 0.238, 0.244 - uv.y * 0.238);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
        float sway = sin(uWind * 1.7 + ip.x * 0.35 + ip.y * 0.21) * 0.6 + sin(uWind * 3.1 + ip.x * 0.9) * 0.25;
        float bend = max(0.0, position.y) * 2.0 * uAmp;
        transformed.x += sway * 0.09 * bend;
        transformed.z += sway * 0.05 * bend;
        transformed *= 1.0 - smoothstep(16.0, 24.0, distance(ip, cameraPosition.xz));`);
  };
  mat.customProgramCacheKey = () => 'spoon-grass-v2';
  leafy(mat);
  let windPhase = 0;
  let lastElapsed = 0;
  const mesh = new T.InstancedMesh(geo, mat, max);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  // mostly grass, now and then goldenrod or asters: column, row from the top of the atlas
  const kinds = [[0, 2], [1, 2], [2, 2]];
  const cellOf = new T.InstancedBufferAttribute(new Float32Array(max * 2), 2);
  const col = new T.Color();
  cellOf.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('aCell', cellOf);
  mesh.setColorAt(0, col.set(0xffffff));
  mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  scene.add(mesh);

  const CELL = 8;
  const RADIUS_CELLS = 3;
  let budget = max;
  let lastKey = '';
  const dummy = new T.Object3D();

  function rebuild(px, pz) {
    const cx = Math.round(px / CELL);
    const cz = Math.round(pz / CELL);
    const key = `${cx},${cz},${budget}`;
    if (key === lastKey) return;
    lastKey = key;
    const cells = (RADIUS_CELLS * 2 + 1) ** 2;
    const perCell = Math.floor(budget / cells);
    let n = 0;
    for (let ix = -RADIUS_CELLS; ix <= RADIUS_CELLS; ix++) {
      for (let iz = -RADIUS_CELLS; iz <= RADIUS_CELLS; iz++) {
        const gx = cx + ix, gz = cz + iz;
        const rnd = seeded(((gx * 73856093) ^ (gz * 19349663)) >>> 0);
        for (let k = 0; k < perCell && n < budget; k++) {
          const x = (gx + rnd() - 0.5) * CELL;
          const z = (gz + rnd() - 0.5) * CELL;
          const s = 0.7 + rnd() * 0.8;
          const rot = rnd() * Math.PI;
          const sort = rnd(), tone = rnd(), tall = 0.8 + rnd() * 0.6;
          if (distanceToPath(x, z) < 1.7 || avoid(x, z)) continue;
          dummy.position.set(x, terrainHeight(x, z) - 0.02, z);
          dummy.rotation.set(0, rot, 0);
          dummy.scale.set(s, s * tall, s);
          dummy.updateMatrix();
          mesh.setMatrixAt(n, dummy.matrix);
          // what grows here belongs to the place, not to the order of drawing: it must be the same plant
          // every time the cells around the walker are laid out again
          const plant = sort < 0.035 ? [3, 2] : sort < 0.058 ? [0, 3] : kinds[Math.floor(sort * 997) % 3];
          cellOf.setXY(n, plant[0] / 4, plant[1] / 4);
          mesh.setColorAt(n, col.setHSL(0.13 + tone * 0.05, 0.12, 0.8 + ((tone * 7) % 1) * 0.15));
          n++;
        }
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    cellOf.needsUpdate = true;
  }

  return {
    mesh,
    update(elapsed, px, pz, { reducedMotion = false, wind = 1 } = {}) {
      // integrate the phase, so a rising wind speeds the grass up without making it jump
      windPhase += (elapsed - lastElapsed) * (0.6 + wind * 0.4);
      lastElapsed = elapsed;
      windUniform.value = windPhase;
      ampUniform.value = reducedMotion ? 0.25 : Math.min(2.6, wind);
      if (budget > 0) rebuild(px, pz);
    },
    setBudget(n) {
      budget = Math.min(max, n);
      mesh.visible = budget > 0;
      if (budget === 0) mesh.count = 0;
      lastKey = '';
    },
  };
}

/* --------------------------------------------------------------------------------------------
 * Distant bird flock silhouettes at dusk and dawn
 * ------------------------------------------------------------------------------------------ */
export function createFlock(scene, live, count = 14) {
  const wing = new T.BufferGeometry();
  wing.setAttribute('position', new T.Float32BufferAttribute([-0.9, 0.25, 0, 0, 0, 0.15, 0, 0, -0.15, 0.9, 0.25, 0, 0, 0, -0.15, 0, 0, 0.15], 3));
  const mat = new T.MeshBasicMaterial({ color: 0x0b0b12, side: T.DoubleSide, fog: false, transparent: true, opacity: 0.85 });
  const birds = new T.InstancedMesh(wing, mat, count);
  birds.frustumCulled = false;
  scene.add(birds);
  const offsets = [];
  for (let i = 0; i < count; i++) {
    const row = Math.ceil(i / 2);
    const side = i % 2 ? 1 : -1;
    offsets.push({ x: side * row * 2.2 + (Math.random() - 0.5), y: (Math.random() - 0.5) * 1.5, z: -row * 1.6, ph: Math.random() * 6 });
  }
  const state = { t: -1, wait: 6, ang: 0 };
  const dummy = new T.Object3D();

  function update(dt, elapsed, camPos, { reducedMotion = false } = {}) {
    const wanted = live.stars < 0.75 && !reducedMotion;
    if (state.t < 0) {
      birds.visible = false;
      if (!wanted) return;
      state.wait -= dt;
      if (state.wait <= 0) { state.t = 0; state.ang = Math.random() * Math.PI * 2; }
      return;
    }
    birds.visible = true;
    state.t += dt / 26;
    const t = state.t;
    const cs = Math.cos(state.ang), sn = Math.sin(state.ang);
    const cx = camPos.x + cs * (-140 + t * 280) - sn * 70;
    const cz = camPos.z + sn * (-140 + t * 280) + cs * 70 - 40;
    const cy = 34 + Math.sin(t * 3) * 4;
    mat.color.copy(live.silhouette).multiplyScalar(0.6);
    for (let i = 0; i < count; i++) {
      const o = offsets[i];
      dummy.position.set(cx + cs * o.z - sn * o.x, cy + o.y, cz + sn * o.z + cs * o.x);
      dummy.rotation.set(0, -state.ang + Math.PI / 2, 0);
      const flap = 0.4 + Math.abs(Math.sin(elapsed * 7 + o.ph)) * 0.9;
      dummy.scale.set(1.4, flap * 1.4, 1.4);
      dummy.updateMatrix();
      birds.setMatrixAt(i, dummy.matrix);
    }
    birds.instanceMatrix.needsUpdate = true;
    if (t >= 1) { state.t = -1; state.wait = 30 + Math.random() * 40; }
  }
  return { update };
}

/* --------------------------------------------------------------------------------------------
 * Static batching: merge cloned GLB meshes per material and per spatial chunk
 * ------------------------------------------------------------------------------------------ */
function normalizeGeometry(src, matrix, material) {
  const g = new T.BufferGeometry();
  const pos = src.attributes.position;
  const count = pos.count;
  const p = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { p[i * 3] = pos.getX(i); p[i * 3 + 1] = pos.getY(i); p[i * 3 + 2] = pos.getZ(i); }
  g.setAttribute('position', new T.BufferAttribute(p, 3));
  const nrm = src.attributes.normal;
  if (nrm) {
    const n = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { n[i * 3] = nrm.getX(i); n[i * 3 + 1] = nrm.getY(i); n[i * 3 + 2] = nrm.getZ(i); }
    g.setAttribute('normal', new T.BufferAttribute(n, 3));
  }
  // carry only what the material reads: painted vertices or texture coordinates
  const copy = (name, size, fallback) => {
    const from = src.attributes[name];
    const to = new Float32Array(count * size).fill(fallback);
    if (from) for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) to[i * size + k] = from.getComponent(i, k);
    g.setAttribute(name, new T.BufferAttribute(to, size));
  };
  if (material.vertexColors) copy('color', 3, 1);
  if (material.map) copy('uv', 2, 0);
  if (src.index) {
    g.setIndex(new T.BufferAttribute(Uint32Array.from(src.index.array), 1));
  } else {
    const idx = new Uint32Array(count);
    for (let i = 0; i < count; i++) idx[i] = i;
    g.setIndex(new T.BufferAttribute(idx, 1));
  }
  g.applyMatrix4(matrix);
  if (!nrm) g.computeVertexNormals();
  return g;
}

/**
 * Merges every static, non-skinned mesh below `roots` into one mesh per material × chunk.
 * Returns the number of source meshes that were merged. Original meshes are removed.
 * Models that come with a distant stand-in are merged twice: update() shows one or the other per chunk.
 */
export function batchStaticMeshes(scene, roots, chunk = 24) {
  const buckets = new Map();
  const toRemove = [];
  // Parents (monument groups) have not been rendered yet: refresh every world matrix first
  scene.updateMatrixWorld(true);
  for (const root of roots) {
    root.traverse(obj => {
      if (!obj.isMesh || obj.isSkinnedMesh || obj.isInstancedMesh || obj.userData.keepDynamic) return;
      if (!obj.material || obj.material.visible === false || Array.isArray(obj.material)) return;
      const lod = obj.userData.lod || '';
      if (!obj.visible) { toRemove.push(obj); return; }
      const wp = new T.Vector3().setFromMatrixPosition(obj.matrixWorld);
      const key = `${obj.material.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}|${lod}|${Math.floor(wp.x / chunk)},${Math.floor(wp.z / chunk)}`;
      if (!buckets.has(key)) buckets.set(key, { material: obj.material, cast: obj.castShadow, receive: obj.receiveShadow, lod, geos: [] });
      buckets.get(key).geos.push(normalizeGeometry(obj.geometry, obj.matrixWorld, obj.material));
      toRemove.push(obj);
    });
  }
  const merged = [];
  const staged = [];
  for (const b of buckets.values()) {
    const geo = T.mergeGeometries(b.geos, false);
    for (const g of b.geos) g.dispose();
    if (!geo) continue;
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    const mesh = new T.Mesh(geo, b.material);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    merged.push(mesh);
    if (b.lod) staged.push({ mesh, far: b.lod === 'far', box: geo.boundingBox });
  }
  for (const obj of toRemove) obj.parent?.remove(obj);
  return {
    sourceCount: toRemove.length,
    meshes: merged,
    update(position, distance) {
      for (const s of staged) s.mesh.visible = (s.box.distanceToPoint(position) > distance) === s.far;
    },
  };
}
