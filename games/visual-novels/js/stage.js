/* Visual Novels — Three.js stage: Blender dioramas, cast, particles and director. */
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import * as SkeletonUtils from '../../_vendor/three-addons/SkeletonUtils.js';
import { SCENE_CONFIG, STAGE_CONFIG } from './stage-config.js';

const MODELS = new URL('../models/', import.meta.url).href;
const CAST_IDS = new Set(['matteo', 'enzo', 'giulia', 'madre', 'padre', 'infermiera', 'unit', 'vance', 'marcel', 'maman', 'swann', 'odette', 'leonie', 'francoise', 'alyosha', 'ivan', 'dmitri', 'fdor', 'zosima', 'grushenka', 'smerdyakov', 'luca', 'riflesso']);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

function makeNoopStage() {
  return {
    enabled: false,
    ready: false,
    async init() { return false; },
    async setScene() { return false; },
    updateCast() {},
    setSpeaker() {},
    setReducedMotion() {},
    resize() {},
    resume() {},
    pause() {},
    shake() {},
    triggerEffect() {},
    dispose() {},
    get sceneId() { return null; }
  };
}

export async function createStage(canvas, options = {}) {
  if (!canvas) return makeNoopStage();
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (error) {
    return makeNoopStage();
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = false;
  renderer.setClearColor(0x090a18, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
  const loader = new GLTFLoader();
  const setRoot = new THREE.Group();
  const castRoot = new THREE.Group();
  const fxRoot = new THREE.Group();
  const lightRoot = new THREE.Group();
  scene.add(setRoot, castRoot, fxRoot, lightRoot);

  const stage = {
    enabled: true,
    ready: false,
    scene,
    camera,
    renderer,
    sceneId: null,
    config: null,
    reducedMotion: Boolean(options.reducedMotion),
    portrait: false,
    _buildToken: 0,
    _castToken: 0,
    _cast: new Map(),
    _leaving: [],
    _desiredCast: {},
    _templates: { sets: new Map(), cast: new Map() },
    _setClone: null,
    _animated: [],
    _particles: [],
    _flicker: null,
    _pulse: [],
    _fxClock: 0,
    _speaking: null,
    _shake: 0,
    _paused: true,
    _running: false,
    _lastTime: 0,
    _raf: 0,
    _listeners: {},
    _boundResize: null,
    _pointer: { x: 0, y: 0 }
  };

  const pixelRatio = () => Math.min(window.devicePixelRatio || 1, STAGE_CONFIG.maxPixelRatio || 1.6);

  stage.resize = () => {
    const parent = canvas.parentElement;
    const width = Math.max(1, parent ? parent.clientWidth : window.innerWidth);
    const height = Math.max(1, parent ? parent.clientHeight : window.innerHeight);
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    stage.portrait = width / height < 0.82;
    camera.updateProjectionMatrix();
    applyCamera();
    layoutCast();
  };

  function applyCamera() {
    const conf = stage.config || SCENE_CONFIG[stage.sceneId] || { camera: STAGE_CONFIG.camera };
    const cam = conf.camera || STAGE_CONFIG.camera;
    const look = new THREE.Vector3(...(cam.look || STAGE_CONFIG.camera.look));
    const base = new THREE.Vector3(...(cam.pos || STAGE_CONFIG.camera.pos));
    const factor = stage.portrait ? 1.4 : 1;
    const offset = base.clone().sub(look).multiplyScalar(factor);
    const pos = look.clone().add(offset);
    pos.x += stage._pointer.x * 0.16;
    pos.y += -stage._pointer.y * 0.08;
    camera.fov = cam.fov || 38;
    camera.position.copy(pos);
    camera.lookAt(look);
    camera.updateProjectionMatrix();
  }

  function anchors() {
    return stage.portrait ? STAGE_CONFIG.cast.portraitAnchors : STAGE_CONFIG.cast.anchors;
  }

  function layoutCast() {
    const map = anchors();
    for (const entry of stage._cast.values()) {
      const target = map[entry.pos] || map.center;
      entry.targetX = target[0];
      entry.targetZ = target[2];
    }
  }

  /* ---------------- scene loading ---------------- */

  async function loadSet(model) {
    if (stage._templates.sets.has(model)) return stage._templates.sets.get(model);
    const promise = loader.loadAsync(MODELS + 'sets/' + model + '.glb').then((gltf) => {
      gltf.scene.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = false;
          obj.receiveShadow = false;
          if (obj.material && obj.material.map) obj.material.map.colorSpace = THREE.SRGBColorSpace;
        }
      });
      return gltf.scene;
    });
    stage._templates.sets.set(model, promise);
    return promise;
  }

  async function loadCast(id) {
    if (stage._templates.cast.has(id)) return stage._templates.cast.get(id);
    const promise = loader.loadAsync(MODELS + 'cast/' + id + '.glb').then((gltf) => gltf.scene);
    stage._templates.cast.set(id, promise);
    return promise;
  }

  async function loadBackground(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  function clearGroup(group) {
    while (group.children.length) group.remove(group.children[0]);
  }

  function disposeLights() {
    clearGroup(lightRoot);
    stage._flicker = null;
  }

  function buildLights(conf) {
    disposeLights();
    for (const spec of conf.lights || []) {
      if (spec.type === 'hemi') {
        lightRoot.add(new THREE.HemisphereLight(spec.sky || '#ffffff', spec.ground || '#222222', spec.intensity == null ? 1 : spec.intensity));
      } else if (spec.type === 'ambient') {
        lightRoot.add(new THREE.AmbientLight(spec.color || '#ffffff', spec.intensity || 0.5));
      } else if (spec.type === 'dir') {
        const light = new THREE.DirectionalLight(spec.color || '#ffffff', spec.intensity == null ? 1.5 : spec.intensity);
        light.position.set(...(spec.pos || [-3, 5, 4]));
        light.target.position.set(...(spec.target || [0, 1, 0]));
        lightRoot.add(light);
        lightRoot.add(light.target);
      } else if (spec.type === 'point') {
        const light = new THREE.PointLight(spec.color || '#ffffff', spec.intensity || 10, spec.distance || 10, spec.decay || 1.7);
        light.position.set(...(spec.pos || [0, 2, 0]));
        lightRoot.add(light);
      }
    }
    if (conf.flicker) {
      const f = conf.flicker;
      const light = new THREE.PointLight(f.color || '#ffb060', f.intensity || 10, f.distance || 6, f.decay || 1.7);
      light.position.set(...(f.pos || [0, 1.5, 0]));
      lightRoot.add(light);
      stage._flicker = { light, base: f.intensity || 10 };
    }
  }

  function setupFx(conf) {
    clearGroup(fxRoot);
    stage._particles = [];
    const fx = conf.fx || {};
    const color = conf.fxColor || '#ffffff';
    const emitter = conf.emitter || [0, 0.9, 0.6];
    const countScale = stage.portrait ? 0.7 : 1;
    const addPoints = (kind, count, size, opacity, colorValue, spawn, update) => {
      const n = Math.max(4, Math.round(count * countScale));
      const positions = new Float32Array(n * 3);
      const data = new Array(n);
      for (let i = 0; i < n; i += 1) {
        data[i] = spawn(i, n);
        data[i].positions = positions;
        positions[i * 3] = data[i].x;
        positions[i * 3 + 1] = data[i].y;
        positions[i * 3 + 2] = data[i].z;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        color: colorValue,
        size,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: kind === 'rain' || kind === 'snow' || kind === 'embers' ? THREE.NormalBlending : THREE.AdditiveBlending,
        sizeAttenuation: true
      });
      const points = new THREE.Points(geo, mat);
      points.frustumCulled = false;
      fxRoot.add(points);
      stage._particles.push({ kind, points, data, positions, update });
    };

    if (fx.rain) {
      addPoints('rain', 240 * fx.rain, 0.055, 0.5, color, () => ({
        x: (Math.random() - 0.5) * 10, y: Math.random() * 5, z: (Math.random() - 0.5) * 7 + 0.8,
        vy: 4.5 + Math.random() * 2.5, vx: -0.5 - Math.random() * 0.3
      }), (p, i, dt, t) => {
        p.y -= p.vy * dt; p.x += p.vx * dt;
        if (p.y < -0.2) { p.y = 4.8; p.x = (Math.random() - 0.5) * 10; }
        p.positions[i * 3] = p.x; p.positions[i * 3 + 1] = p.y; p.positions[i * 3 + 2] = p.z;
      });
    }
    if (fx.snow) {
      addPoints('snow', 170 * fx.snow, 0.06, 0.85, '#ffffff', () => ({
        x: (Math.random() - 0.5) * 9, y: Math.random() * 4.2, z: (Math.random() - 0.5) * 6 + 0.5,
        vy: 0.25 + Math.random() * 0.35, phase: Math.random() * 6.28
      }), (p, i, dt, t) => {
        p.y -= p.vy * dt; p.x += Math.sin(t * 0.8 + p.phase) * 0.18 * dt;
        if (p.y < 0) { p.y = 4.2; p.x = (Math.random() - 0.5) * 9; }
        p.positions[i * 3] = p.x; p.positions[i * 3 + 1] = p.y; p.positions[i * 3 + 2] = p.z;
      });
    }
    if (fx.dust) {
      addPoints('dust', 55 * fx.dust, 0.03, 0.55, color, () => ({
        x: (Math.random() - 0.5) * 7, y: 0.3 + Math.random() * 2.8, z: (Math.random() - 0.5) * 4,
        phase: Math.random() * 6.28, speed: 0.05 + Math.random() * 0.08
      }), (p, i, dt, t) => {
        p.y += Math.sin(t * 0.5 + p.phase) * 0.02 * dt;
        p.x += Math.cos(t * 0.35 + p.phase) * 0.04 * dt;
        p.positions[i * 3] = p.x + Math.sin(t * 0.2 + p.phase) * 0.08;
        p.positions[i * 3 + 1] = p.y;
        p.positions[i * 3 + 2] = p.z;
      });
    }
    if (fx.embers) {
      addPoints('embers', 42 * fx.embers, 0.042, 0.85, '#ff9c5e', () => ({
        x: emitter[0] + (Math.random() - 0.5) * 0.9, y: emitter[1] + Math.random() * 0.4, z: emitter[2] + (Math.random() - 0.5) * 0.6,
        vy: 0.3 + Math.random() * 0.4, phase: Math.random() * 6.28
      }), (p, i, dt, t) => {
        p.y += p.vy * dt;
        if (p.y > 2.8) { p.y = emitter[1]; p.x = emitter[0] + (Math.random() - 0.5) * 0.9; }
        p.positions[i * 3] = p.x + Math.sin(t * 2 + p.phase) * 0.08;
        p.positions[i * 3 + 1] = p.y;
        p.positions[i * 3 + 2] = p.z + Math.cos(t * 1.6 + p.phase) * 0.06;
      });
    }
    if (fx.steam) {
      addPoints('steam', 22 * fx.steam, 0.055, 0.32, '#f3f7ff', () => ({
        x: emitter[0] + (Math.random() - 0.5) * 0.12, y: emitter[1] + Math.random() * 0.2, z: emitter[2] + (Math.random() - 0.5) * 0.12,
        vy: 0.22 + Math.random() * 0.18, phase: Math.random() * 6.28, life: Math.random()
      }), (p, i, dt, t) => {
        p.life += dt * 0.5;
        p.y += p.vy * dt;
        if (p.y > emitter[1] + 1.25) { p.y = emitter[1]; p.x = emitter[0] + (Math.random() - 0.5) * 0.12; p.life = 0; }
        p.positions[i * 3] = p.x + Math.sin(t * 0.9 + p.phase) * 0.10 * p.life;
        p.positions[i * 3 + 1] = p.y;
        p.positions[i * 3 + 2] = p.z;
      });
    }
    if (fx.shards) {
      addPoints('shards', 80 * fx.shards, 0.04, 0.65, color, () => ({
        x: (Math.random() - 0.5) * 7, y: 0.3 + Math.random() * 3.2, z: (Math.random() - 0.5) * 4,
        phase: Math.random() * 6.28, speed: 0.2 + Math.random() * 0.4
      }), (p, i, dt, t) => {
        p.positions[i * 3] = p.x + Math.sin(t * p.speed + p.phase) * 0.25;
        p.positions[i * 3 + 1] = p.y + Math.cos(t * p.speed * 0.7 + p.phase) * 0.16;
        p.positions[i * 3 + 2] = p.z;
      });
    }
  }

  function setupAnimated(conf, setObject) {
    stage._animated = [];
    stage._pulse = [];
    const find = (name) => setObject.getObjectByName(name);
    for (const spec of conf.spin || []) {
      const obj = find(spec.name);
      if (obj) stage._animated.push({ obj, type: 'spin', axis: spec.axis || 'y', speed: spec.speed || 0.2, base: obj.rotation[spec.axis || 'y'] });
    }
    for (const spec of conf.oscillate || []) {
      const obj = find(spec.name);
      if (obj) stage._animated.push({ obj, type: 'osc', axis: spec.axis || 'z', amp: spec.amp || 0.3, speed: spec.speed || 2, phase: spec.phase || 0, base: obj.rotation[spec.axis || 'z'] });
    }
    if (conf.pulse) {
      const obj = find(conf.pulse.name);
      if (obj) stage._pulse.push({ obj, amount: conf.pulse.amount || 0.04, speed: conf.pulse.speed || 2, base: obj.scale.clone() });
    }
    if (conf.floatPrefix) {
      setObject.traverse((obj) => {
        if (obj.name && obj.name.startsWith(conf.floatPrefix)) {
          stage._animated.push({
            obj, type: 'float', baseY: obj.position.y, baseX: obj.position.x, baseZ: obj.position.z,
            phase: (obj.id * 1.618) % 6.28, baseRotZ: obj.rotation.z
          });
        }
      });
    }
  }

  stage.setScene = async (sceneId, configOverride) => {
    if (!sceneId) return false;
    const conf = configOverride || SCENE_CONFIG[sceneId];
    if (!conf) return false;
    const token = ++stage._buildToken;
    let template;
    try {
      template = await loadSet(conf.model);
    } catch (error) {
      console.warn('[VN] missing set', conf.model, error);
      return false;
    }
    if (token !== stage._buildToken) return false;
    stage.sceneId = sceneId;
    stage.config = conf;
    if (stage._setClone) {
      setRoot.remove(stage._setClone);
      stage._setClone = null;
    }
    const clone = template.clone(true);
    clone.position.set(0, 0, 0);
    setRoot.add(clone);
    stage._setClone = clone;

    scene.background = new THREE.Color(conf.bg || '#0b0b18');
    if (conf.fog) scene.fog = new THREE.Fog(conf.fog.color, conf.fog.near || 8, conf.fog.far || 24);
    else scene.fog = null;
    buildLights(conf);
    setupFx(conf);
    setupAnimated(conf, clone);
    applyCamera();
    stage.ready = true;
    if (typeof stage._listeners.scene === 'function') stage._listeners.scene(sceneId);
    renderFrame(0);
    return true;
  };

  /* ---------------- cast ---------------- */

  function placeEntry(entry, immediate = false) {
    const map = anchors();
    const target = map[entry.pos] || map.center;
    entry.targetX = target[0];
    entry.targetZ = target[2];
    const rotY = entry.pos === 'left' ? 0.14 : entry.pos === 'right' ? -0.14 : 0;
    entry.wrapper.rotation.y = rotY;
    if (immediate) {
      entry.wrapper.position.x = target[0];
      entry.wrapper.position.z = target[2];
    }
  }

  function attachCast(id, template) {
    const group = SkeletonUtils.clone(template);
    const wrapper = new THREE.Group();
    wrapper.add(group);
    const entry = {
      id,
      wrapper,
      group,
      pos: 'center',
      bornAt: stage._fxClock,
      leaving: false,
      leaveAt: 0,
      phase: (Object.keys(stage._cast).length * 1.7 + id.length * 0.31) % 6.28,
      targetX: 0,
      targetZ: 0.9,
      parts: {
        head: group.getObjectByName('HeadPivot'),
        body: group.getObjectByName('Body'),
        armL: group.getObjectByName('ArmLPivot'),
        armR: group.getObjectByName('ArmRPivot'),
        eyeL: group.getObjectByName('EyeL'),
        eyeR: group.getObjectByName('EyeR'),
        mouth: group.getObjectByName('Mouth'),
        root: group.getObjectByName('Root') || group
      }
    };
    const desired = stage._desiredCast[id];
    if (desired) {
      entry.pos = desired.pos;
      placeEntry(entry, true);
    }
    castRoot.add(wrapper);
    stage._cast.set(id, entry);
    return entry;
  }

  stage.updateCast = (desired = {}) => {
    stage._desiredCast = { ...desired };
    const wanted = new Set(Object.keys(desired));
    for (const [id, entry] of stage._cast) {
      if (!wanted.has(id) && !entry.leaving) {
        entry.leaving = true;
        entry.leaveAt = stage._fxClock;
      }
    }
    for (const id of wanted) {
      const spec = desired[id] || {};
      const existing = stage._cast.get(id);
      if (existing && !existing.leaving) {
        if (spec.pos && spec.pos !== existing.pos) {
          existing.pos = spec.pos;
          placeEntry(existing);
        }
        continue;
      }
      if (!CAST_IDS.has(id)) continue;
      const token = ++stage._castToken;
      loadCast(id).then((template) => {
        if (stage._desiredCast[id] == null) return;
        if (stage._cast.has(id) && !stage._cast.get(id).leaving) return;
        const old = stage._cast.get(id);
        if (old) stage._cast.delete(id);
        const entry = attachCast(id, template);
        entry.pos = (stage._desiredCast[id] && stage._desiredCast[id].pos) || 'center';
        placeEntry(entry, true);
      }).catch((error) => {
        console.warn('[VN] missing cast', id, error);
      });
    }
  };

  stage.setSpeaker = (who) => {
    stage._speaking = who || null;
  };
  stage.castCount = () => stage._cast.size;

  stage.setReducedMotion = (value) => {
    stage.reducedMotion = Boolean(value);
  };

  stage.setQuality = (enabled3d) => {
    if (!enabled3d) {
      stage._paused = true;
    }
  };

  stage.pause = () => { stage._paused = true; };
  stage.resume = () => {
    stage._paused = false;
    if (!stage._running) {
      stage._running = true;
      stage._lastTime = performance.now();
      stage._raf = requestAnimationFrame(tick);
    }
  };

  stage.shake = () => {
    if (stage.reducedMotion) return;
    stage._shake = Math.min(1, stage._shake + 0.75);
  };

  stage.triggerEffect = (name) => {
    if (name === 'shake') stage.shake();
    if (name === 'flash') stage._flash = 1;
  };

  stage.dispose = () => {
    cancelAnimationFrame(stage._raf);
    stage._running = false;
    try { renderer.dispose(); } catch (error) { /* ignore */ }
  };

  /* ---------------- frame loop ---------------- */

  function updateParticles(dt, t) {
    if (stage.reducedMotion) return;
    for (const part of stage._particles) {
      for (let i = 0; i < part.data.length; i += 1) part.update(part.data[i], i, dt, t);
      part.points.geometry.attributes.position.needsUpdate = true;
    }
  }

  function updateAnimated(dt, t) {
    if (stage.reducedMotion) return;
    for (const item of stage._animated) {
      if (item.type === 'spin') {
        item.obj.rotation[item.axis] = item.base + t * item.speed;
      } else if (item.type === 'osc') {
        item.obj.rotation[item.axis] = item.base + Math.sin(t * item.speed + item.phase) * item.amp;
      } else if (item.type === 'float') {
        item.obj.position.y = item.baseY + Math.sin(t * 0.8 + item.phase) * 0.13;
        item.obj.position.x = item.baseX + Math.cos(t * 0.55 + item.phase) * 0.08;
        item.obj.rotation.z = item.baseRotZ + Math.sin(t * 0.5 + item.phase) * 0.25;
      }
    }
    for (const item of stage._pulse) {
      const s = 1 + Math.sin(t * item.speed) * item.amount;
      item.obj.scale.set(item.base.x * s, item.base.y * s, item.base.z * s);
    }
    if (stage._flicker) {
      const f = stage._flicker;
      const n = 0.82 + 0.12 * Math.sin(t * 9.3) + 0.06 * Math.sin(t * 17.7 + 1.2);
      f.light.intensity = f.base * n;
    }
  }

  function updateCastAnimations(dt, t) {
    for (const entry of stage._cast.values()) {
      const { wrapper, parts, phase } = entry;
      const born = stage._fxClock - entry.bornAt;
      const appear = easeOut(born / 0.42);
      const speaking = stage._speaking === entry.id;
      const leaving = entry.leaving;
      const leaveT = leaving ? clamp((stage._fxClock - entry.leaveAt) / 0.28, 0, 1) : 0;

      wrapper.position.x = lerp(wrapper.position.x, entry.targetX, Math.min(1, dt * 7));
      wrapper.position.z = lerp(wrapper.position.z, entry.targetZ, Math.min(1, dt * 7));
      const idleBob = stage.reducedMotion ? 0 : Math.sin(t * 1.55 + phase) * 0.012;
      const enterOffset = (1 - appear) * -0.22;
      const leaveOffset = leaving ? leaveT * -0.25 : 0;
      wrapper.position.y = idleBob + enterOffset + leaveOffset;
      const scale = (0.94 + 0.06 * appear) * (1 - leaveT * 0.06);
      wrapper.scale.setScalar(scale);

      if (stage.reducedMotion) continue;

      if (parts.head) {
        parts.head.rotation.x = Math.sin(t * 1.25 + phase) * 0.028 + (speaking ? Math.sin(t * 9.5 + phase) * 0.045 : 0);
        parts.head.rotation.y = Math.sin(t * 0.62 + phase) * 0.045 + (speaking ? Math.sin(t * 3.1 + phase) * 0.03 : 0);
        parts.head.rotation.z = Math.sin(t * 0.85 + phase) * 0.022;
      }
      if (parts.body) {
        parts.body.rotation.z = Math.sin(t * 0.75 + phase) * 0.014;
      }
      if (parts.armL) {
        const base = 0.04 + Math.sin(t * 1.2 + phase) * 0.045;
        parts.armL.rotation.x = base + (speaking ? Math.sin(t * 5.2 + phase) * 0.14 : 0);
        parts.armL.rotation.z = -0.07 - (speaking ? Math.abs(Math.sin(t * 2.8 + phase)) * 0.12 : 0);
      }
      if (parts.armR) {
        const base = -0.04 + Math.sin(t * 1.1 + phase + 1.3) * 0.045;
        parts.armR.rotation.x = base + (speaking ? Math.sin(t * 5.7 + phase + 0.8) * 0.17 : 0);
        parts.armR.rotation.z = 0.07 + (speaking ? Math.abs(Math.sin(t * 3.0 + phase + 0.5)) * 0.14 : 0);
      }
      // Blink: small periodic squash of the eye nodes.
      const blink = (t + phase * 1.7) % (3.6 + (phase % 1.3)) < 0.12;
      const eyeScale = blink ? 0.18 : 1;
      if (parts.eyeL) parts.eyeL.scale.y = eyeScale;
      if (parts.eyeR) parts.eyeR.scale.y = eyeScale;
      if (parts.mouth && speaking) {
        parts.mouth.scale.x = 1 + Math.sin(t * 15 + phase) * 0.22;
        parts.mouth.scale.z = 1 + Math.sin(t * 11 + phase) * 0.5;
      } else if (parts.mouth) {
        parts.mouth.scale.x = 1;
        parts.mouth.scale.z = 1;
      }
    }
    // Remove finished exits.
    for (const [id, entry] of [...stage._cast.entries()]) {
      if (entry.leaving && stage._fxClock - entry.leaveAt > 0.3) {
        castRoot.remove(entry.wrapper);
        stage._cast.delete(id);
        if (stage._desiredCast[id]) {
          // Re-requested while leaving: reattach on next updateCast.
          const spec = stage._desiredCast[id];
          loadCast(id).then((template) => {
            if (stage._desiredCast[id] && !stage._cast.has(id)) {
              const fresh = attachCast(id, template);
              fresh.pos = spec.pos || 'center';
              placeEntry(fresh, true);
            }
          }).catch(() => {});
        }
      }
    }
  }

  function renderFrame(dt) {
    const t = stage._fxClock;
    if (!stage.reducedMotion) {
      updateAnimated(dt, t);
      updateParticles(dt, t);
    }
    updateCastAnimations(dt, t);
    if (stage._shake > 0.001 && !stage.reducedMotion) {
      camera.position.x += (Math.random() - 0.5) * 0.12 * stage._shake;
      camera.position.y += (Math.random() - 0.5) * 0.08 * stage._shake;
      stage._shake *= Math.pow(0.02, dt);
    }
    renderer.render(scene, camera);
  }

  function tick(now) {
    if (!stage._running) return;
    stage._raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max(0.001, (now - stage._lastTime) / 1000 || 0.016));
    stage._lastTime = now;
    if (stage._paused || document.hidden) return;
    stage._fxClock += dt;
    renderFrame(dt);
  }

  // Init
  stage.resize();
  window.addEventListener('resize', stage.resize);
  window.addEventListener('pointermove', (event) => {
    if (!stage._paused) {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      stage._pointer.x = (event.clientX / w - 0.5) * 2;
      stage._pointer.y = (event.clientY / h - 0.5) * 2;
      if (!stage.reducedMotion && stage.config) applyCamera();
    }
  }, { passive: true });
  stage.resume();
  return stage;
}
