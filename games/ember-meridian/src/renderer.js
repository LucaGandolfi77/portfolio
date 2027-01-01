/**
 * Ember Meridian — 2.5D Three.js Renderer + Blender GLB Animation Engine
 */
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import { clone as cloneSkinned } from '../../_vendor/three-addons/SkeletonUtils.js';
import { ALIENS, DRONE_DESIGNS, FACTIONS, MAPS, SHIP_SKINS, WORLD, factionName } from './data.js';
import { t as say } from './i18n.js';
import { FxBatch, rgb } from './fx.js';
import { Backdrop, seededRandom } from './backdrop.js';
import { FlatSky, PLATE_FONT, drawPlate } from './flat.js';
import { Scenery } from './scenery.js';
import { Remains } from './shatter.js';
import { ShieldRipples, Shots } from './weapons.js';

export const WORLD_SCALE = 0.05; // world units -> Three.js units
const SHIP_VIS = 2; // ships are drawn slightly larger than their hitbox so the hulls read well
const CULL_DIST = 1500; // entities further than this from the camera are hidden and not animated
const STAR_TILE = 300;
// A long lens from high up: hulls look like drawn sprites, with hardly any perspective
const LENS = { fov: 26, up: 62, back: 48.4 };
const CINE_FOV = 46;

const mapSize = (m) => ({ w: m?.width || WORLD.WIDTH, h: m?.height || WORLD.HEIGHT });
/** Frame-rate independent smoothing factor. */
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

const MODEL_PATHS = {
  phoenix:      './assets/models/ships/phoenix.glb',
  liberator:    './assets/models/ships/liberator.glb',
  piranha:      './assets/models/ships/piranha.glb',
  vengeance:    './assets/models/ships/vengeance.glb',
  bigboy:       './assets/models/ships/bigboy.glb',
  hecate:       './assets/models/ships/hecate.glb',
  spearhead:    './assets/models/ships/spearhead.glb',
  goliath:      './assets/models/ships/goliath.glb',
  aegis:        './assets/models/ships/aegis.glb',
  citadel:      './assets/models/ships/citadel.glb',
  drone_iris:   './assets/models/ships/drone_iris.glb',
  pet10:        './assets/models/ships/pet10.glb',
  streuner:     './assets/models/aliens/streuner.glb',
  lordakia:     './assets/models/aliens/lordakia.glb',
  saimon:       './assets/models/aliens/saimon.glb',
  mordon:       './assets/models/aliens/mordon.glb',
  devolarium:   './assets/models/aliens/devolarium.glb',
  sibelon:      './assets/models/aliens/sibelon.glb',
  kristallin:   './assets/models/aliens/kristallin.glb',
  kristallon:   './assets/models/aliens/kristallon.glb',
  cubikon:      './assets/models/aliens/cubikon.glb',
  protegit:     './assets/models/aliens/protegit.glb',
  singularitas: './assets/models/aliens/singularitas.glb',
  interceptor:  './assets/models/aliens/interceptor.glb',
  barracuda:    './assets/models/aliens/barracuda.glb',
  saboteur:     './assets/models/aliens/saboteur.glb',
  annihilator:  './assets/models/aliens/annihilator.glb',
  battleray:    './assets/models/aliens/battleray.glb',
  umbral_stalker:     './assets/models/aliens/umbral_stalker.glb',
  umbral_colossus:    './assets/models/aliens/umbral_colossus.glb',
  rimeshard:          './assets/models/aliens/rimeshard.glb',
  blacklight_invoke:  './assets/models/aliens/blacklight_invoke.glb',
  ice_meteoroid:      './assets/models/aliens/ice_meteoroid.glb',
  emperor_kristallon: './assets/models/aliens/emperor_kristallon.glb',
  portal:       './assets/models/structures/portal.glb',
  station:      './assets/models/structures/station.glb',
  blackhole:    './assets/models/structures/blackhole.glb',
  cbs_station:  './assets/models/structures/cbs_station.glb',
  spaceball:    './assets/models/structures/spaceball.glb',
  dreadnought_titan: './assets/models/structures/dreadnought_titan.glb',
  dreadnought_node:  './assets/models/structures/dreadnought_node.glb',
  leviathan_head:    './assets/models/aliens/leviathan_head.glb',
  leviathan_segment: './assets/models/aliens/leviathan_segment.glb',
  beacon:            './assets/models/structures/beacon.glb',
  hangar_bay:   './assets/models/structures/hangar_bay.glb',
  bonus_box:          './assets/models/props/bonus_box.glb',
  cargo_box:          './assets/models/props/cargo_box.glb',
  instant_shield:     './assets/models/vfx/instant_shield.glb',
  smart_bomb:         './assets/models/vfx/smart_bomb.glb',
  emp_pulse:          './assets/models/vfx/emp_pulse.glb',
  mine_tactical:      './assets/models/vfx/mine_tactical.glb',
  repair_pod:         './assets/models/vfx/repair_pod.glb',
};

const SPRITE_2D_KEYS = [
  'phoenix', 'liberator', 'piranha', 'vengeance', 'bigboy', 'hecate', 'spearhead', 'goliath', 'aegis', 'citadel',
  'drone_iris', 'pet10',
  'streuner', 'lordakia', 'saimon', 'mordon', 'devolarium', 'sibelon', 'kristallin', 'kristallon',
  'cubikon', 'protegit', 'singularitas', 'interceptor', 'barracuda', 'saboteur', 'annihilator', 'battleray',
  'umbral_stalker', 'blacklight_invoke', 'umbral_colossus', 'ice_meteoroid', 'rimeshard', 'emperor_kristallon', 'leviathan_head', 'leviathan_segment',
  'station', 'portal', 'cbs_station', 'spaceball', 'beacon', 'dreadnought_titan', 'dreadnought_node',
  'bonus_box', 'cargo_box', 'repair_pod',
  'planet_mars', 'planet_earth', 'planet_venus', 'planet_nebula',
];

// Only bodies without a front turn on themselves; everything else faces where it flies
const SPINNING_ALIEN_MODELS = new Set(['cubikon', 'ice_meteoroid']);

/** Damage numbers pop in large and settle. */
const hitSize = (life) => 13 + Math.round(8 * Math.max(0, (life - 0.65) / 0.25));

