/**
 * scene.js — cozy longhouse diorama for Orlog.
 * Three.js + Blender GLBs, with a static fallback when WebGL is unavailable.
 */

import * as THREE from '../vendor/three.js';
import { bossArtId } from './config.js';

const MODEL_BASE = new URL('../models/', import.meta.url).href;

const CAMERAS = {
  start: { pos: [0, 2.45, 6.8], look: [0, 1.15, -0.7], fov: 42 },
  game: { pos: [0, 1.95, 4.35], look: [0, 1.05, -0.6], fov: 38 },
  gameover: { pos: [0, 2.2, 5.6], look: [0, 1.1, -0.65], fov: 40 }
};

export function createScene(canvas, { lite = false } = {}) {
  if (lite) { return noopScene(); }
  if (!canvas) return noopScene();
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (error) {
    document.body.classList.add('scene-fallback');
    return noopScene();
  }

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.shadowMap.enabled = false;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1a0f09, 0.052);
  scene.background = new THREE.Color(0x140c08);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.08, 50);
  camera.position.set(...CAMERAS.start.pos);
  const cameraLook = new THREE.Vector3(...CAMERAS.start.look);
  camera.lookAt(cameraLook);
  const desiredPos = new THREE.Vector3(...CAMERAS.start.pos);
  const desiredLook = new THREE.Vector3(...CAMERAS.start.look);
  let desiredFov = CAMERAS.start.fov;
  let stage = 'start';

  /* ── lights ───────────────────────────────────────────────── */
  const hemi = new THREE.HemisphereLight(0xffca8a, 0x2a160c, 0.9);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0xffd1a0, 0.32);
  scene.add(ambient);
  const windowLight = new THREE.DirectionalLight(0x8fb8e4, 1.15);
  windowLight.position.set(4.5, 5, -3.5);
  windowLight.castShadow = false;
  windowLight.shadow.mapSize.set(1024, 1024);
  windowLight.shadow.camera.near = 0.5;
  windowLight.shadow.camera.far = 15;
  scene.add(windowLight);
  const fireLight = new THREE.PointLight(0xff8a34, 10.5, 8, 2);
  fireLight.position.set(-2.25, 0.8, -1.45);
  fireLight.castShadow = false;
  fireLight.shadow.mapSize.set(512, 512);
  scene.add(fireLight);
  const lanternLight = new THREE.PointLight(0xffc774, 4.0, 6, 2);
  lanternLight.position.set(1.55, 1.9, -0.2);
  scene.add(lanternLight);
  const tableLight = new THREE.PointLight(0xffa456, 2.2, 5, 2);
  tableLight.position.set(0, 1.6, 0.8);
  scene.add(tableLight);

  /* ── environment ──────────────────────────────────────────── */
  const loader = new THREE.GLTFLoader();
  const root = new THREE.Group();
  scene.add(root);
  let longhouseReady = false;
  const dynamic = { flames: [], candles: [], lanterns: [], charms: [] };
  let boss = null;
  let bossId = null;
  let bossMixer = null;
  let bossActions = {};
  let bossPose = null;
  let poseTimer = null;
  let snow = null;
  let embers = null;
  let clock = new THREE.Clock();
  let paused = false;
  let disposed = false;

  function prepareModel(object) {
    object.traverse((node) => {
      if (!node.isMesh) return;
      node.castShadow = !reduced;
      node.receiveShadow = !reduced;
      if (node.material) {
        node.material.envMapIntensity = 0.6;
      }
    });
    return object;
  }

  function collectEnvironment(object) {
    object.traverse((node) => {
      if (/^Flame|^CandleFlame/.test(node.name)) dynamic.flames.push(node);
      else if (/^Candle$/.test(node.name)) dynamic.candles.push(node);
      else if (/^Lantern(Glow|Body|Rod|Cap)/.test(node.name)) dynamic.lanterns.push(node);
      else if (/^Charm/.test(node.name)) dynamic.charms.push(node);
    });
  }

  function fallbackRoom() {
    const group = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x3d2114, roughness: 0.9 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.15, 5.2), wood);
    floor.position.set(0, -0.08, 0); floor.receiveShadow = true; group.add(floor);
    const back = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3, 0.16), wood);
    back.position.set(0, 1.5, -2.5); back.receiveShadow = true; group.add(back);
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.14, 1.4), new THREE.MeshStandardMaterial({ color: 0x7d4e27, roughness: 0.8 }));
    table.position.set(0, 0.8, 0.3); table.castShadow = true; table.receiveShadow = true; group.add(table);
    for (const x of [-1.05, 1.05]) for (const z of [-0.3, 0.85]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.78, 0.15), wood);
      leg.position.set(x, 0.4, z); leg.castShadow = true; group.add(leg);
    }
    const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.8, 0.35), new THREE.MeshStandardMaterial({ color: 0x45403a, roughness: 0.95 }));
    hearth.position.set(-2.25, 0.9, -2.15); group.add(hearth);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.8, 7), new THREE.MeshStandardMaterial({ color: 0xff7a20, emissive: 0xff4a00, emissiveIntensity: 2 }));
    flame.position.set(-2.25, 0.55, -1.55); flame.name = 'FlameFallback'; group.add(flame); dynamic.flames.push(flame);
    return group;
  }

  loader.loadAsync(`${MODEL_BASE}longhouse.glb`)
    .then((gltf) => {
      const model = prepareModel(gltf.scene);
      collectEnvironment(model);
      root.add(model);
      longhouseReady = true;
    })
    .catch(() => {
      root.add(fallbackRoom());
      longhouseReady = true;
    });

  /* ── particles: snow outside + embers near hearth ─────────── */
  function makeParticles(count, color, size, area, yRange, drift) {
    const positions = new Float32Array(count * 3);
    const seeds = [];
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = area[0] + Math.random() * (area[2] - area[0]);
      positions[i * 3 + 1] = yRange[0] + Math.random() * (yRange[1] - yRange[0]);
      positions[i * 3 + 2] = area[1] + Math.random() * (area[3] - area[1]);
      seeds.push({ speed: drift[0] + Math.random() * drift[1], phase: Math.random() * Math.PI * 2 });
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending });
    const points = new THREE.Points(geometry, material);
    points.userData.seeds = seeds;
    points.frustumCulled = false;
    return points;
  }

  if (!reduced) {
    snow = makeParticles(140, 0x9fc5e8, 0.03, [-3, -2.4, 3, -0.8], [0.4, 2.7], [0.001, 0.005]);
    embers = makeParticles(32, 0xff8b3c, 0.045, [-2.8, -1.9, -1.6, -1.2], [0.2, 1.4], [0.01, 0.025]);
    scene.add(snow, embers);
  }

  /* ── boss loading and poses ───────────────────────────────── */
  const bossCache = new Map();
  let loadToken = 0;

  function posePrefix(name) {
    return name.split('_')[0];
  }

  function playPose(name, { once = false } = {}) {
    if (!bossMixer) return;
    bossPose = name;
    const matching = Object.entries(bossActions).filter(([clip]) => clip.startsWith(name + '_'));
    const all = Object.entries(bossActions);
    for (const [, action] of all) {
      if (!matching.some(([clip]) => clip === action.getClip().name)) action.fadeOut(0.18);
    }
    matching.forEach(([, action]) => {
      action.reset();
      action.setEffectiveWeight(1);
      if (once) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.clampWhenFinished = false;
      }
      action.fadeIn(0.18).play();
    });
  }

  function loadBoss(id) {
    if (!id || id === bossId) return Promise.resolve();
    bossId = id;
    const token = ++loadToken;
    const artId = bossArtId(id);
    const file = `${MODEL_BASE}bosses/${artId}.glb`;
    const promise = bossCache.has(artId) ? bossCache.get(artId) : loader.loadAsync(file);
    bossCache.set(artId, promise);
    return promise.then((gltf) => {
      if (token !== loadToken || disposed) return;
      if (boss) {
        root.remove(boss);
        bossMixer = null;
        bossActions = {};
      }
      boss = prepareModel(THREE.SkeletonUtils ? THREE.SkeletonUtils.clone(gltf.scene) : gltf.scene.clone(true));
      boss.name = 'Boss_' + id;
      boss.position.set(0, 0, -1.2);
      boss.scale.setScalar(0.74);
      boss.rotation.y = 0;
      root.add(boss);
      bossMixer = new THREE.AnimationMixer(boss);
      bossActions = {};
      for (const clip of gltf.animations) {
        const action = bossMixer.clipAction(clip);
        bossActions[clip.name] = action;
      }
      playPose('Greet', { once: true });
      clearTimeout(poseTimer);
      poseTimer = setTimeout(() => { if (bossPose === 'Greet') playPose('Idle'); }, 1900);
    }).catch(() => {
      // The longhouse still works; a missing boss is a quiet guest.
      if (token === loadToken) bossId = null;
    });
  }

  function playOneShot(name) {
    if (!bossMixer) return;
    playPose(name, { once: true });
    clearTimeout(poseTimer);
    poseTimer = setTimeout(() => { if (bossPose === name) playPose('Idle'); }, 2200);
  }

  /* ── camera shake / FX ───────────────────────────────────── */
  let shake = 0;
  function shakeCamera(amount = 0.08) {
    if (reduced) return;
    shake = Math.max(shake, amount);
  }

  function pulseFire(strength = 1) {
    fireLight.userData.pulse = Math.max(fireLight.userData.pulse || 0, strength);
  }

  /* ── public API ───────────────────────────────────────────── */
  function setStage(next) {
    if (!CAMERAS[next]) return;
    stage = next;
    const target = CAMERAS[next];
    desiredPos.set(...target.pos);
    desiredLook.set(...target.look);
    desiredFov = target.fov;
  }

  function setBoss(id) {
    return loadBoss(id || 'b1');
  }

  function setPhase(phase) {
    if (phase === 'godfavor') playOneShot('Taunt');
    if (phase === 'resolution') playOneShot('Hit');
  }

  function onRoll() {
    shakeCamera(0.03);
    pulseFire(0.6);
  }

  function onFavor(favorId) {
    playOneShot('Taunt');
    pulseFire(favorId === 'thor' || favorId === 'baldr' ? 2.2 : 0.8);
  }

  function onHit(target) {
    if (target === 'boss') playOneShot('Hit');
    else {
      shakeCamera(0.12);
      playOneShot('Taunt');
    }
  }

  function onFinish(won) {
    if (won) playOneShot('Lose');
    else playOneShot('Win');
    shakeCamera(0.06);
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  }

  let lastFrame = 0;
  function animate(now = 0) {
    if (disposed) return;
    requestAnimationFrame(animate);
    if (paused) return;
    if (document.hidden) return;
    if (now - lastFrame < 30) return;
    lastFrame = now;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    if (!reduced) {
      dynamic.flames.forEach((flame, index) => {
        const s = 0.8 + Math.sin(t * 5 + index * 1.7) * 0.13 + Math.sin(t * 9 + index) * 0.06;
        flame.scale.set(1, s, 1);
        flame.rotation.y = Math.sin(t * 1.8 + index) * 0.18;
      });
      dynamic.lanterns.forEach((node, index) => {
        node.rotation.z = Math.sin(t * 0.7 + index) * 0.035;
      });
      dynamic.charms.forEach((node, index) => {
        node.rotation.z = Math.sin(t * 0.9 + index * 1.4) * 0.04;
      });
      fireLight.intensity = 10.0 + Math.sin(t * 7.2) * 1.2 + Math.sin(t * 13.4) * 0.5;
      if (fireLight.userData.pulse) {
        fireLight.intensity += fireLight.userData.pulse;
        fireLight.userData.pulse = Math.max(0, fireLight.userData.pulse - dt * 3);
      }
      lanternLight.intensity = 3.8 + Math.sin(t * 2.1) * 0.18;
      if (snow) {
        const pos = snow.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += 1) {
          const seed = snow.userData.seeds[i];
          pos.array[i * 3] += Math.sin(t * 0.6 + seed.phase) * 0.0008;
          pos.array[i * 3 + 1] -= seed.speed;
          if (pos.array[i * 3 + 1] < 0.2) pos.array[i * 3 + 1] = 2.7;
        }
        pos.needsUpdate = true;
      }
      if (embers) {
        const pos = embers.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += 1) {
          const seed = embers.userData.seeds[i];
          pos.array[i * 3 + 1] += seed.speed;
          pos.array[i * 3] += Math.sin(t * 1.6 + seed.phase) * 0.0018;
          if (pos.array[i * 3 + 1] > 1.5) pos.array[i * 3 + 1] = 0.2;
        }
        pos.needsUpdate = true;
      }
    }
    if (bossMixer) bossMixer.update(dt);
    // smooth camera
    camera.position.lerp(desiredPos, reduced ? 1 : 0.045);
    cameraLook.lerp(desiredLook, reduced ? 1 : 0.045);
    if (camera.fov !== desiredFov) {
      camera.fov += (desiredFov - camera.fov) * 0.08;
      camera.updateProjectionMatrix();
    }
    if (shake > 0.001) {
      const s = shake;
      camera.position.x += (Math.random() - 0.5) * s;
      camera.position.y += (Math.random() - 0.5) * s;
      shake *= 0.85;
    }
    camera.lookAt(cameraLook);
    renderer.render(scene, camera);
  }

  function onVisibility() {
    paused = document.hidden;
    if (!document.hidden) clock.getDelta();
  }

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', onVisibility);
  resize();
  animate();

  return {
    ready: true,
    setStage,
    setBoss,
    setPhase,
    onRoll,
    onFavor,
    onHit,
    onFinish,
    resize,
    dispose() {
      disposed = true;
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer.dispose();
    }
  };
}

function noopScene() {
  document.body.classList.add('scene-fallback');
  return {
    ready: false,
    setStage() {},
    setBoss() { return Promise.resolve(); },
    setPhase() {},
    onRoll() {},
    onFavor() {},
    onHit() {},
    onFinish() {},
    resize() {},
    dispose() {}
  };
}