/** Shared by every plated hull, so they all use one compiled shader. */
function platedHull(sh) {
  sh.vertexShader = `varying vec3 vHull;\n${sh.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHull = position;');
  sh.fragmentShader = `varying vec3 vHull;
    float plateTone(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
    ${sh.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>
    vec2 hp = vHull.xz * vec2(3.2, 2.3);
    float big = plateTone(floor(hp)); // some plates are split again
    float cut = big > 0.55 ? 1.0 : 0.0;
    vec2 q = mix(hp, hp * vec2(3.0, 2.0), cut);
    vec2 edge = min(fract(q), 1.0 - fract(q)) * mix(1.0, 0.45, cut);
    float seam = smoothstep(0.0, 0.045, min(edge.x, edge.y));
    diffuseColor.rgb *= (0.8 + 0.22 * plateTone(floor(q) + 7.0)) * (0.62 + 0.38 * seam);`);
}

export class SpaceRenderer {
  constructor(canvas, overlayCanvas) {
    this.canvas = canvas;
    this.overlay = overlayCanvas;
    this.ctx2d = overlayCanvas.getContext('2d');
    this.templates = new Map();
    this.instances = new Map();
    this.sprites2d = new Map();
    this.tintedSprites2d = new Map();
    this.sprites2dStarted = false;
    this.dmgNums = [];
    this.vfxModels = [];
    this.fx2dParticles = [];
    this.fx2dRings = [];
    this.fx2dExplosions = [];
    this.trails = new Map();
    this.trailAccum = 0;
    this.damageSparkAccum = 0;
    this.shake = 0;
    this.cineCam = false;
    this.mode2d = false;
    this.cam2d = { x: 400, y: 2000 };
    this.currentMapId = null;
    this.starLayers2d = this._build2DStarLayers();
    this.flatSky = new FlatSky();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050816);
    this.scene.fog = new THREE.FogExp2(0x050816, 0.0021);

    this.camera = new THREE.PerspectiveCamera(LENS.fov, 1, 0.5, 520);
    this.camera.position.set(0, LENS.up, LENS.back);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;

    this._setupLights();
    this._setupEnvironment();

    this.worldGroup = new THREE.Group();
    this.vfxGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.scene.add(this.vfxGroup);

    this.fx = new FxBatch(this.scene, WORLD_SCALE);
    this.shots = new Shots();
    this.ripples = new ShieldRipples(this.scene, WORLD_SCALE);
    this.remains = new Remains(this.scene, WORLD_SCALE);
    this.scenery = new Scenery(this.scene, WORLD_SCALE);
    this.pops = []; // delayed secondary explosions
    this.tintedMats = new Map();
    this.focus = new THREE.Vector3();
    this.lead = new THREE.Vector3();
    this.focusReady = false;
    this.tmpV = new THREE.Vector3();
    this.zoom = 1;
    this.userZoom = 1; // wheel or pinch; above 1 is closer
    this.perf = { avg: 16, frames: 0, ratio: Math.min(window.devicePixelRatio || 1, 2) };
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    const wpGeo = new THREE.RingGeometry(0.6, 0.85, 16);
    wpGeo.rotateX(-Math.PI / 2);
    this.waypointMesh = new THREE.Mesh(
      wpGeo,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.waypointMesh.visible = false;
    this.scene.add(this.waypointMesh);

    const invGeo = new THREE.IcosahedronGeometry(2.1, 1);
    this.invulnBubble = new THREE.Mesh(
      invGeo,
      new THREE.MeshBasicMaterial({ color: 0xfacc15, wireframe: true, transparent: true, opacity: 0.55 })
    );
    this.invulnBubble.visible = false;
    this.scene.add(this.invulnBubble);

    const warpGeo = new THREE.TorusGeometry(2.1, 0.09, 10, 32);
    warpGeo.rotateX(Math.PI / 2);
    this.warpRing = new THREE.Mesh(
      warpGeo,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
    );
    this.warpRing.visible = false;
    this.scene.add(this.warpRing);

    const rngGeo = new THREE.RingGeometry(0.99, 1.0, 96);
    rngGeo.rotateX(-Math.PI / 2);
    this.rangeRing = new THREE.Mesh(
      rngGeo,
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, transparent: true, opacity: 0.16 })
    );
    this.rangeRing.visible = false;
    this.scene.add(this.rangeRing);
    this.stormRing = new THREE.Mesh(rngGeo, new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.8, fog: false }));
    this.stormRing.visible = false;
    this.scene.add(this.stormRing);

    this.shieldFlash = 0;
    this.turntable = null;
    this.resize();
  }

  _setupLights() {
    // Hard key light from the upper left and deep shade on the other side
    this.scene.add(new THREE.HemisphereLight(0x8fb4e0, 0x0a0f1c, 0.6));
    const dir = new THREE.DirectionalLight(0xfff1dc, 2.9);
    dir.position.set(-28, 40, -6);
    this.scene.add(dir);
    const rim = new THREE.DirectionalLight(0x4aa8ff, 0.9);
    rim.position.set(30, 14, 22);
    this.scene.add(rim);
  }

  _setupEnvironment() {
    // Stars wrap around the camera in the vertex shader, so any map size is covered
    const count = 1700;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = Math.random() * STAR_TILE;
      pos[i * 3 + 1] = -5 - Math.random() * 52;
      pos[i * 3 + 2] = Math.random() * STAR_TILE;
      const b = 0.45 + Math.random() ** 2 * 0.55;
      const warm = Math.random();
      col[i * 3] = b * (0.75 + warm * 0.25);
      col[i * 3 + 1] = b * 0.9;
      col[i * 3 + 2] = b * (1 - warm * 0.2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({ size: 0.95, vertexColors: true, transparent: true, opacity: 1, fog: false, depthWrite: false, blending: THREE.AdditiveBlending });
    this.starCenter = { value: new THREE.Vector3() };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uCenter = this.starCenter;
      sh.vertexShader = `uniform vec3 uCenter;\n${sh.vertexShader}`.replace(
        '#include <begin_vertex>',
        `vec3 transformed = position;
         transformed.xz = mod(position.xz - uCenter.xz + ${(STAR_TILE / 2).toFixed(1)}, ${STAR_TILE.toFixed(1)}) - ${(STAR_TILE / 2).toFixed(1)} + uCenter.xz;`
      ).replace('gl_PointSize = size;', 'gl_PointSize = size * (0.75 + pow(fract(position.x * 7.31 + position.y), 7.0) * 2.6);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float off = length(gl_PointCoord - 0.5) * 2.0;
        diffuseColor.a *= smoothstep(1.0, 0.25, off) * (0.55 + exp(-off * off * 9.0));`);
    };
    const stars = new THREE.Points(geo, mat);
    stars.frustumCulled = false;
    this.scene.add(stars);

    this._buildPlanet();
    this._setupReflections();

    this.backdrop = new Backdrop(this.renderer, this.scene);

    this.borderLine = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(1, 0, 1), new THREE.Vector3(0, 0, 1),
      ]),
      new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.55, fog: false })
    );
    this.borderLine.frustumCulled = false;
    this.scene.add(this.borderLine);
  }

  /** Procedural planet with day side, clouds and a thin atmosphere. */
  _buildPlanet() {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uSeed: { value: 0 }, uBands: { value: 0 }, uCloud: { value: 0 }, tGround: { value: null },
        uLow: { value: new THREE.Color() }, uHigh: { value: new THREE.Color() }, uAir: { value: new THREE.Color() },
      },
      vertexShader: `varying vec3 vN; varying vec2 vUv; varying vec3 vV;
        void main() { vUv = uv; vN = normalize(mat3(modelMatrix) * normal);
          vec4 w = modelMatrix * vec4(position, 1.0); vV = normalize(cameraPosition - w.xyz);
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 vN; varying vec2 vUv; varying vec3 vV;
        uniform float uTime; uniform vec3 uAir; uniform sampler2D tGround;
        void main() {
          vec3 col = texture2D(tGround, vec2(vUv.x + uTime * 0.0006, vUv.y)).rgb;
          // Lit from the upper left; the rest sinks into the night
          float sun = dot(vN, normalize(vec3(-0.6, 0.62, -0.5)));
          col *= smoothstep(-0.05, 0.9, sun) * 0.52 + 0.006;
          float rim = pow(1.0 - max(0.0, dot(vN, vV)), 3.4);
          col += uAir * rim * smoothstep(-0.3, 0.4, sun) * 1.5;
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    // The ground is painted once per sector: the planet fills half the view, too much for live noise on a phone
    this.ground = new THREE.WebGLRenderTarget(1536, 768, {
      wrapS: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      depthBuffer: false, type: THREE.HalfFloatType,
    });
    mat.uniforms.tGround.value = this.ground.texture;
    this.groundMat = new THREE.ShaderMaterial({
      uniforms: mat.uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uSeed, uBands, uCloud; uniform vec3 uLow, uHigh, uAir;
        float h(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float n(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
        float fbm(vec3 p) { return n(p) * 0.52 + n(p * 2.1) * 0.27 + n(p * 4.3) * 0.14 + n(p * 8.7) * 0.07; }
        void main() {
          float u = vUv.x * 6.28318, v = (1.0 - vUv.y) * 3.14159;
          vec3 p = vec3(-cos(u) * sin(v), cos(v), sin(u) * sin(v)) * 1.9 + uSeed + 20.0;
          float bend = fbm(p * 2.1);
          float land = fbm(p * 3.4 + bend * 2.2 + vec3(0.0, p.y * uBands, 0.0)) + (fbm(p * 21.0) - 0.5) * 0.16;
          vec3 col = mix(uLow, uHigh, smoothstep(0.42, 0.58, land));
          col *= 0.4 + 1.1 * smoothstep(0.3, 0.72, n(p * 11.0 + bend * 3.0) * 0.5 + n(p * 27.0) * 0.3 + n(p * 61.0) * 0.2);
          // Clouds drawn out by the wind
          float c = fbm(vec3(p.x, p.y * 2.2, p.z) * 2.6 + fbm(p * 4.0 + 9.0) * 2.4 + 40.0) + (fbm(p * 15.0) - 0.5) * 0.35;
          col = mix(col, mix(vec3(0.75), uAir, 0.3), smoothstep(0.52, 0.74, c) * uCloud);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.groundScene = new THREE.Scene();
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.groundMat);
    sheet.frustumCulled = false;
    this.groundScene.add(sheet);
    this.planet = new THREE.Mesh(new THREE.SphereGeometry(17, 96, 64), mat);
    this.planet.rotation.set(0, 0.5, 1.45); // poles to the sides, where the picture is stretched
    this.scene.add(this.planet);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(17.7, 96, 64), new THREE.ShaderMaterial({
      uniforms: { uAir: mat.uniforms.uAir }, vertexShader: mat.vertexShader,
      fragmentShader: `varying vec3 vN; varying vec3 vV; uniform vec3 uAir;
        void main() { float a = pow(clamp(-dot(vN, vV) * 3.5, 0.0, 1.0), 2.4);
          gl_FragColor = vec4(uAir * a * smoothstep(-0.4, 0.6, dot(vN, normalize(vec3(-0.6, 0.62, -0.5)))) * 0.85, 1.0); }`,
      side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.planet.add(halo);
  }

  _paintPlanet(m) {
    const [low, high, air, bands] = {
      planet_mars: ['#3a1410', '#b5562c', '#ff9a62', 0],
      planet_earth: ['#0b2c5e', '#3f7a45', '#6fc3ff', 0],
      planet_venus: ['#6b4a1c', '#d8b063', '#ffe2a0', 3],
      planet_nebula: ['#2a1450', '#8a48b8', '#d79bff', 2],
    }[m.planet] || ['#1e293b', '#64748b', '#93c5fd', 0];
    const u = this.planet.material.uniforms;
    u.uLow.value.set(low);
    u.uHigh.value.set(high);
    u.uAir.value.set(air);
    u.uBands.value = bands;
    u.uCloud.value = m.planet === 'planet_earth' ? 0.7 : 0.2;
    u.uSeed.value = [...m.id].reduce((a, c) => (a * 7 + c.charCodeAt(0)) % 50, 0);
    // Each sector sees it from its own side; it always sinks below the lower edge
    const r = seededRandom(`${m.id}/planet`);
    this.planetSpot = { x: (r() < 0.5 ? -1 : 1) * (14 + r() * 34), z: -34 + r() * 16, size: 2.5 + r() * 0.7 };
    this.planet.scale.setScalar(this.planetSpot.size);
    if (!m.planet) return;
    const was = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.ground);
    this.renderer.render(this.groundScene, this.camera);
    this.renderer.setRenderTarget(was);
  }

  /** The same planet as a picture for the 2D view, painted once per sector. */
  _planetPicture(m) {
    if (this.planetPic?.id === m.id) return this.planetPic.canvas;
    const S = 720;
    this._paintPlanet(m);
    const stage = new THREE.Scene();
    const target = new THREE.WebGLRenderTarget(S, S, { depthBuffer: true });
    const cam = new THREE.PerspectiveCamera(2, 1, 900, 1300);
    cam.position.set(0, LENS.up, LENS.back).setLength(1100);
    cam.lookAt(0, 0, 0);
    const { planet, renderer: gl } = this;
    planet.position.set(0, 0, 0);
    planet.scale.setScalar(1);
    planet.visible = true;
    stage.add(planet);
    const was = gl.getRenderTarget();
    gl.setRenderTarget(target);
    gl.setClearColor(0x000000, 0);
    gl.clear();
    gl.render(stage, cam);
    const px = new Uint8Array(S * S * 4);
    gl.readRenderTargetPixels(target, 0, 0, S, S, px);
    gl.setRenderTarget(was);
    target.dispose();
    this.scene.add(planet);
    planet.scale.setScalar(this.planetSpot.size);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = S;
    const g = canvas.getContext('2d');
    const img = g.createImageData(S, S);
    const edge = (17 / (1100 * Math.tan(Math.PI / 180))) * (S / 2);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const a = ((S - 1 - y) * S + x) * 4; // read from the bottom up
        const b = (y * S + x) * 4;
        const rgb = [0, 1, 2].map((q) => 255 * (px[a + q] / 255) ** 0.4545);
        // Solid inside; outside only the light of the air counts
        const solid = Math.hypot(x - S / 2, y - S / 2) < edge ? 255 : Math.max(...rgb);
        for (let q = 0; q < 3; q++) img.data[b + q] = solid ? (rgb[q] * 255) / solid : 0;
        img.data[b + 3] = solid;
      }
    }
    g.putImageData(img, 0, 0);
    this.planetPic = { id: m.id, canvas };
    return canvas;
  }

  /** Small studio environment, so metal hulls catch moving highlights when they turn. */
  _setupReflections() {
    const env = new THREE.Scene();
    const panel = (color, k, x, y, z, w, h) => {
      const c = new THREE.Color(color).multiplyScalar(k);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
      mesh.position.set(x, y, z);
      mesh.lookAt(0, 0, 0);
      env.add(mesh);
    };
    env.background = new THREE.Color(0x0b1220);
    panel('#ffffff', 5, -6, 7, -4, 5, 3);
    panel('#9cc7ff', 2.2, 7, 5, 2, 3, 6);
    panel('#ffc890', 1.8, 1, 3, 8, 8, 2);
    const gen = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = gen.fromScene(env, 0.03).texture;
    gen.dispose();
  }

  _build2DStarLayers() {
    // Deterministic 3-depth irregular parallax starfield
    const layers = [
      { parallax: 0.14, tile: 960, count: 72, stars: [] },
      { parallax: 0.30, tile: 860, count: 54, stars: [] },
      { parallax: 0.52, tile: 780, count: 32, stars: [] },
    ];
    let seed = 133742;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const palette = ['#e2e8f0', '#cbd5e1', '#bae6fd', '#fde68a', '#c7d2fe', '#ffffff'];
    for (let li = 0; li < layers.length; li++) {
      const lyr = layers[li];
      for (let i = 0; i < lyr.count; i++) {
        lyr.stars.push({
          x: rnd() * lyr.tile,
          y: rnd() * lyr.tile,
          r: li === 0 ? (0.7 + rnd() * 0.8) : li === 1 ? (1.0 + rnd() * 0.9) : (1.3 + rnd() * 1.1),
          a: 0.32 + rnd() * 0.62,
          color: palette[Math.floor(rnd() * palette.length)],
        });
      }
    }
    return layers;
  }

  _preload2DSprites() {
    if (this.sprites2dStarted || typeof Image === 'undefined') return;
    this.sprites2dStarted = true;
    for (const key of SPRITE_2D_KEYS) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => { this.sprites2d.set(key, img); };
      img.src = `./assets/sprites2d/${key}.png`;
    }
  }

  _get2DSprite(key, tintColor = null) {
    const base = this.sprites2d.get(key);
    if (!base) return null;
    if (!tintColor) return base;
    const cacheKey = `${key}|${tintColor}`;
    const cached = this.tintedSprites2d.get(cacheKey);
    if (cached) return cached;
    if (typeof document === 'undefined') return base;
    const c = document.createElement('canvas');
    c.width = base.naturalWidth || base.width || 128;
    c.height = base.naturalHeight || base.height || 128;
    const g = c.getContext('2d');
    g.drawImage(base, 0, 0, c.width, c.height);
    // Preserve Blender metallic lighting while applying the chosen skin hue cleanly
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = 0.44;
    g.fillStyle = tintColor;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.14;
    g.drawImage(base, 0, 0, c.width, c.height);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    this.tintedSprites2d.set(cacheKey, c);
    return c;
  }

  async preloadModels(onProgress) {
    this._preload2DSprites();
    const loader = new GLTFLoader();
    const entries = Object.entries(MODEL_PATHS);
    let done = 0;
    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const gltf = await loader.loadAsync(url);
          // Tame glowing parts: past ~1 they bleach to white and hide the shape
          gltf.scene.traverse((o) => {
            if (!o.material) return;
            if (/^Thruster/.test(o.name)) o.material = this._flameMaterial(o.material);
            else if (o.name === 'PortalIris') o.visible = false; // the whirl of light takes its place
            else if (o.name === 'ShieldDome') o.material = this._domeMaterial(o.material);
            else if (/Lamp/.test(o.material.name)) o.material.emissiveIntensity = 1.1;
            else if (o.material.emissiveIntensity > 0.4) o.material.emissiveIntensity = 0.4;
            if (/ships|structures/.test(url)) this._plated(o.material);
          });
          this.templates.set(key, gltf);
        } catch (err) {
          console.warn(`[renderer] Fallback for ${key}:`, err);
        } finally {
          done++;
          if (onProgress) onProgress(done / entries.length);
        }
      })
    );
    this._prewarm();
    this.scenery.models = null; // models that arrived late get their wrecks and traffic now
  }

  /** Hull plates: seams and slightly different shades of metal, drawn in the model's own space. */
  _plated(mat) {
    if (!mat.isMeshStandardMaterial || mat.transparent || mat.emissiveIntensity * mat.emissive.getHex() > 0) return;
    mat.onBeforeCompile = platedHull;
    mat.roughness = Math.min(mat.roughness, 0.5);
    mat.metalness = Math.max(mat.metalness, 0.5);
  }

  /** Shield dome: bright at the edge and clear in the middle, so the ship inside stays in sight. */
  _domeMaterial(src) {
    return new THREE.ShaderMaterial({
      uniforms: { uColor: { value: src.color.clone() } },
      vertexShader: `varying vec3 vN; varying vec3 vV;
        void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normalize(position)); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uColor; varying vec3 vN; varying vec3 vV;
        void main() { float rim = 1.0 - abs(dot(vN, vV));
          gl_FragColor = vec4(uColor * (0.07 + pow(rim, 2.4) * 0.95), 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
  }

  /** Engine exhaust: additive light that fades toward the tip instead of a solid cone. */
  _flameMaterial(src) {
    const key = `flame|${src.emissive?.getHexString() || src.color.getHexString()}`;
    let mat = this.tintedMats.get(key);
    if (!mat) {
      const color = (src.emissive?.getHex() ? src.emissive : src.color).clone();
      mat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: color } },
        vertexShader: `varying float vT; varying float vF;
          void main() { vT = clamp(position.z / 0.75, 0.0, 1.0);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vF = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
            gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform vec3 uColor; varying float vT; varying float vF;
          void main() { float a = pow(1.0 - vT, 1.6) * (0.25 + 0.75 * vF);
            gl_FragColor = vec4(mix(uColor, vec3(1.0), a * 0.45) * a * 1.3, a); }`,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      this.tintedMats.set(key, mat);
    }
    return mat;
  }

  /** Uploads every model and compiles its shaders behind the lobby, not in the first fight. */
  _prewarm() {
    const all = new THREE.Group();
    for (const gltf of this.templates.values()) all.add(gltf.scene);
    all.scale.setScalar(0.2);
    this.scene.add(all);
    this.camera.position.set(0, LENS.up, LENS.back);
    this.camera.lookAt(0, 0, 0);
    this.renderer.render(this.scene, this.camera);
    this.scene.remove(all);
    for (const gltf of this.templates.values()) all.remove(gltf.scene);
  }

  resize() {
    const ref = this.mode2d ? this.overlay : this.canvas;
    const w = ref.clientWidth || window.innerWidth;
    const h = ref.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.perf ? this.perf.ratio : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    // Narrow (portrait) screens pull the camera back so the fight stays in view
    const aspect = w / Math.max(1, h);
    this.zoom = aspect < 1.25 ? Math.min(1.75, (1.25 / aspect) ** 0.62) : 1;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.overlay.width = Math.floor(w * dpr);
    this.overlay.height = Math.floor(h * dpr);
    this.ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /**
   * Lowers the render resolution step by step if the device cannot hold the frame rate.
   * If a step brings nothing (a 30 Hz power-save cap, say), sharpness is restored for good.
   */
  _governQuality(ms) {
    const q = this.perf;
    if (q.locked || !(ms > 0) || ms > 100) return; // hidden tab or hitch, not a trend
    q.avg += (ms - q.avg) * 0.03;
    if (++q.frames < 150) return;
    q.frames = 0;
    if (q.before) {
      if (q.avg > q.before * 0.92) {
        q.ratio = Math.min(window.devicePixelRatio || 1, 2);
        q.locked = true;
        this.resize();
        return;
      }
      q.before = 0;
    }
    if (q.avg > 22 && q.ratio > 1) {
      q.before = q.avg;
      q.ratio = Math.max(1, q.ratio - 0.5);
      this.resize();
    }
  }

  setMode2D(enabled) {
    this.mode2d = !!enabled;
    this.canvas.style.display = this.mode2d ? 'none' : 'block';
    if (this.mode2d) this._preload2DSprites();
  }

  setZoom(z) { this.userZoom = Math.max(0.62, Math.min(1.65, z)); }

  screenToWorld(clientX, clientY) {
    const rect = (this.mode2d ? this.overlay : this.canvas).getBoundingClientRect();
    if (this.mode2d) {
      const dx = (clientX - rect.left) - rect.width / 2;
      const dy = (clientY - rect.top) - rect.height / 2;
      return { x: this.cam2d.x + dx / this.userZoom, y: this.cam2d.y + dy / this.userZoom };
    }
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      return { x: hit.x / WORLD_SCALE, y: hit.z / WORLD_SCALE };
    }
    return null;
  }

  _tinted(mat, hex) {
    const key = `${mat.uuid}|${hex}`;
    let t = this.tintedMats.get(key);
    if (!t) {
      t = mat.clone();
      t.onBeforeCompile = mat.onBeforeCompile; // clone() leaves it behind
      t.color.set(hex);
      this.tintedMats.set(key, t);
    }
    return t;
  }

  _applyTint(group, primaryHex, accentHex) {
    if (!primaryHex && !accentHex) return;
    group.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const m = obj.material;
      if (primaryHex && m.name === 'MAT_Primary') {
        obj.material = this._tinted(m, primaryHex);
      } else if (accentHex && m.name === 'MAT_Accent') {
        obj.material = this._tinted(m, accentHex);
      }
    });
  }

  _spawnInstance(id, modelKey, scale = 1.0, tintKey = '', primaryHex = null, accentHex = null) {
    const tpl = this.templates.get(modelKey);
    let group;
    let mixer = null;
    if (tpl) {
      group = cloneSkinned(tpl.scene);
      group.scale.setScalar(scale);
      this._applyTint(group, primaryHex, accentHex);
      if (tpl.animations && tpl.animations.length) {
        mixer = new THREE.AnimationMixer(group);
        for (const clip of tpl.animations) {
          mixer.clipAction(clip).play();
        }
      }
    } else {
      group = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.9 * scale, 0),
        new THREE.MeshStandardMaterial({ color: primaryHex || 0x38bdf8, roughness: 0.4 })
      );
    }
    this.worldGroup.add(group);
    const rec = { group, mixer, modelKey, tintKey };
    this.instances.set(id, rec);
    return rec;
  }

  _syncEntity(id, modelKey, x, y, angle, bank = 0, scale = 1.0, dt = 0.016, timeScale = 1.0, primaryHex = null, accentHex = null) {
    const tintKey = `${primaryHex || ''}_${accentHex || ''}`;
    let rec = this.instances.get(id);
    if (!rec || rec.modelKey !== modelKey || rec.tintKey !== tintKey) {
      if (rec) {
        this.worldGroup.remove(rec.group);
        this.instances.delete(id);
      }
      rec = this._spawnInstance(id, modelKey, scale, tintKey, primaryHex, accentHex);
    }
    rec.group.visible = true;
    rec.group.position.set(x * WORLD_SCALE, 0, y * WORLD_SCALE);
    rec.group.rotation.set(0, -angle - Math.PI / 2, bank);
    if (rec.mixer) {
      rec.mixer.timeScale = timeScale;
      rec.mixer.update(dt);
    }
    return rec;
  }

  /** True when an entity is worth drawing. Far ones keep their instance, hidden. */
  _inView(id, x, y, activeIds) {
    const dx = x * WORLD_SCALE - this.focus.x;
    const dz = y * WORLD_SCALE - this.focus.z;
    const lim = CULL_DIST * WORLD_SCALE * Math.max(1, 1 / this.userZoom);
    if (dx * dx + dz * dz <= lim * lim) return true;
    const rec = this.instances.get(id);
    if (rec) { rec.group.visible = false; activeIds.add(id); }
    return false;
  }

  _droneOffset(formation, idx, count, baseAngle, shipAngle) {
    if (formation === 'arrow') {
      const side = idx % 2 === 0 ? 1 : -1;
      const row = Math.floor(idx / 2) + 1;
      const ang = shipAngle + Math.PI + side * 0.55;
      return { dx: Math.cos(ang) * (44 * row), dy: Math.sin(ang) * (44 * row) };
    }
    if (formation === 'turtle') {
      const ang = baseAngle * 0.4 + (idx / count) * Math.PI * 2;
      return { dx: Math.cos(ang) * 42, dy: Math.sin(ang) * 42 };
    }
    if (formation === 'diamond') {
      const ang = (idx / Math.max(1, count)) * Math.PI * 2;
      return { dx: Math.cos(ang) * 68, dy: Math.sin(ang) * 68 };
    }
    if (formation === 'moth') {
      const side = idx % 2 === 0 ? 1 : -1;
      const ang = shipAngle + (Math.PI / 2) * side;
      return { dx: Math.cos(ang) * (54 + idx * 10), dy: Math.sin(ang) * (54 + idx * 10) };
    }
    const ang = baseAngle + (idx / Math.max(1, count)) * Math.PI * 2;
    return { dx: Math.cos(ang) * 58, dy: Math.sin(ang) * 58 };
  }

  handleEvents(events) {
    for (const ev of events) {
      if (ev.type === 'explosion') {
        this._shakeAt(ev.x, ev.y, 0.55);
        if (!this.mode2d) {
          const size = ev.size || 30;
          this.fx.explosion(ev.x, ev.y, size);
          this._breakApart(ev);
          // Large hulls go up in a chain of blasts
          for (let i = 0; i < Math.min(9, Math.floor((size - 26) / 5)); i++) {
            this.pops.push({ t: 0.12 + i * 0.13, x: ev.x + (Math.random() - 0.5) * size * 2.4, y: ev.y + (Math.random() - 0.5) * size * 2.4, size: size * (0.35 + Math.random() * 0.3) });
          }
        }
        else this._spawnBurst(ev.x, ev.y, 0xf97316, 22);
        if (this.mode2d) {
          this.fx2dExplosions.push({ x: ev.x, y: ev.y, r: 10, maxR: 54, life: 0.65, maxLife: 0.65, color: '#fb923c' });
          this.fx2dRings.push({ x: ev.x, y: ev.y, r: 6, maxR: 72, life: 0.55, maxLife: 0.55, color: '#facc15', width: 2.5 });
        }
      } else if (ev.type === 'nuke' || ev.type === 'smartbomb') {
        this._shakeAt(ev.x, ev.y, 1.5);
        this._spawnBurst(ev.x, ev.y, 0xf43f5e, 34);
        this._spawnShockwave(ev.x, ev.y, 0xfb923c, ev.radius || 280);
        this._spawnBlenderVfx('smart_bomb', ev.x, ev.y, 1.0, 1.0);
        if (this.mode2d) {
          this.fx2dExplosions.push({ x: ev.x, y: ev.y, r: 18, maxR: Math.min(260, (ev.radius || 260) * 0.7), life: 0.85, maxLife: 0.85, color: '#f43f5e' });
          this.fx2dRings.push({ x: ev.x, y: ev.y, r: 14, maxR: ev.radius || 320, life: 0.85, maxLife: 0.85, color: '#fb923c', width: 5 });
        }
      } else if (ev.type === 'modBurst') {
        this._shakeAt(ev.x, ev.y, 0.9);
        this._spawnShockwave(ev.x, ev.y, 0x7dd3fc, ev.radius);
        this._spawnBurst(ev.x, ev.y, 0x7dd3fc, 30);
        if (this.mode2d) this.fx2dRings.push({ x: ev.x, y: ev.y, r: 14, maxR: ev.radius, life: 0.6, maxLife: 0.6, color: '#7dd3fc', width: 5 });
      } else if (ev.type === 'empPulse') {
        this._shakeAt(ev.x, ev.y, 1.1);
        this._spawnShockwave(ev.x, ev.y, 0x38bdf8, ev.radius || 340);
        this._spawnBlenderVfx('emp_pulse', ev.x, ev.y, 1.0, 1.0);
        if (this.mode2d) {
          this.fx2dRings.push({ x: ev.x, y: ev.y, r: 12, maxR: ev.radius || 360, life: 0.8, maxLife: 0.8, color: '#38bdf8', width: 4.5 });
          this.fx2dRings.push({ x: ev.x, y: ev.y, r: 6, maxR: (ev.radius || 360) * 0.65, life: 0.65, maxLife: 0.65, color: '#e0f2fe', width: 2 });
        }
      } else if (ev.type === 'instantShield') {
        this._spawnBurst(ev.x, ev.y, 0xfacc15, 14);
        if (this.mode2d) {
          this.fx2dRings.push({ x: ev.x, y: ev.y, r: 14, maxR: 62, life: 0.55, maxLife: 0.55, color: '#facc15', width: 3 });
        }
      } else if (ev.type === 'shieldHit') {
        this.shieldFlash = 0.28;
      } else if (ev.type === 'shieldBreak') {
        this._spawnBurst(ev.x, ev.y, 0x7dd3fc, 20);
        this._spawnShockwave(ev.x, ev.y, 0x38bdf8, 40 + (ev.size || 30) * 1.4);
        if (this.mode2d) this.fx2dRings.push({ x: ev.x, y: ev.y, r: 12, maxR: 40 + (ev.size || 30) * 1.4, life: 0.4, maxLife: 0.4, color: '#7dd3fc', width: 3 });
      } else if (ev.type === 'pulsar') {
        this._shakeAt(ev.x, ev.y, 1.0);
        this._spawnShockwave(ev.x, ev.y, 0xc084fc, 760);
        if (this.mode2d) {
          this.fx2dRings.push({ x: ev.x, y: ev.y, r: 22, maxR: 520, life: 0.95, maxLife: 0.95, color: '#c084fc', width: 4 });
        }
      } else if (ev.type === 'impact') {
        this._spawnBurst(ev.x, ev.y, ev.color || 0xf97316, 16);
        this._spawnShockwave(ev.x, ev.y, ev.color || 0xf97316, ev.radius || 90);
        this._shakeAt(ev.x, ev.y, 0.5);
        if (this.mode2d) this.fx2dRings.push({ x: ev.x, y: ev.y, r: 8, maxR: ev.radius || 90, life: 0.4, maxLife: 0.4, color: ev.color || '#f97316', width: 4 });
      } else if (ev.type === 'dmgNum') {
        // Rapid hits on the same unit merge into one number instead of stacking
        const big = typeof ev.amount === 'number' ? ev.amount : 0;
        const near = big && this.dmgNums.find((d) => d.sum && d.color === (ev.color || '#fff') && d.life > 0.72 && Math.abs(d.x - ev.x) < 30 && Math.abs(d.y0 - ev.y) < 30);
        if (near) {
          near.sum += big; near.txt = near.sum.toLocaleString();
        } else {
          if (this.dmgNums.length > 60) this.dmgNums.shift();
          this.dmgNums.push({ x: ev.x + (Math.random() - 0.5) * 14, y: ev.y, y0: ev.y, sum: big, txt: big ? big.toLocaleString() : `${ev.amount}`, color: ev.color || '#fff', life: 0.9 });
        }
      }
    }
  }

  /** Camera shake that fades with distance, so far-away fights do not rattle the screen. */
  _shakeAt(x, y, power) {
    const d = Math.hypot(x * WORLD_SCALE - this.focus.x, y * WORLD_SCALE - this.focus.z) / WORLD_SCALE;
    this.shake = Math.min(1.5, Math.max(this.shake, power * Math.max(0, 1 - d / 900)));
  }

  _spawnBlenderVfx(modelKey, wx, wy, scale = 1.0, life = 1.0) {
    if (this.mode2d) return;
    const tpl = this.templates.get(modelKey);
    if (!tpl) return;
    const group = cloneSkinned(tpl.scene);
    group.scale.setScalar(scale);
    group.position.set(wx * WORLD_SCALE, 0.1, wy * WORLD_SCALE);
    let mixer = null;
    if (tpl.animations && tpl.animations.length) {
      mixer = new THREE.AnimationMixer(group);
      for (const clip of tpl.animations) mixer.clipAction(clip).play();
    }
    this.vfxGroup.add(group);
    this.vfxModels.push({ group, mixer, life });
  }

  _spawnShockwave(wx, wy, color, maxRadius) {
    if (!this.mode2d) this.fx.shock(wx, wy, color, maxRadius);
  }

  _spawnBurst(wx, wy, color, count) {
    if (this.mode2d) {
      const hex = typeof color === 'number' ? `#${color.toString(16).padStart(6, '0')}` : color;
      const n = Math.min(26, count);
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 35 + Math.random() * 140;
        const life = 0.35 + Math.random() * 0.45;
        this.fx2dParticles.push({
          x: wx, y: wy,
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          r: 1.8 + Math.random() * 2.6,
          color: hex,
          life, maxLife: life,
        });
      }
      if (this.fx2dParticles.length > 220) this.fx2dParticles.splice(0, this.fx2dParticles.length - 220);
      return;
    }
    this.fx.burst(wx, wy, color, count);
  }

  render(state, dt, timeNow) {
    if (!state) return;
    const m = MAPS[state.mapId];

    // Battery-saver flat 2D mode: skips all WebGL rendering completely!
    if (this.mode2d) {
      this._render2D(state, m, dt, timeNow);
      return;
    }

    this._governQuality(this.frameMs);
    const size = mapSize(m);
    if (this.currentMapId !== state.mapId) {
      this.currentMapId = state.mapId;
      this.focusReady = false;
      this.trails.clear();
      this.backdrop.paint(m.id);
      this._paintPlanet(m);
      this.sceneSize = size;
      this.scenery.build(m, size, this.templates);
      this.remains.clear();
      this.ripples.clear();
      this.shots.list.length = 0;
      this.pops.length = 0;
      this.borderLine.scale.set(size.w * WORLD_SCALE, 1, size.h * WORLD_SCALE);
      this.scene.background.copy(this.backdrop.base);
      this.scene.fog.color.copy(this.backdrop.base);
    }

    const activeIds = new Set();
    this._moveFocus(state, dt);

    // Background 3D Planet
    this.planet.visible = !!m.planet;
    if (m.planet) {
      // Strong parallax: the planet drifts slowly across the view over the whole sector
      const cx = size.w * WORLD_SCALE * 0.5;
      const cz = size.h * WORLD_SCALE * 0.45;
      const spot = this.planetSpot;
      this.planet.position.set(this.focus.x + spot.x + (cx - this.focus.x) * 0.12, -116, this.focus.z + spot.z + (cz - this.focus.z) * 0.12);
      this.planet.material.uniforms.uTime.value = timeNow;
    }

    // Player Ship + Skin
    const p = state.player;
    const skin = SHIP_SKINS[state.skinId] || SHIP_SKINS.default;
    if (p.alive) {
      activeIds.add('player');
      const rec = this._syncEntity('player', state.shipId, p.x, p.y, p.angle, p.bank, SHIP_VIS, dt, p.boosting ? 2.2 : 1.0, skin.primary, skin.accent);
      rec.group.visible = p.cloakTimer <= 0 || Math.floor(timeNow * 10) % 2 === 0;
      if (state.jumpTimer > 0) {
        const prog = 1 - Math.min(1, state.jumpTimer / 3.0);
        rec.group.scale.set((1 - prog * 0.25) * SHIP_VIS, SHIP_VIS, (1 + prog * 1.1) * SHIP_VIS);
        this.warpRing.visible = true;
        this.warpRing.position.set(p.x * WORLD_SCALE, 0.25, p.y * WORLD_SCALE);
        this.warpRing.rotation.z = timeNow * 6;
        const s = 1.6 - prog * 0.9;
        this.warpRing.scale.setScalar(Math.max(0.35, s));
      } else {
        rec.group.scale.setScalar(SHIP_VIS);
        this.warpRing.visible = false;
      }

      const droneDesign = DRONE_DESIGNS[state.droneDesign] || DRONE_DESIGNS.none;
      for (let i = 0; i < state.drones; i++) {
        const did = `drone_${i}`;
        activeIds.add(did);
        const { dx, dy } = this._droneOffset(state.droneFormation, i, state.drones, state.droneAngle, p.angle);
        this._syncEntity(did, 'drone_iris', p.x + dx * 1.25, p.y + dy * 1.25, p.angle, 0, 1.1, dt, 1.0, droneDesign.color, droneDesign.color);
      }

      if (state.pet?.owned && state.pet.respawnTimer <= 0) {
        activeIds.add('pet10');
        this._syncEntity('pet10', 'pet10', state.pet.x, state.pet.y, state.pet.angle, 0, 1.05, dt, 1.2);
      }
    }

    if (p.alive && p.invulnTimer > 0) {
      activeIds.add('player_shield_vfx');
      this._syncEntity('player_shield_vfx', 'instant_shield', p.x, p.y, 0, 0, 1.75, dt, 1.4);
    }

    // Rival & Allied AI Pilots (with unique skins, cloak shimmer & PRO drone formations!)
    for (const pl of state.pilots) {
      if (pl.cloakTimer > 0 && pl.faction !== state.faction) continue;
      if (!this._inView(pl.id, pl.x, pl.y, activeIds)) continue;
      activeIds.add(pl.id);
      const skin = SHIP_SKINS[pl.skinId] || SHIP_SKINS.default;
      const facColor = FACTIONS[pl.faction]?.color || '#e2e8f0';
      if (pl.ward) {
        this._syncEntity(pl.id, pl.model, pl.x, pl.y, pl.angle, pl.bank || 0, pl.still ? 2.6 : SHIP_VIS * 1.5, dt, 1, null, facColor);
        continue;
      }
      const rec = this._syncEntity(pl.id, pl.model, pl.x, pl.y, pl.angle, pl.bank || 0, SHIP_VIS, dt, pl.cfg === 2 ? 1.8 : 1.0, skin.primary, skin.accent || facColor);
      rec.group.visible = pl.cloakTimer <= 0 || Math.floor(timeNow * 10) % 2 === 0;
      if (pl.isPro && pl.drones > 0 && state.pilots.length <= 24) {
        const dCount = Math.min(3, pl.drones);
        for (let i = 0; i < dCount; i++) {
          const did = `${pl.id}_dr_${i}`;
          activeIds.add(did);
          const { dx, dy } = this._droneOffset(pl.formation || 'arrow', i, dCount, state.droneAngle, pl.angle);
          this._syncEntity(did, 'drone_iris', pl.x + dx * 1.1, pl.y + dy * 1.1, pl.angle, 0, 0.9, dt, 1.0, facColor, facColor);
        }
      }
      if (pl.invulnTimer > 0) {
        const shId = `${pl.id}_shield_vfx`;
        activeIds.add(shId);
        this._syncEntity(shId, 'instant_shield', pl.x, pl.y, 0, 0, 1.7, dt, 1.4);
      }
    }

    if (m.station) {
      const sid = `station_${m.id}`;
      activeIds.add(sid);
      // Below the flight plane, so ships pass over its arms
      this._syncEntity(sid, 'station', m.station.x, m.station.y, 0.3, 0, 1.75, dt, 1.0, null, FACTIONS[m.faction]?.color).group.position.y = -7;
    }
    for (const portal of m.portals) {
      activeIds.add(portal.id);
      this._syncEntity(portal.id, 'portal', portal.x, portal.y, 0, 0, 1.5, dt, 1.0);
    }
    if (m.blackHole) {
      const bid = `bh_${m.id}`;
      activeIds.add(bid);
      this._syncEntity(bid, 'blackhole', m.blackHole.x, m.blackHole.y, 0, 0, 2.4, dt, 1.0);
    }

    if (state.cbs?.built && state.mapId === '4-4') {
      activeIds.add('cbs_44');
      this._syncEntity('cbs_44', 'cbs_station', state.cbs.x, state.cbs.y, 0, 0, 2.0, dt, 1.0, null, FACTIONS[state.cbs.faction]?.color);
    }

    if (state.spaceball) {
      activeIds.add('spaceball');
      this._syncEntity('spaceball', 'spaceball', state.spaceball.x, state.spaceball.y, 0, 0, 1.6, dt, 1.2);
    }

    if (state.dreadnought?.alive) {
      const dn = state.dreadnought;
      activeIds.add('dread_core');
      this._syncEntity('dread_core', 'dreadnought_titan', dn.x, dn.y, -Math.PI / 2, 0, 2.5, dt, 1.0);
      if (!dn.shieldsDown) {
        activeIds.add('dread_shield_dome');
        this._syncEntity('dread_shield_dome', 'instant_shield', dn.x, dn.y, 0, 0, 5.2, dt, 0.7);
      }
      for (const nd of dn.nodes) {
        if (!nd.alive) continue;
        activeIds.add(nd.id);
        this._syncEntity(nd.id, 'dreadnought_node', nd.x, nd.y, 0, 0, 1.4, dt, 1.4);
      }
    }

    if (state.leviathan?.alive) {
      const lv = state.leviathan;
      activeIds.add('lev_head');
      this._syncEntity('lev_head', 'leviathan_head', lv.x, lv.y, lv.angle, 0, 1.95, dt, 1.25);
      for (let i = 0; i < lv.segments.length; i++) {
        const sg = lv.segments[i];
        if (!sg.alive) continue;
        activeIds.add(sg.id);
        this._syncEntity(sg.id, 'leviathan_segment', sg.x, sg.y, sg.angle, 0, Math.max(1.05, 1.75 - i * 0.1), dt, 1.1);
      }
    }

    for (const bc of state.beacons || []) {
      activeIds.add(bc.id);
      const bCol = bc.owner ? (FACTIONS[bc.owner]?.color || '#38bdf8') : '#94a3b8';
      this._syncEntity(bc.id, 'beacon', bc.x, bc.y, 0, 0, 1.5, dt, 1.0, null, bCol);
    }

    for (const mn of state.mines || []) {
      activeIds.add(mn.id);
      this._syncEntity(mn.id, 'mine_tactical', mn.x, mn.y, 0, 0, 1.0, dt, 1.4);
    }

    if (state.repairPod) {
      activeIds.add('repair_pod');
      this._syncEntity('repair_pod', 'repair_pod', state.repairPod.x, state.repairPod.y, 0, 0, 1.35, dt, 1.2);
    }

    for (const a of state.aliens) {
      if (!this._inView(a.id, a.x, a.y, activeIds)) continue;
      activeIds.add(a.id);
      const face = SPINNING_ALIEN_MODELS.has(a.model) ? timeNow * 0.35 + a.x * 0.01 : a.angle;
      this._syncEntity(a.id, a.model, a.x, a.y, face, a.bank || 0, Math.max(1.4, a.size / 19), dt, a.attackAnim > 0 ? 2.4 : 1.0, a.tint, a.tint2);
    }

    for (const box of state.boxes) {
      if (!this._inView(box.id, box.x, box.y, activeIds)) continue;
      activeIds.add(box.id);
      const mKey = box.kind === 'cargoBox' ? 'cargo_box' : 'bonus_box';
      const tint = box.kind === 'missionBox' ? '#fde047' : box.kind === 'palladium' ? '#c084fc' : box.kind === 'pirateBootyBox' ? '#facc15' : null;
      this._syncEntity(box.id, mKey, box.x, box.y, 0, 0, box.kind === 'palladium' ? 0.85 : 0.95, dt, 1.0, tint, tint);
    }

    for (const [id, rec] of this.instances.entries()) {
      if (!activeIds.has(id)) {
        this.worldGroup.remove(rec.group);
        this.instances.delete(id);
      }
    }

    const dn = state.dreadnought?.alive ? state.dreadnought : null;
    const lv = state.leviathan?.alive ? state.leviathan : null;
    const tgt = (dn && state.targetId === dn.id ? dn : null)
      || (dn ? dn.nodes.find((n) => n.alive && n.id === state.targetId) : null)
      || (lv && state.targetId === lv.id ? lv : null)
      || (lv ? lv.segments.find((sg) => sg.alive && sg.id === state.targetId) : null)
      || state.aliens.find((a) => a.id === state.targetId)
      || state.pilots.find((pl) => pl.id === state.targetId);
    if (tgt) {
      const effRange = (tgt.id === 'dread_core' || tgt.id?.startsWith('dread_node') || tgt.id === 'lev_head' || tgt.id?.startsWith('lev_seg'))
        ? (state.playerRangeHint || 330) + 130
        : (state.playerRangeHint || 330);
      const inRange = Math.hypot(tgt.x - p.x, tgt.y - p.y) <= effRange;
      this.rangeRing.visible = p.alive;
      this.rangeRing.position.set(p.x * WORLD_SCALE, 0.04, p.y * WORLD_SCALE);
      this.rangeRing.scale.setScalar(effRange * WORLD_SCALE);
      this.rangeRing.material.color.setHex(state.autoOrbit ? 0x38bdf8 : inRange ? 0x4ade80 : 0xf59e0b);
    } else {
      this.rangeRing.visible = false;
    }
    this.locked = tgt || null;
    const zone = state.event?.zone;
    this.stormRing.visible = !!zone;
    if (zone) {
      this.stormRing.position.set(zone.x * WORLD_SCALE, 0.1, zone.y * WORLD_SCALE);
      this.stormRing.scale.setScalar(zone.r * WORLD_SCALE);
    }

    if (state.waypoint) {
      this.waypointMesh.visible = true;
      this.waypointMesh.position.set(state.waypoint.x * WORLD_SCALE, 0.04, state.waypoint.y * WORLD_SCALE);
      const s = 1 + Math.sin(timeNow * 6) * 0.15;
      this.waypointMesh.scale.set(s, s, 1);
    } else {
      this.waypointMesh.visible = false;
    }

    this._drawFx(state, dt, timeNow);

    for (let i = this.vfxModels.length - 1; i >= 0; i--) {
      const vm = this.vfxModels[i];
      vm.life -= dt;
      if (vm.life <= 0) {
        this.vfxGroup.remove(vm.group);
        this.vfxModels.splice(i, 1);
      } else if (vm.mixer) {
        vm.mixer.update(dt);
      }
    }

    // Camera: classic tilted view or chase cam
    this.shake = Math.max(0, this.shake - dt * 3.2);
    const jolt = this.shake * this.shake * 0.7;
    const sx = (Math.random() - 0.5) * jolt;
    const sz = (Math.random() - 0.5) * jolt;
    const f = this.focus;
    const fov = this.cineCam ? CINE_FOV : LENS.fov;
    if (this.camera.fov !== fov) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    if (this.cineCam) {
      this.tmpV.set(f.x - Math.cos(p.angle) * 11 + sx, 4.8, f.z - Math.sin(p.angle) * 11 + sz);
      this.camera.position.lerp(this.tmpV, damp(6, dt));
      this.camera.lookAt(f.x + Math.cos(p.angle) * 10, 0.4, f.z + Math.sin(p.angle) * 10);
    } else {
      // Position and look-at share one smoothed focus, so the horizon never swings
      this.boostZoom = (this.boostZoom || 0) + ((p.boosting ? 1 : 0) - (this.boostZoom || 0)) * damp(3, dt);
      const z = (this.zoom / this.userZoom) * (1 + this.boostZoom * 0.08);
      this.camera.position.set(f.x + sx, LENS.up * z, f.z + LENS.back * z + sz);
      this.camera.lookAt(f.x + sx, 0, f.z + sz);
    }
    this.starCenter.value.copy(f);
    this.backdrop.follow(f);

    this.renderer.render(this.scene, this.camera);
    this._renderOverlay(state, m, dt);
  }

  _moveFocus(state, dt) {
    const p = state.player;
    const tx = p.x * WORLD_SCALE;
    const tz = p.y * WORLD_SCALE;
    if (!this.focusReady || Math.hypot(tx - this.focus.x, tz - this.focus.z) > 60) {
      this.focus.set(tx, 0, tz);
      this.lead.set(0, 0, 0);
      this.focusReady = true;
      return;
    }
    // Look ahead of the ship, so incoming threats are seen earlier
    const k = damp(2.2, dt);
    this.lead.x += ((p.vx || 0) * WORLD_SCALE * 0.42 - this.lead.x) * k;
    this.lead.z += ((p.vy || 0) * WORLD_SCALE * 0.34 - this.lead.z) * k;
    this.focus.set(tx + this.lead.x, 0, tz + this.lead.z);
  }

  /** Writes every transient effect of the frame into the shared batch. */
  _drawFx(state, dt, timeNow) {
    const fx = this.fx;
    fx.begin();
    this._updateTrailsAndSparks(state, dt, true);
    for (const pts of this.trails.values()) {
      const n = pts.length;
      if (n < 2) continue;
      const last = pts[n - 1];
      const c = rgb(last.color);
      const w = last.boost ? 13 : 9;
      for (let i = 1; i < n; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        fx.beam(a.x, a.y, b.x, b.y, w * ((i - 1) / n), w * (i / n), c, 0.75 * ((i - 1) / n), 0.75 * (i / n), 0.05);
      }
      fx.dot(last.x, last.y, last.boost ? 24 : 16, c, 0.8, 0.1);
    }

    this._drawSky(fx);
    this._drawGates(MAPS[state.mapId].portals, fx, timeNow);
    if (this.locked) {
      // Red lock: four arcs around the hull and a thin full circle
      const u = this.locked;
      const r = Math.max(36, (u.size || 30) * 1.35);
      const c = rgb(0xff2a2a);
      fx.ring(u.x, u.y, r, 2.2, c, 0.55, 40, 0.05);
      for (let i = 0; i < 4; i++) {
        const a = timeNow * 0.9 + i * Math.PI / 2;
        fx.ring(u.x, u.y, r + 5, 5, c, 1, 8, 0.05, a, a + 0.8);
      }
    }

    this.shots.collect(state.lasers);
    this.shots.update(dt, fx, (s) => this._impact(state, s));
    for (const tb of state.tractorBeams || []) {
      fx.beam(tb.x0, tb.y0, tb.x1, tb.y1, 4, 12, rgb(0x22d3ee), 0.7, 0.35);
    }
    for (const pr of state.projectiles) {
      const c = rgb(pr.color);
      const tr = pr.trail;
      if (tr) {
        for (let i = 1; i < tr.length; i++) {
          fx.beam(tr[i - 1].x, tr[i - 1].y, tr[i].x, tr[i].y, 7 * (i - 1) / tr.length, 7 * i / tr.length, c, 0.8 * (i - 1) / tr.length, 0.8 * i / tr.length);
        }
      }
      fx.dot(pr.x, pr.y, 16, c, 1);
      fx.dot(pr.x, pr.y, 7, rgb(0xffffff), 1);
    }

    // Enemy plasma bolts: slow enough to be dodged
    for (const b of state.bolts || []) {
      const c = rgb(b.color);
      fx.beam(b.x - b.vx * 0.12, b.y - b.vy * 0.12, b.x, b.y, 2, 9, c, 0, 0.9);
      fx.dot(b.x, b.y, 17, c, 0.9);
      fx.dot(b.x, b.y, 6, rgb(0xffffff), 0.9);
    }
    // Telegraphs: the inner ring closes in; when it meets the outer one, the hit lands
    for (const h of state.hazards || []) {
      const c = rgb(h.color);
      const t = 1 - Math.max(0, h.t) / h.dur;
      if (h.kind === 'line') {
        const w = h.r * (0.35 + t * 0.65);
        fx.beam(h.x, h.y, h.x2, h.y2, w, w, c, 0.25 + t * 0.5, 0.25 + t * 0.5, 0.08);
      } else {
        fx.dot(h.x, h.y, h.r * 1.15, c, 0.22 + t * 0.4, 0.06);
        fx.ring(h.x, h.y, h.r, 5, c, 0.9, 40);
        fx.ring(h.x, h.y, h.r * t, 3.5, c, 0.7, 32);
      }
    }
    const mark = state.mission?.mark;
    if (mark) {
      const calm = state.mission.phase === 'go';
      const pulse = 0.5 + Math.sin(timeNow * 4) * 0.2;
      fx.ring(mark.x, mark.y, calm ? 120 : 62, 4, rgb(0xfde047), pulse, 48, 0.05, timeNow * 0.8, timeNow * 0.8 + Math.PI * 1.5);
      if (calm) fx.ring(mark.x, mark.y, 60 + ((timeNow * 40) % 60), 2.5, rgb(0xfde047), 0.35, 40);
    }
    for (const w of state.wake || []) {
      const k = Math.min(1, w.t / 2.4);
      fx.dot(w.x, w.y, 26 + (1 - k) * 34, rgb(0xff7a2a), 0.4 * k, 0.05);
      fx.dot(w.x, w.y, 13 * k + 5, rgb(0xffd08a), 0.55 * k, 0.07);
    }
    if (state.modRush > 0 && state.player.alive) fx.ring(state.player.x, state.player.y, 40, 3, rgb(0xc084fc), Math.min(0.8, state.modRush), 32, 0.06, timeNow * 5, timeNow * 5 + 4);
    if (state.modStill >= 1 && state.mods?.fit.includes('anchor')) fx.ring(state.player.x, state.player.y, 34, 2.5, rgb(0xa3e635), 0.6, 6, 0.06);
    if (state.skirmish) {
      const k = state.skirmish;
      fx.ring(k.x, k.y, 520, 4, rgb(0xfacc15), 0.35 + Math.sin(timeNow * 3) * 0.12, 72, 0.05, timeNow * 0.2, timeNow * 0.2 + Math.PI * 1.7);
    }
    for (const a of state.aliens) {
      if (a.elite) fx.ring(a.x, a.y, a.size * 1.7, 3.5, rgb(0xfacc15), 0.7, 28, 0.06, timeNow * 1.6, timeNow * 1.6 + Math.PI * 1.4);
    }
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i];
      p.t -= dt;
      if (p.t > 0) continue;
      this.pops.splice(i, 1);
      fx.explosion(p.x, p.y, p.size);
      this._shakeAt(p.x, p.y, p.size / 90);
    }
    if (!this.scenery.models && this.templates.size) this.scenery.build(MAPS[state.mapId], this.sceneSize, this.templates);
    this.scenery.update(dt, timeNow, this.focus, fx);
    this.remains.update(dt, fx);
    this.ripples.update(dt);
    fx.update(dt);
    fx.end();
  }

  /** A far sun with its flare, opposite the planet. It drifts with the sector like everything distant. */
  _drawSky(fx) {
    const size = this.sceneSize;
    const k = 1 / WORLD_SCALE;
    const x = (this.focus.x - 52 + (size.w * WORLD_SCALE * 0.5 - this.focus.x) * 0.14) * k;
    const y = (this.focus.z - 66 + (size.h * WORLD_SCALE * 0.5 - this.focus.z) * 0.14) * k;
    const air = this.planet.material.uniforms.uAir.value;
    const c = this.sunColor || (this.sunColor = [1, 1, 1]);
    c[0] = 0.5 + air.r * 0.5; c[1] = 0.5 + air.g * 0.5; c[2] = 0.5 + air.b * 0.5;
    const h = -58;
    fx.dot(x, y, 420, c, 0.12, h);
    fx.dot(x, y, 120, c, 0.35, h);
    fx.dot(x, y, 30, rgb(0xffffff), 1.1, h);
    for (const [dx, dy, a] of [[1, 0, 0.5], [0, 1, 0.3], [0.7, 0.7, 0.16], [0.7, -0.7, 0.16]]) {
      fx.beam(x - dx * 230, y - dy * 230, x, y, 1, 7, c, 0, a, h);
      fx.beam(x, y, x + dx * 230, y + dy * 230, 7, 1, c, a, 0, h);
    }
  }

  /** Gates: a whirl of light turning inside the ring. */
  _drawGates(portals, fx, now) {
    for (const g of portals) {
      if (Math.hypot(g.x * WORLD_SCALE - this.focus.x, g.y * WORLD_SCALE - this.focus.z) > 70) continue;
      fx.dot(g.x, g.y, 110, rgb(0x1d4ed8), 0.55, 0.3);
      for (let arm = 0; arm < 5; arm++) {
        let ox = g.x;
        let oy = g.y;
        for (let i = 1; i <= 9; i++) {
          const r = i * 6.6;
          const a = arm * 1.2566 + now * 1.5 - i * 0.3;
          const nx = g.x + Math.cos(a) * r;
          const ny = g.y + Math.sin(a) * r;
          fx.beam(ox, oy, nx, ny, 4 + i * 0.5, 4 + i * 0.55, rgb(i < 4 ? 0xbfe6ff : 0x3b9dff), 0.95 - i * 0.07, 0.88 - i * 0.07, 0.6);
          ox = nx; oy = ny;
        }
      }
      fx.dot(g.x, g.y, 24, rgb(0xffffff), 0.9, 0.7);
    }
  }

  /** A shot lands: shields ripple from the side that was hit, bare hulls throw sparks and plates. */
  _impact(state, s) {
    const ang = Math.atan2(s.y0 - s.y1, s.x0 - s.x1);
    const p = state.player;
    let unit = !s.mine && p.alive && Math.hypot(p.x - s.x1, p.y - s.y1) < 34 ? p : null;
    if (!unit) for (const list of [state.aliens, state.pilots]) {
      unit = unit || list.find((u) => Math.abs(u.x - s.x1) < (u.size || 30) + 12 && Math.abs(u.y - s.y1) < (u.size || 30) + 12);
    }
    const r = unit ? (unit === p || unit.isPilot ? 34 : Math.max(26, unit.size * 1.15)) : 0;
    const big = s.kind === 'rsb75' || s.kind === 'ucb100';
    if (unit && unit.shield > 0) {
      this.ripples.hit(unit, r * 1.6, ang, unit === p ? '#7dd3fc' : s.kind === 'sab50' ? '#c084fc' : '#60c5ff');
      this.fx.burst(s.x1 + Math.cos(ang) * r, s.y1 + Math.sin(ang) * r, 0x9fe0ff, big ? 6 : 2, 130, 3, 0.25);
      return;
    }
    if (!unit) return; // a miss flies on into the dark
    const hx = s.x1 + Math.cos(ang) * r * 0.45;
    const hy = s.y1 + Math.sin(ang) * r * 0.45;
    this.fx.flash(hx, hy, big ? 46 : 24, s.color, 0.14);
    this.fx.burst(hx, hy, 0xffc070, big ? 9 : 4, 210, 3.4, 0.35);
    this.remains.chips(hx, hy, ang, unit.tint || '#9aa4b2', big ? 4 : 1);
  }

  /** Breaks apart exactly the unit that was destroyed, never a neighbour. */
  _breakApart(ev) {
    const rec = ev.unit && this.instances.get(ev.unit);
    const tpl = rec && rec.group.visible && this.templates.get(rec.modelKey);
    if (!tpl) return;
    this.remains.burst(rec.modelKey, tpl, rec.group, ev.vx || 0, ev.vy || 0, 0.7 + (ev.size || 30) / 60);
    this.worldGroup.remove(rec.group);
    this.instances.delete(ev.unit);
  }

  _project(wx, wy, heightOffset = 1.2) {
    const v = this.tmpV.set(wx * WORLD_SCALE, heightOffset, wy * WORLD_SCALE);
    v.project(this.camera);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      visible: v.z < 1,
    };
  }

  /** Arrows for what matters out of sight: squad battle, navigator gate, locked target, boss or ace. */
  _drawPointers(ctx, state, w, h) {
    const dn = state.dreadnought?.alive ? state.dreadnought : null;
    const lv = state.leviathan?.alive ? state.leviathan : null;
    const id = state.targetId;
    const locked = id && (dn?.nodes.find((n) => n.id === id) || lv?.segments.find((g) => g.id === id)
      || (dn?.id === id && dn) || (lv?.id === id && lv)
      || state.aliens.find((a) => a.id === id) || state.pilots.find((p) => p.id === id));
    const gate = state.gpsDest && MAPS[state.mapId].portals.find((pt) => pt.to === state.gpsRoute[1]);
    const big = dn || lv || state.pilots.find((p) => p.isAceBounty && p.faction !== state.faction)
      || state.aliens.find((a) => (a.mission && ALIENS[a.typeId]?.isBoss) || a.typeId === 'singularitas' || a.typeId === 'mindfire' || a.typeId === 'emperor_kristallon');
    this._drawPointer(ctx, state, w, h, state.skirmish, '#facc15');
    this._drawPointer(ctx, state, w, h, state.mission?.mark, '#fde047');
    if (!state.mission?.mark || state.mission.mark.x !== gate?.x) this._drawPointer(ctx, state, w, h, gate, '#38bdf8');
    this._drawPointer(ctx, state, w, h, locked, '#fb7185');
    if (big && big !== locked && !state.campaign?.guide) this._drawPointer(ctx, state, w, h, big, '#c084fc');
  }

  _drawPointer(ctx, state, w, h, k, color) {
    if (!k) return;
    const dx = k.x - state.player.x;
    const dy = k.y - state.player.y;
    const d = Math.hypot(dx, dy);
    if (d < 520 / this.userZoom) return;
    const ang = Math.atan2(dy, dx);
    const r = Math.min(w, h) * 0.3;
    ctx.save();
    ctx.translate(w / 2 + Math.cos(ang) * r, h / 2 + Math.sin(ang) * r);
    ctx.fillStyle = color;
    ctx.fillText(`${Math.round(d / 10)}`, 0, 24);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-9, 10);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-9, -10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _renderOverlay(state, m, dt) {
    const ctx = this.ctx2d;
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    ctx.font = PLATE_FONT;
    ctx.textAlign = 'center';
    // Pixels per scene unit at the flight plane: labels keep clear of large and small hulls alike
    const px = h / (2 * this.camera.position.distanceTo(this.focus) * Math.tan(this.camera.fov * Math.PI / 360));
    for (const portal of m.portals) {
      const sc = this._project(portal.x, portal.y, 2.2);
      if (!sc.visible) continue;
      ctx.fillStyle = '#9fdcff';
      ctx.fillText(`⬡ ${portal.label}`, sc.x, sc.y - 52 * px / 20);
    }

    this._drawPointers(ctx, state, w, h);

    const drawUnitHud = (u, label, color, size = 30) => {
      const sc = this._project(u.x, u.y, 0);
      if (!sc.visible || sc.x < -60 || sc.x > w + 60 || sc.y < -80 || sc.y > h + 80) return;
      const r = size * WORLD_SCALE * px;
      drawPlate(ctx, sc.x, sc.y - r * 1.15 - 14, sc.y + r + 14, u, label, u.id === state.targetId ? '#ff5a5a' : color);
    };

    for (const a of state.aliens) {
      drawUnitHud(a, a.name, ALIENS[a.typeId]?.isBoss ? '#facc15' : '#ffb4a2', Math.max(26, a.size * 1.1));
    }
    for (const pl of state.pilots) {
      if (pl.cloakTimer > 0 && pl.faction !== state.faction) continue;
      const col = pl.isAceBounty ? '#facc15' : (pl.faction === state.faction ? '#4ade80' : '#fb923c');
      const tag = pl.aiState === 'repairing_at_base' ? `🔧 ${pl.callsign}` : pl.callsign;
      drawUnitHud(pl, tag, col);
    }

    if (state.dreadnought?.alive) {
      const dn = state.dreadnought;
      const sc = this._project(dn.x, dn.y, 3.6);
      if (sc.visible) {
        const bw = 130;
        ctx.fillStyle = 'rgba(15,23,42,0.9)';
        ctx.fillRect(sc.x - bw / 2, sc.y - 12, bw, 9);
        ctx.fillStyle = dn.shieldsDown ? '#f43f5e' : '#38bdf8';
        ctx.fillRect(sc.x - bw / 2, sc.y - 12, bw * Math.max(0, dn.hp / dn.maxHp), 9);
        ctx.fillStyle = dn.shieldsDown ? '#facc15' : '#7dd3fc';
        ctx.fillText(dn.shieldsDown ? `🔥 ${dn.name} (${say('coreOpen')})` : `🛡 ${dn.name} (${say('coreShut')})`, sc.x, sc.y - 18);
      }
      for (const nd of dn.nodes) {
        if (!nd.alive) continue;
        drawUnitHud(nd, `⚡ ${nd.name}`, '#38bdf8');
      }
    }

    if (state.leviathan?.alive) {
      const lv = state.leviathan;
      const aliveSegs = lv.segments.filter((sg) => sg.alive).length;
      const sc = this._project(lv.x, lv.y, 2.8);
      if (sc.visible) {
        const bw = 126;
        ctx.fillStyle = 'rgba(15,23,42,0.9)';
        ctx.fillRect(sc.x - bw / 2, sc.y - 12, bw, 9);
        ctx.fillStyle = aliveSegs === 0 ? '#f43f5e' : '#c084fc';
        ctx.fillRect(sc.x - bw / 2, sc.y - 12, bw * Math.max(0, lv.hp / lv.maxHp), 6);
        if (lv.maxShield > 0) {
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(sc.x - bw / 2, sc.y - 6, bw * Math.max(0, lv.shield / lv.maxShield), 3);
        }
        ctx.fillStyle = '#e879f9';
        ctx.fillText(aliveSegs === 0 ? `🔥 ${lv.name} (${say('headOpen')})` : `🐉 ${lv.name} (${say('segmentsLeft', { n: aliveSegs })})`, sc.x, sc.y - 17);
      }
      for (const sg of lv.segments) {
        if (sg.alive) drawUnitHud(sg, sg.name, '#a855f7');
      }
    }

    for (const bc of state.beacons || []) {
      const sc = this._project(bc.x, bc.y, 2.6);
      if (!sc.visible) continue;
      const col = bc.owner ? (FACTIONS[bc.owner]?.color || '#38bdf8') : '#cbd5e1';
      ctx.fillStyle = col;
      ctx.fillText(`🚩 ${bc.name} · ${bc.owner ? factionName(bc.owner) : say('neutral')} (${Math.round(bc.progress)}%)`, sc.x, sc.y - 8);
    }

    const me = state.player;
    if (me?.alive) {
      const maxHp = state.playerMaxHpHint || Math.max(1, me.hp);
      drawUnitHud({ x: me.x, y: me.y, hp: me.hp, maxHp, shield: me.shield, maxShield: state.playerMaxShieldHint || 0 },
        `[${factionName(state.faction)}] ${state.callsign}`, '#f1f5f9', 32);
    }

    ctx.font = '700 13px system-ui, sans-serif';
    for (let i = this.dmgNums.length - 1; i >= 0; i--) {
      const d = this.dmgNums[i];
      d.life -= dt;
      d.y -= 28 * dt;
      if (d.life <= 0) {
        this.dmgNums.splice(i, 1);
        continue;
      }
      const sc = this._project(d.x, d.y, 2.0);
      if (!sc.visible) continue;
      ctx.globalAlpha = Math.max(0, d.life / 0.9);
      ctx.fillStyle = d.color;
      ctx.font = `700 ${hitSize(d.life)}px system-ui, sans-serif`;
      ctx.fillText(d.txt, sc.x, sc.y);
    }
    ctx.globalAlpha = 1;
    if (this.shieldFlash > 0) {
      this.shieldFlash = Math.max(0, this.shieldFlash - dt);
      ctx.strokeStyle = `rgba(56, 189, 248, ${this.shieldFlash * 1.4})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
    }
    if (state.inRadiation || (state.player?.alive && state.player.hp < (state.playerMaxHpHint || 4000) * 0.28)) {
      const pulse = 0.22 + Math.sin(performance.now() * 0.008) * 0.14;
      ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.lineWidth = 16;
      ctx.strokeRect(0, 0, w, h);
    }
  }

  _render2D(state, m, dt, timeNow) {
    const ctx = this.ctx2d;
    const w = this.overlay.clientWidth || window.innerWidth;
    const h = this.overlay.clientHeight || window.innerHeight;
    const p = state.player;
    const size = mapSize(m);
    this.cam2d.x += (p.x - this.cam2d.x) * damp(12, dt);
    this.cam2d.y += (p.y - this.cam2d.y) * damp(12, dt);
    this.shake = Math.max(0, this.shake - dt * 3.5);
    const sx = (Math.random() - 0.5) * this.shake * 8;
    const sy = (Math.random() - 0.5) * this.shake * 8;


    // 2. Painted sky of the sector
    this.flatSky.paint(m.id);
    this.flatSky.draw(ctx, w, h, this.cam2d.x, this.cam2d.y);

    // 3. Multi-layer irregular parallax starfield (3 depth bands, zero grid look)
    for (const lyr of this.starLayers2d) {
      const tile = lyr.tile;
      const ox = -(((this.cam2d.x * lyr.parallax) % tile) + tile) % tile;
      const oy = -(((this.cam2d.y * lyr.parallax) % tile) + tile) % tile;
      for (let tx = ox; tx < w + tile; tx += tile) {
        for (let ty = oy; ty < h + tile; ty += tile) {
          for (let i = 0; i < lyr.stars.length; i++) {
            const st = lyr.stars[i];
            const px = tx + st.x;
            const py = ty + st.y;
            if (px < -4 || px > w + 4 || py < -4 || py > h + 4) continue;
            ctx.globalAlpha = st.a;
            ctx.fillStyle = st.color;
            ctx.fillRect(px, py, st.r, st.r);
          }
        }
      }
    }
    ctx.globalAlpha = 1;

    // 4. Parallax Blender background planet
    if (m.planet) {
      const plSize = Math.max(w, h) * 1.15;
      const plX = w * 0.68 + (size.w * 0.5 - this.cam2d.x) * 0.08;
      const plY = h * 0.55 + plSize * 0.42 + (size.h * 0.5 - this.cam2d.y) * 0.08;
      ctx.drawImage(this._planetPicture(m), plX - plSize / 2, plY - plSize / 2, plSize, plSize);
    }

    const drawSprite = (key, x, y, drawSize, angle = 0, tintColor = null) => {
      const img = this._get2DSprite(key, tintColor);
      if (!img) return false;
      ctx.save();
      ctx.translate(x, y);
      if (angle) ctx.rotate(angle);
      ctx.drawImage(img, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();
      return true;
    };

    ctx.save();
    ctx.translate(w / 2 + sx, h / 2 + sy);
    ctx.scale(this.userZoom, this.userZoom);
    ctx.translate(-this.cam2d.x, -this.cam2d.y);

    // 5. Sector Map Borders & Red Radiation Zone Warning Perimeter
    const radPad = 85;
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.38)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([12, 10]);
    ctx.strokeRect(radPad, radPad, size.w - radPad * 2, size.h - radPad * 2);
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, size.w, size.h);

    // Subtle red radiation danger wash along outer margin
    ctx.fillStyle = 'rgba(220, 38, 38, 0.08)';
    ctx.fillRect(0, 0, size.w, radPad);
    ctx.fillRect(0, size.h - radPad, size.w, radPad);
    ctx.fillRect(0, radPad, radPad, size.h - radPad * 2);
    ctx.fillRect(size.w - radPad, radPad, radPad, size.h - radPad * 2);

    // 6. Station, Portals, Black Hole, CBS, Comet Ball, Vortices, 5-3 Halcite Fog
    if (m.palladiumField) {
      const fogTop = size.h * 0.62; // crystals spawn from 64% down
      const pf = ctx.createLinearGradient(0, fogTop, 0, size.h - 85);
      pf.addColorStop(0, 'rgba(168, 85, 247, 0.02)');
      pf.addColorStop(0.5, 'rgba(168, 85, 247, 0.14)');
      pf.addColorStop(1, 'rgba(192, 132, 252, 0.22)');
      ctx.fillStyle = pf;
      ctx.fillRect(100, fogTop, size.w - 200, size.h - fogTop - 85);
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.32)';
      ctx.setLineDash([12, 8]);
      ctx.lineWidth = 1.8;
      ctx.strokeRect(100, fogTop, size.w - 200, size.h - fogTop - 85);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(232, 121, 249, 0.65)';
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(say('halciteBanner'), size.w / 2, fogTop + 26);
    }

    if (m.station) {
      if (m.hasSafeZone) {
        // Lower Home Station Peace Zone aura
        const stGrad = ctx.createRadialGradient(m.station.x, m.station.y, 18, m.station.x, m.station.y, 140);
        stGrad.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
        stGrad.addColorStop(0.7, 'rgba(251, 191, 36, 0.08)');
        stGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = stGrad;
        ctx.beginPath();
        ctx.arc(m.station.x, m.station.y, 140, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(74, 222, 128, 0.32)';
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(m.station.x, m.station.y, 130, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (!drawSprite('station', m.station.x, m.station.y, 126, timeNow * 0.12)) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(m.station.x, m.station.y, 48, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = m.hasSafeZone ? '#fde68a' : '#fda4af';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const stLabel = m.hasSafeZone
        ? say('stationHome')
        : m.palladiumExchange
          ? say('stationPirate')
          : say('stationUpper');
      ctx.fillText(stLabel, m.station.x, m.station.y - 68);
    }

    for (const pt of m.portals) {
      if (m.hasSafeZone && m.faction && m.faction === state.faction) {
        ctx.strokeStyle = 'rgba(56,189,248,0.28)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 190, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // Glowing vortex backdrop + rotating Blender jumpgate sprite
      const pg = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, 46);
      pg.addColorStop(0, 'rgba(168, 85, 247, 0.42)');
      pg.addColorStop(0.55, 'rgba(56, 189, 248, 0.24)');
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 46, 0, Math.PI * 2);
      ctx.fill();

      if (!drawSprite('portal', pt.x, pt.y, 82, timeNow * 0.55)) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 32, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Animated counter-spinning inner energy arcs
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 24, -timeNow * 1.6, -timeNow * 1.6 + Math.PI * 0.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 24, -timeNow * 1.6 + Math.PI, -timeNow * 1.6 + Math.PI * 1.65);
      ctx.stroke();

      ctx.fillStyle = '#7dd3fc';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`⬡ ${pt.label}`, pt.x, pt.y - 46);
    }

    if (m.blackHole) {
      const bh = m.blackHole;
      const bg = ctx.createRadialGradient(bh.x, bh.y, bh.horizon * 0.6, bh.x, bh.y, bh.horizon * 2.4);
      bg.addColorStop(0, 'rgba(255, 123, 41, 0.65)');
      bg.addColorStop(0.45, 'rgba(124, 58, 237, 0.35)');
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bh.x, bh.y, bh.horizon * 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(bh.x, bh.y);
      ctx.rotate(timeNow * 1.1);
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.8)';
      ctx.lineWidth = 3;
      ctx.setLineDash([18, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, bh.horizon * 1.28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(-timeNow * 2.4);
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, bh.horizon * 1.65, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      ctx.fillStyle = '#020206';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bh.x, bh.y, bh.horizon, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (state.cbs?.built && state.mapId === '4-4') {
      const cbsCol = FACTIONS[state.cbs.faction]?.color || '#38bdf8';
      if (!drawSprite('cbs_station', state.cbs.x, state.cbs.y, 92, timeNow * 0.2, cbsCol)) {
        ctx.strokeStyle = cbsCol;
        ctx.lineWidth = 3;
        ctx.strokeRect(state.cbs.x - 24, state.cbs.y - 24, 48, 48);
      }
      ctx.strokeStyle = cbsCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(state.cbs.x, state.cbs.y, 52, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (state.spaceball) {
      if (!drawSprite('spaceball', state.spaceball.x, state.spaceball.y, 64, timeNow * 0.8)) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(state.spaceball.x, state.spaceball.y, 24, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (m.vortices) {
      for (const v of m.vortices) {
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.rotate(timeNow * (v.pull > 0 ? 1.4 : -1.4));
        ctx.strokeStyle = v.pull > 0 ? 'rgba(56,189,248,0.55)' : 'rgba(192,132,252,0.55)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, 46, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    if (state.dreadnought?.alive) {
      const dn = state.dreadnought;
      if (!drawSprite('dreadnought_titan', dn.x, dn.y, 380, -Math.PI / 2)) {
        ctx.save();
        ctx.translate(dn.x, dn.y);
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = dn.shieldsDown ? '#f43f5e' : '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -170); ctx.lineTo(155, -80); ctx.lineTo(190, 90);
        ctx.lineTo(110, 155); ctx.lineTo(-110, 155); ctx.lineTo(-190, 90); ctx.lineTo(-155, -80);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      if (!dn.shieldsDown) {
        const sg = ctx.createRadialGradient(dn.x, dn.y, 160, dn.x, dn.y, 224);
        sg.addColorStop(0, 'rgba(56,189,248,0.03)');
        sg.addColorStop(0.88, 'rgba(56,189,248,0.18)');
        sg.addColorStop(1, 'rgba(56,189,248,0.55)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(dn.x, dn.y, 220, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(125,211,252,0.75)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(dn.x, dn.y, 220, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const nd of dn.nodes) {
        if (!nd.alive) continue;
        if (!drawSprite('dreadnought_node', nd.x, nd.y, 48, timeNow * 1.1)) {
          ctx.fillStyle = '#0ea5e9';
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(nd.x, nd.y, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // 7. 2D Sector Control Beacons
    for (const bc of state.beacons || []) {
      const col = bc.owner ? (FACTIONS[bc.owner]?.color || '#38bdf8') : '#94a3b8';
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.28;
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bc.x, bc.y, 220, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      if (!drawSprite('beacon', bc.x, bc.y, 58, timeNow * 0.45, bc.owner ? col : null)) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(bc.x, bc.y - 18); ctx.lineTo(bc.x + 14, bc.y);
        ctx.lineTo(bc.x, bc.y + 18); ctx.lineTo(bc.x - 14, bc.y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = col;
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🚩 ${bc.owner ? factionName(bc.owner) : say('neutral')} ${Math.round(bc.progress)}%`, bc.x, bc.y - 32);
    }

    // 8. 2D Articulated Space Leviathan (Blender head & segment sprites)
    if (state.leviathan?.alive) {
      const lv = state.leviathan;
      for (let i = lv.segments.length - 1; i >= 0; i--) {
        const sg = lv.segments[i];
        if (!sg.alive) continue;
        const sz = Math.max(40, 62 - i * 3.8);
        if (!drawSprite('leviathan_segment', sg.x, sg.y, sz, sg.angle)) {
          ctx.fillStyle = '#312e81';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(sg.x, sg.y, sz * 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      if (!drawSprite('leviathan_head', lv.x, lv.y, 82, lv.angle)) {
        ctx.save();
        ctx.translate(lv.x, lv.y);
        ctx.rotate(lv.angle);
        ctx.fillStyle = '#4c1d95';
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(36, 0); ctx.lineTo(-16, -26); ctx.lineTo(-28, 0); ctx.lineTo(-16, 26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 9. 2D Glowing Thruster Trails + Low-HP Hull Smoke/Sparks
    this._updateTrailsAndSparks(state, dt, true);
    for (const [, pts] of this.trails.entries()) {
      if (pts.length < 2) continue;
      const last = pts[pts.length - 1];
      ctx.strokeStyle = last.color;
      ctx.lineWidth = last.boost ? 3.8 : 2.2;
      ctx.globalAlpha = last.boost ? 0.65 : 0.36;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
        else ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 10. Supply Pods, Cargo Boxes, Halcite Crystals (5-3), Mines, Repair Pod, Tractor Beams
    for (const b of state.boxes) {
      if (b.kind === 'palladium') {
        const pulse = 0.8 + Math.sin(timeNow * 6 + b.x * 0.04) * 0.2;
        ctx.fillStyle = 'rgba(192,132,252,0.34)';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 12 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e879f9';
        ctx.strokeStyle = '#f5d0fe';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y - 7);
        ctx.lineTo(b.x + 6, b.y);
        ctx.lineTo(b.x, b.y + 7);
        ctx.lineTo(b.x - 6, b.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        continue;
      }
      const isBooty = b.kind === 'pirateBootyBox';
      const isCargo = b.kind === 'cargoBox';
      const pulse = 0.78 + Math.sin(timeNow * 5 + b.x * 0.05) * 0.22;
      const haloCol = isBooty ? 'rgba(250,204,21,0.34)' : isCargo ? 'rgba(251,146,60,0.30)' : 'rgba(56,189,248,0.34)';
      ctx.fillStyle = haloCol;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 13 * pulse, 0, Math.PI * 2);
      ctx.fill();

      const key = isCargo ? 'cargo_box' : 'bonus_box';
      const tintCol = isBooty ? '#facc15' : null;
      if (!drawSprite(key, b.x, b.y, 24, timeNow * 0.6, tintCol)) {
        ctx.fillStyle = isBooty ? '#facc15' : '#38bdf8';
        ctx.fillRect(b.x - 6, b.y - 6, 12, 12);
      }
    }

    for (const mn of state.mines || []) {
      const pulse = 0.7 + Math.sin(timeNow * 10 + mn.x) * 0.3;
      ctx.fillStyle = `rgba(239,68,68,${0.32 * pulse})`;
      ctx.beginPath();
      ctx.arc(mn.x, mn.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(mn.x, mn.y, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (state.repairPod) {
      const rp = state.repairPod;
      ctx.fillStyle = 'rgba(74, 222, 128, 0.09)';
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(74,222,128,0.55)';
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (!drawSprite('repair_pod', rp.x, rp.y, 44, timeNow * 0.9)) {
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const tb of state.tractorBeams || []) {
      ctx.strokeStyle = 'rgba(34,211,238,0.78)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(tb.x0, tb.y0);
      ctx.lineTo(tb.x1, tb.y1);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Ship sprite renderer with skin tinting + dynamic engine afterburner flare + vector fallback
    const draw2DShip = (x, y, ang, radius, shipId, skin, trimColor, boosting) => {
      const drawSize = radius * 3.15;
      // Dynamic glowing afterburner flame behind engine nozzles
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      const flameLen = (boosting ? radius * 1.15 : radius * 0.55) * (0.9 + Math.sin(timeNow * 28 + x) * 0.14);
      const fg = ctx.createLinearGradient(-radius * 0.7, 0, -radius * 0.7 - flameLen, 0);
      fg.addColorStop(0, boosting ? 'rgba(253,224,71,0.92)' : 'rgba(56,189,248,0.82)');
      fg.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.62, -radius * 0.34);
      ctx.lineTo(-radius * 0.62 - flameLen, 0);
      ctx.lineTo(-radius * 0.62, radius * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const tintCol = skin?.primary || null;
      if (drawSprite(shipId, x, y, drawSize, ang, tintCol)) return;

      // Fallback vector ship while PNG sprite finishes decoding
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.fillStyle = skin?.primary || '#cbd5e1';
      ctx.strokeStyle = trimColor || '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(radius * 1.15, 0);
      ctx.lineTo(-radius * 0.4, -radius * 0.85);
      ctx.lineTo(-radius * 0.8, 0);
      ctx.lineTo(-radius * 0.4, radius * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    // Classic HP + Shield bars & Nameplate
    const drawBars = (u, label, color, yOff = 30) => {
      drawPlate(ctx, u.x, u.y - yOff - 4, u.y + yOff + 8, u, label, u.id === state.targetId ? '#ff5a5a' : color);
    };

    // 11. Aliens, Pirates & Bosses (Blender top-down sprites!)
    for (const a of state.aliens) {
      const spriteKey = a.model || a.typeId;
      const drawSize = Math.max(46, a.size * 2.6);
      const rot = SPINNING_ALIEN_MODELS.has(spriteKey) ? timeNow * 0.35 + a.x * 0.01 : a.angle;
      if (!drawSprite(spriteKey, a.x, a.y, drawSize, rot, a.tint)) {
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.fillStyle = a.isBoss ? '#f43f5e' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(12, a.size * 0.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      drawBars(a, a.name, a.isBoss ? '#facc15' : '#ffb4a2', drawSize * 0.5);
    }

    if (state.dreadnought?.alive) {
      const dn = state.dreadnought;
      drawBars({ x: dn.x, y: dn.y - 165, hp: dn.hp, maxHp: dn.maxHp, shield: 0, maxShield: 0, id: dn.id },
        dn.shieldsDown ? `🔥 ${dn.name}` : `🛡 ${dn.name}`, dn.shieldsDown ? '#facc15' : '#38bdf8', 32);
      for (const nd of dn.nodes) {
        if (nd.alive) drawBars(nd, `⚡ ${nd.name}`, '#38bdf8', 32);
      }
    }

    if (state.leviathan?.alive) {
      const lv = state.leviathan;
      drawBars(lv, `🐉 ${lv.name}`, '#e879f9', 46);
      for (const sg of lv.segments) {
        if (sg.alive) drawBars(sg, sg.name, '#a855f7', 34);
      }
    }

    // 12. AI Pilots (Rivals & Allies with Blender ship sprites, drones, cloak & shield dome)
    for (const pl of state.pilots) {
      if (pl.cloakTimer > 0 && pl.faction !== state.faction) continue;
      const skin = SHIP_SKINS[pl.skinId] || SHIP_SKINS.default;
      const col = FACTIONS[pl.faction]?.color || '#fb923c';
      const trimCol = skin.accent || col;
      if (pl.cloakTimer > 0) ctx.globalAlpha = 0.36;
      draw2DShip(pl.x, pl.y, pl.angle, pl.isPro ? 22 : 20, pl.shipId || 'piranha', skin, trimCol, pl.cfg === 2 || pl.afterburnerTimer > 0);
      ctx.globalAlpha = 1;
      if (pl.isPro && pl.drones > 0) {
        const dCount = Math.min(4, pl.drones);
        for (let i = 0; i < dCount; i++) {
          const { dx, dy } = this._droneOffset(pl.formation || 'arrow', i, dCount, state.droneAngle, pl.angle);
          if (!drawSprite('drone_iris', pl.x + dx * 0.85, pl.y + dy * 0.85, 16, pl.angle, col)) {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(pl.x + dx * 0.85, pl.y + dy * 0.85, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      if (pl.invulnTimer > 0) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(pl.x, pl.y, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (pl.aiState === 'repairing_at_base') {
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.75)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(pl.x, pl.y, 24 + Math.sin(timeNow * 10) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const plLabel = pl.aiState === 'repairing_at_base' ? `🔧 ${pl.callsign}` : pl.callsign;
      drawBars(pl, plLabel, pl.isAceBounty ? '#facc15' : (pl.faction === state.faction ? '#4ade80' : '#fb923c'), 34);
    }

    // 13. Player Ship (Blender sprite + skin tint + cloak alpha + drones + Kite + nameplate)
    if (p.alive) {
      const skin = SHIP_SKINS[state.skinId] || SHIP_SKINS.default;
      const trimCol = skin.accent || FACTIONS[state.faction].color;
      if (p.cloakTimer > 0) ctx.globalAlpha = 0.36;
      draw2DShip(p.x, p.y, p.angle, 25, state.shipId, skin, trimCol, p.boosting || state.afterburnerTimer > 0);
      ctx.globalAlpha = 1;

      if (p.invulnTimer > 0) {
        const ig = ctx.createRadialGradient(p.x, p.y, 12, p.x, p.y, 34);
        ig.addColorStop(0, 'rgba(250, 204, 21, 0.06)');
        ig.addColorStop(0.8, 'rgba(250, 204, 21, 0.26)');
        ig.addColorStop(1, 'rgba(56, 189, 248, 0.5)');
        ctx.fillStyle = ig;
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 33, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (state.jumpTimer > 0) {
        const prog = 1 - Math.min(1, state.jumpTimer / 3.0);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 46 - prog * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(168,85,247,0.8)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 30 + Math.sin(timeNow * 14) * 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      const dDesign = DRONE_DESIGNS[state.droneDesign] || DRONE_DESIGNS.none;
      for (let i = 0; i < state.drones; i++) {
        const { dx, dy } = this._droneOffset(state.droneFormation, i, state.drones, state.droneAngle, p.angle);
        if (!drawSprite('drone_iris', p.x + dx, p.y + dy, 20, p.angle, dDesign.color || null)) {
          ctx.fillStyle = dDesign.color || '#38bdf8';
          ctx.beginPath();
          ctx.arc(p.x + dx, p.y + dy, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (state.pet?.owned && state.pet.respawnTimer <= 0) {
        if (!drawSprite('pet10', state.pet.x, state.pet.y, 26, state.pet.angle)) {
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.arc(state.pet.x, state.pet.y, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      drawBars({ x: p.x, y: p.y, hp: p.hp, maxHp: state.playerMaxHpHint || Math.max(1, p.hp), shield: p.shield, maxShield: state.playerMaxShieldHint || 0 },
        `[${factionName(state.faction)}] ${state.callsign}`, '#f1f5f9', 36);
    }

    // 14. Classic Rotating 4-Corner Bracket Target Lock Reticle + Range Ring
    const dn = state.dreadnought?.alive ? state.dreadnought : null;
    const lv = state.leviathan?.alive ? state.leviathan : null;
    const tgt = (dn && state.targetId === dn.id ? dn : null)
      || (dn ? dn.nodes.find((n) => n.alive && n.id === state.targetId) : null)
      || (lv && state.targetId === lv.id ? lv : null)
      || (lv ? lv.segments.find((sg) => sg.alive && sg.id === state.targetId) : null)
      || state.aliens.find((a) => a.id === state.targetId)
      || state.pilots.find((pl) => pl.id === state.targetId);
    if (tgt) {
      const rLock = Math.max(24, (tgt.size || 24) * 0.95);
      ctx.save();
      ctx.translate(tgt.x, tgt.y);
      ctx.rotate(timeNow * 1.45);
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 4; i++) {
        const a0 = i * (Math.PI / 2) + 0.18;
        const a1 = a0 + 0.72;
        ctx.beginPath();
        ctx.arc(0, 0, rLock, a0, a1);
        ctx.stroke();
        // Outer lock tick
        const mid = (a0 + a1) * 0.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(mid) * (rLock - 4), Math.sin(mid) * (rLock - 4));
        ctx.lineTo(Math.cos(mid) * (rLock + 6), Math.sin(mid) * (rLock + 6));
        ctx.stroke();
      }
      ctx.restore();

      if (p.alive) {
        const effRange = (tgt.id === 'dread_core' || tgt.id?.startsWith('dread_node') || tgt.id === 'lev_head' || tgt.id?.startsWith('lev_seg'))
          ? (state.playerRangeHint || 330) + 130
          : (state.playerRangeHint || 330);
        const inRange = Math.hypot(tgt.x - p.x, tgt.y - p.y) <= effRange;
        ctx.strokeStyle = state.autoOrbit ? 'rgba(56,189,248,0.5)' : inRange ? 'rgba(74,222,128,0.28)' : 'rgba(245,158,11,0.28)';
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, effRange, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    if (state.event?.zone) {
      const z = state.event.zone;
      ctx.strokeStyle = 'rgba(244,63,94,0.85)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (state.waypoint) {
      const wpPulse = 9 + Math.sin(timeNow * 8) * 3;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(state.waypoint.x, state.waypoint.y, wpPulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(state.waypoint.x - 5, state.waypoint.y);
      ctx.lineTo(state.waypoint.x + 5, state.waypoint.y);
      ctx.moveTo(state.waypoint.x, state.waypoint.y - 5);
      ctx.lineTo(state.waypoint.x, state.waypoint.y + 5);
      ctx.stroke();
    }

    // 15. Lasers (scaled width + bright inner core when upgraded)
    for (const l of state.lasers) {
      // Two parallel beams: colour outside, white inside
      const wide = 2.6 + (l.scale || 1) * 1.1;
      const d = Math.hypot(l.x1 - l.x0, l.y1 - l.y0) || 1;
      const nx = (-(l.y1 - l.y0) / d) * (wide + 2);
      const ny = ((l.x1 - l.x0) / d) * (wide + 2);
      ctx.beginPath();
      for (const k of [-1, 1]) {
        ctx.moveTo(l.x0 + nx * k, l.y0 + ny * k);
        ctx.lineTo(l.x1 + nx * k, l.y1 + ny * k);
      }
      ctx.strokeStyle = l.color;
      ctx.lineWidth = wide;
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = wide * 0.38;
      ctx.stroke();
    }

    if (state.mission?.mark) {
      const k = state.mission.mark;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(k.x, k.y, state.mission.phase === 'go' ? 120 : 62, timeNow, timeNow + Math.PI * 1.5); ctx.stroke();
    }
    for (const w of state.wake || []) {
      ctx.globalAlpha = 0.4 * Math.min(1, w.t / 2.4);
      ctx.fillStyle = '#fb923c';
      ctx.beginPath(); ctx.arc(w.x, w.y, 26, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }

    // 15b. Enemy bolts, telegraphed strikes, skirmish zone and elite markers
    for (const hz of state.hazards || []) {
      const t = 1 - Math.max(0, hz.t) / hz.dur;
      ctx.strokeStyle = hz.color;
      ctx.fillStyle = hz.color;
      ctx.lineWidth = 2;
      if (hz.kind === 'line') {
        ctx.globalAlpha = 0.18 + t * 0.4;
        ctx.lineWidth = hz.r * 2 * (0.35 + t * 0.65);
        ctx.beginPath(); ctx.moveTo(hz.x, hz.y); ctx.lineTo(hz.x2, hz.y2); ctx.stroke();
      } else {
        ctx.globalAlpha = 0.12 + t * 0.25;
        ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r * t, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    for (const b of state.bolts || []) {
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(b.x, b.y, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(250,204,21,0.75)';
    ctx.lineWidth = 1.8;
    for (const a of state.aliens) {
      if (!a.elite) continue;
      ctx.beginPath(); ctx.arc(a.x, a.y, a.size * 1.5, timeNow * 1.6, timeNow * 1.6 + Math.PI * 1.4); ctx.stroke();
    }

    // 16. Rockets & Curved Volley Rack Salvo Trails
    for (const pr of state.projectiles) {
      if (pr.trail && pr.trail.length >= 2) {
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = pr.isHellstorm ? 2.6 : 1.8;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        for (let i = 0; i < pr.trail.length; i++) {
          if (i === 0) ctx.moveTo(pr.trail[i].x, pr.trail[i].y);
          else ctx.lineTo(pr.trail[i].x, pr.trail[i].y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.isHellstorm ? 4.8 : 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 17. Classic 2D Explosions, Shockwaves & Sparks/Smoke
    for (let i = this.fx2dExplosions.length - 1; i >= 0; i--) {
      const ex = this.fx2dExplosions[i];
      ex.life -= dt;
      if (ex.life <= 0) { this.fx2dExplosions.splice(i, 1); continue; }
      const t = 1 - ex.life / ex.maxLife;
      const rad = ex.r + (ex.maxR - ex.r) * Math.pow(t, 0.55);
      const eg = ctx.createRadialGradient(ex.x, ex.y, rad * 0.1, ex.x, ex.y, rad);
      eg.addColorStop(0, `rgba(255, 251, 235, ${(1 - t) * 0.95})`);
      eg.addColorStop(0.4, `rgba(251, 146, 60, ${(1 - t) * 0.78})`);
      eg.addColorStop(0.78, `rgba(239, 68, 68, ${(1 - t) * 0.42})`);
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = this.fx2dRings.length - 1; i >= 0; i--) {
      const rg = this.fx2dRings[i];
      rg.life -= dt;
      if (rg.life <= 0) { this.fx2dRings.splice(i, 1); continue; }
      const t = 1 - rg.life / rg.maxLife;
      const rad = rg.r + (rg.maxR - rg.r) * t;
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = Math.max(1.2, rg.width * (1 - t * 0.6));
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (let i = this.fx2dParticles.length - 1; i >= 0; i--) {
      const pt = this.fx2dParticles[i];
      pt.life -= dt;
      if (pt.life <= 0) { this.fx2dParticles.splice(i, 1); continue; }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 18. Floating damage numbers
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = this.dmgNums.length - 1; i >= 0; i--) {
      const d = this.dmgNums[i];
      d.life -= dt;
      d.y -= 24 * dt;
      if (d.life <= 0) { this.dmgNums.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, d.life / 0.9);
      ctx.fillStyle = d.color;
      ctx.font = `700 ${hitSize(d.life)}px system-ui, sans-serif`;
      ctx.fillText(d.txt, d.x, d.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    this._drawPointers(ctx, state, w, h);

    // 19. Screen-Space 2D Shield Hit Flash & Low-HP / Radiation Warning Vignette
    if (this.shieldFlash > 0) {
      this.shieldFlash = Math.max(0, this.shieldFlash - dt);
      ctx.strokeStyle = `rgba(56, 189, 248, ${this.shieldFlash * 1.4})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, w, h);
    }
    if (state.inRadiation || (state.player?.alive && state.player.hp < (state.playerMaxHpHint || 4000) * 0.28)) {
      const pulse = 0.22 + Math.sin(performance.now() * 0.008) * 0.14;
      ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.lineWidth = 16;
      ctx.strokeRect(0, 0, w, h);
    }
  }

  _updateTrailsAndSparks(state, dt, spawn3DParticles) {
    this.trailAccum += dt;
    this.damageSparkAccum += dt;
    const shouldSample = this.trailAccum >= 0.04;
    if (shouldSample) this.trailAccum = 0;
    const shouldSpark = this.damageSparkAccum >= 0.14;
    if (shouldSpark) this.damageSparkAccum = 0;

    const aliveTrailIds = new Set();
    const recordTrail = (id, x, y, ang, color, boost, moving) => {
      aliveTrailIds.add(id);
      let pts = this.trails.get(id);
      if (!pts) { pts = []; this.trails.set(id, pts); }
      if (shouldSample && moving) {
        const tx = x - Math.cos(ang) * 18;
        const ty = y - Math.sin(ang) * 18;
        pts.push({ x: tx, y: ty, life: boost ? 0.55 : 0.35, color, boost });
        if (pts.length > 14) pts.shift();
      }
      for (let i = pts.length - 1; i >= 0; i--) {
        pts[i].life -= dt;
        if (pts[i].life <= 0) pts.splice(i, 1);
      }
    };

    const p = state.player;
    if (p.alive) {
      const boosting = p.boosting || state.afterburnerTimer > 0;
      const moving = Math.hypot(p.vx || 0, p.vy || 0) > 12;
      const col = state.afterburnerTimer > 0 ? '#facc15' : boosting ? '#38bdf8' : (FACTIONS[state.faction]?.color || '#38bdf8');
      recordTrail('player', p.x, p.y, p.angle, col, boosting, moving);
      // Low-HP Hull smoke & sparks (< 30% HP)
      if (shouldSpark && spawn3DParticles && p.hp < (state.playerMaxHpHint || 4000) * 0.3) {
        this._spawnBurst(p.x, p.y, Math.random() < 0.5 ? 0xf97316 : 0x64748b, 2);
      }
    }

    for (const pl of state.pilots) {
      const col = FACTIONS[pl.faction]?.color || '#fb923c';
      recordTrail(pl.id, pl.x, pl.y, pl.angle, col, pl.cfg === 2, true);
      if (shouldSpark && spawn3DParticles && pl.hp < pl.maxHp * 0.3) {
        this._spawnBurst(pl.x, pl.y, Math.random() < 0.5 ? 0xf97316 : 0x64748b, 2);
      }
    }

    for (const id of [...this.trails.keys()]) {
      if (!aliveTrailIds.has(id)) this.trails.delete(id);
    }
  }

  getTurntableCanvas() {
    if (this.turntable) return this.turntable.canvas;
    const canvas = document.createElement('canvas');
    canvas.width = 340;
    canvas.height = 175;
    canvas.className = 'turntable-canvas';
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(340, 175, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.3;

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 1.3));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(6, 10, 7);
    scene.add(keyLight);
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.45);
    rim.position.set(-7, 5, -6);
    scene.add(rim);
    const goldRim = new THREE.DirectionalLight(0xfacc15, 0.8);
    goldRim.position.set(4, 3, -6);
    scene.add(goldRim);

    let bayMixer = null;
    const bayTpl = this.templates.get('hangar_bay');
    if (bayTpl) {
      const bay = cloneSkinned(bayTpl.scene);
      bay.scale.setScalar(1.05);
      bay.position.y = -0.15;
      scene.add(bay);
      if (bayTpl.animations?.length) {
        bayMixer = new THREE.AnimationMixer(bay);
        for (const clip of bayTpl.animations) bayMixer.clipAction(clip).play();
      }
    } else {
      const pad = new THREE.Mesh(
        new THREE.RingGeometry(1.75, 1.9, 48),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = -0.55;
      scene.add(pad);
    }

    const camera = new THREE.PerspectiveCamera(36, 340 / 175, 0.1, 60);
    camera.position.set(0, 2.9, 5.4);
    camera.lookAt(0, -0.1, 0);

    const pivot = new THREE.Group();
    scene.add(pivot);

    this.turntable = { canvas, renderer, scene, camera, pivot, bayMixer, lastTime: 0, key: '' };
    return canvas;
  }

  renderTurntable(state, timeNow) {
    if (!this.turntable || !state || !this.turntable.canvas.isConnected) return;
    const tt = this.turntable;
    const dt = tt.lastTime ? Math.min(0.05, Math.max(0, timeNow - tt.lastTime)) : 0.016;
    tt.lastTime = timeNow;
    if (tt.bayMixer) tt.bayMixer.update(dt);
    const key = `${state.shipId}|${state.skinId}|${state.drones}|${state.droneDesign}`;
    if (tt.key !== key) {
      tt.key = key;
      while (tt.pivot.children.length) tt.pivot.remove(tt.pivot.children[0]);
      const skin = SHIP_SKINS[state.skinId] || SHIP_SKINS.default;
      const tpl = this.templates.get(state.shipId);
      if (tpl) {
        const ship = cloneSkinned(tpl.scene);
        ship.scale.setScalar(1.35);
        this._applyTint(ship, skin.primary, skin.accent);
        tt.pivot.add(ship);
      }
      const dTpl = this.templates.get('drone_iris');
      const dDesign = DRONE_DESIGNS[state.droneDesign] || DRONE_DESIGNS.none;
      if (dTpl && state.drones > 0) {
        for (let i = 0; i < state.drones; i++) {
          const ang = (i / state.drones) * Math.PI * 2;
          const dr = cloneSkinned(dTpl.scene);
          dr.scale.setScalar(0.85);
          this._applyTint(dr, dDesign.color, dDesign.color);
          dr.position.set(Math.cos(ang) * 2.05, 0.15, Math.sin(ang) * 2.05);
          tt.pivot.add(dr);
        }
      }
    }
    tt.pivot.rotation.y = timeNow * 0.75;
    tt.renderer.render(tt.scene, tt.camera);
  }
}
