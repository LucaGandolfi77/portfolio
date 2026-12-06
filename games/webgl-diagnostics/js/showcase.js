/* GPU Lab — the live 3D showcase.
 *
 * Loads the Blender-made GPU core (assets/gpu-core.glb), builds a small
 * procedural environment for PBR reflections/transmission, and reports live
 * renderer statistics. The benchmark pauses this loop for clean measurements.
 */

import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';

const MODEL_URL = new URL('../assets/gpu-core.glb', import.meta.url).href;
const TARGET_Y = 0.9;

function radialTexture(colorA, colorB, size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, colorA);
  g.addColorStop(0.35, colorB);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function environmentTexture(renderer) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const base = ctx.createLinearGradient(0, 0, 0, 512);
  base.addColorStop(0, '#03050c');
  base.addColorStop(0.46, '#07172a');
  base.addColorStop(1, '#02030a');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 1024, 512);

  const blobs = [
    [150, 180, 230, 'rgba(64,255,224,.85)'],
    [520, 90, 300, 'rgba(128,92,255,.72)'],
    [880, 250, 250, 'rgba(255,84,196,.5)'],
    [330, 430, 280, 'rgba(44,132,255,.55)'],
    [720, 420, 190, 'rgba(255,180,92,.35)'],
  ];
  for (const [x, y, r, color] of blobs) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1024, 512);
  }
  // faint beams, like a studio softbox reflected in glass
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 5; i++) {
    const x = 70 + i * 235;
    const beam = ctx.createLinearGradient(x, 0, x + 70, 512);
    beam.addColorStop(0, 'rgba(255,255,255,0)');
    beam.addColorStop(0.45, 'rgba(160,220,255,.09)');
    beam.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(x, 0, 70, 512);
  }
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromEquirectangular(texture);
  pmrem.dispose();
  texture.dispose();
  return target;
}

function fallbackModel() {
  const group = new THREE.Group();
  group.name = 'fallback_core';
  const crystal = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.15, 1),
    new THREE.MeshPhysicalMaterial({
      color: 0x9ff9ff,
      metalness: 0.05,
      roughness: 0.04,
      transmission: 0.9,
      thickness: 1.1,
      ior: 1.45,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      emissive: 0x123c48,
      emissiveIntensity: 0.5,
    }),
  );
  crystal.position.y = 1.15;
  group.add(crystal);
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.4, 2),
    new THREE.MeshBasicMaterial({ color: 0xc08bff }),
  );
  core.name = 'core';
  core.position.y = 1.15;
  group.add(core);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xe0ac55, metalness: 1, roughness: 0.18 });
  for (let i = 0; i < 2; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.65 + i * 0.12, 0.018, 6, 96), ringMat);
    ring.name = `orbit_ring_${i}`;
    ring.position.y = 1.05;
    ring.rotation.x = Math.PI / 2 + (i ? -0.14 : 0.18);
    group.add(ring);
  }
  const board = new THREE.Mesh(
    new THREE.CylinderGeometry(2.35, 2.35, 0.14, 8),
    new THREE.MeshStandardMaterial({ color: 0x0a1a24, metalness: 0.55, roughness: 0.28 }),
  );
  board.position.y = 0.06;
  group.add(board);
  return group;
}

function countTriangles(root) {
  let triangles = 0;
  let meshes = 0;
  root.traverse((object) => {
    if (!object.isMesh || !object.geometry) return;
    meshes++;
    const geometry = object.geometry;
    const count = geometry.index ? geometry.index.count : (geometry.attributes?.position?.count || 0);
    triangles += count / 3;
  });
  return { triangles: Math.round(triangles), meshes };
}

function recenter(mesh) {
  mesh.geometry.computeBoundingSphere();
  const center = mesh.geometry.boundingSphere?.center;
  if (!center) return new THREE.Vector3();
  const copy = center.clone();
  mesh.geometry.translate(-copy.x, -copy.y, -copy.z);
  mesh.position.copy(copy);
  mesh.geometry.computeBoundingSphere();
  return copy;
}

function makeStressField() {
  const group = new THREE.Group();
  const dot = radialTexture('rgba(140,255,244,.95)', 'rgba(80,180,255,.35)');
  const materials = [
    new THREE.MeshBasicMaterial({ color: 0x6ff7e4, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false }),
    new THREE.MeshBasicMaterial({ color: 0xb18cff, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false }),
  ];
  const counts = [1400, 900];
  const rng = (() => {
    let seed = 0x1234abcd;
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  })();
  for (let m = 0; m < 2; m++) {
    const geo = new THREE.OctahedronGeometry(0.032 + m * 0.008, 0);
    const inst = new THREE.InstancedMesh(geo, materials[m], counts[m]);
    inst.frustumCulled = false;
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    for (let i = 0; i < counts[m]; i++) {
      const radius = 2.15 + rng() * 1.75;
      const angle = rng() * Math.PI * 2;
      const y = 0.2 + rng() * 3.0;
      const scale = 0.5 + rng() * 1.4;
      matrix.makeScale(scale, scale, scale);
      matrix.setPosition(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      inst.setMatrixAt(i, matrix);
      color.setHSL(m ? 0.73 + rng() * 0.09 : 0.47 + rng() * 0.08, 0.9, 0.62 + rng() * 0.2);
      inst.setColorAt(i, color);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    group.add(inst);
  }
  group.visible = false;
  group.name = 'stress_field';
  return { group, dot };
}

export async function initShowcase(options) {
  const {
    canvas,
    sparkline,
    statusEl,
    fpsEl,
    frameEl,
    callsEl,
    trisEl,
    qualityEl,
    onEvent = () => {},
  } = options;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
  } catch (error) {
    onEvent(`Renderer 3D non disponibile: ${error.message}`, 'warn');
    return null;
  }

  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let environment = null;
  try {
    environment = environmentTexture(renderer);
    scene.environment = environment.texture;
  } catch (error) {
    onEvent(`Environment PBR non disponibile: ${error.message}`, 'warn');
  }

  scene.add(new THREE.HemisphereLight(0xa9c7ff, 0x090715, 1.05));
  const key = new THREE.DirectionalLight(0xfff2df, 2.4);
  key.position.set(5.5, 9, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -5.5;
  key.shadow.camera.right = 5.5;
  key.shadow.camera.top = 5.5;
  key.shadow.camera.bottom = -5.5;
  key.shadow.camera.near = 0.1;
  key.shadow.camera.far = 30;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  key.target.position.set(0, 0.35, 0);
  scene.add(key, key.target);

  const rim = new THREE.PointLight(0x63f7ea, 24, 10, 2);
  rim.position.set(0, 1.5, 0);
  const violet = new THREE.PointLight(0xb18cff, 34, 14, 2);
  violet.position.set(-3.4, 2.8, 2.6);
  scene.add(rim, violet);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.36 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.012;
  shadow.receiveShadow = true;
  scene.add(shadow);

  const floorGlowTexture = radialTexture('rgba(111,247,228,.42)', 'rgba(120,90,255,.22)');
  const floorGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 9),
    new THREE.MeshBasicMaterial({
      map: floorGlowTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.9,
    }),
  );
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.y = -0.02;
  scene.add(floorGlow);

  const pivot = new THREE.Group();
  scene.add(pivot);

  const dustTexture = radialTexture('rgba(200,255,252,.95)', 'rgba(110,160,255,.4)', 64);
  const dustCount = reducedMotion ? 0 : 240;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSeed = (() => {
    let seed = 0x9e3779b9;
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  })();
  for (let i = 0; i < dustCount; i++) {
    const radius = 2.3 + dustSeed() * 2.6;
    const angle = dustSeed() * Math.PI * 2;
    dustPositions[i * 3] = Math.cos(angle) * radius;
    dustPositions[i * 3 + 1] = 0.2 + dustSeed() * 2.8;
    dustPositions[i * 3 + 2] = Math.sin(angle) * radius;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      map: dustTexture,
      color: 0xa4e8ff,
      size: 0.052,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  dust.name = 'dust';
  scene.add(dust);

  const stress = makeStressField();
  scene.add(stress.group);

  let model = null;
  let loaded = false;
  let fallback = false;
  let shards = [];
  let rings = [];
  let core = null;
  let coreHot = null;
  let crystal = null;
  let modelInfo = { triangles: 0, nodes: 0 };

  const stats = {
    fps: 0,
    frameMs: 0,
    calls: 0,
    triangles: 0,
    stress: false,
    paused: false,
    loaded: false,
    fallback: false,
    modelTriangles: 0,
    modelNodes: 0,
  };

  try {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(MODEL_URL);
    model = gltf.scene;
    const parts = {};
    model.traverse((object) => {
      if (object.name) parts[object.name] = object;
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (!material) continue;
          material.envMapIntensity = 1.35;
          const materialName = String(material.name || '').toLowerCase();
          if (material.transmission !== undefined && material.transmission > 0) {
            material.transmission = Math.max(material.transmission, 0.94);
            material.thickness = 1.15;
            material.ior = 1.46;
            material.roughness = Math.min(material.roughness ?? 0.05, 0.06);
            material.attenuationColor = new THREE.Color(0xbdeeff);
            material.attenuationDistance = 1.6;
            material.depthWrite = false;
            object.castShadow = false;
            object.renderOrder = 2;
          }
          if (material.emissive && material.emissive.getHex() !== 0) {
            material.emissiveIntensity = Math.max(material.emissiveIntensity || 0, 1.1);
            // The exported emissive strength is meant for Blender's view
            // transform; ACES would clip the shards and traces to white.
            if (materialName.includes('shard')) material.emissiveIntensity = 1.15;
            if (materialName.includes('trace')) material.emissiveIntensity = 1.65;
          }
          material.needsUpdate = true;
        }
      }
    });

    // The Blender shards have their orbit baked into the geometry: recenter
    // each one so it can orbit and spin around its own centre at runtime.
    for (const [name, object] of Object.entries(parts)) {
      if (/^shard_/.test(name) && object.isMesh) {
        recenter(object);
        shards.push({
          mesh: object,
          base: object.position.clone(),
          radius: Math.hypot(object.position.x, object.position.z),
          angle: Math.atan2(object.position.z, object.position.x),
          phase: Number(name.split('_')[1]) || 0,
        });
      }
      if (/^orbit_ring_/.test(name)) {
        rings.push({ mesh: object, base: object.rotation.clone(), phase: Number(name.split('_')[2]) || 0 });
      }
    }
    if (parts.core?.isMesh) {
      recenter(parts.core);
      core = parts.core;
    }
    if (parts.core_hot?.isMesh) {
      recenter(parts.core_hot);
      coreHot = parts.core_hot;
    }
    if (parts.crystal?.isMesh) crystal = parts.crystal;

    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const scale = size.x > 0 ? 4.72 / size.x : 1;
    model.scale.setScalar(scale);
    model.updateMatrixWorld(true);
    const scaled = new THREE.Box3().setFromObject(model);
    model.position.y -= scaled.min.y;
    pivot.add(model);

    modelInfo = countTriangles(model);
    modelInfo.nodes = Object.keys(parts).length;
    loaded = true;
    stats.loaded = true;
    stats.modelTriangles = Math.round(modelInfo.triangles);
    stats.modelNodes = modelInfo.nodes;
    if (statusEl) statusEl.textContent = 'GPU core online';
    onEvent(`GPU core caricato: ${Math.round(modelInfo.triangles).toLocaleString('it-IT')} triangoli, ${modelInfo.nodes} nodi`, 'ok');
  } catch (error) {
    onEvent(`Modello Blender non caricato (${error.message}); uso il fallback procedurale`, 'warn');
    model = fallbackModel();
    pivot.add(model);
    fallback = true;
    loaded = true;
    stats.loaded = true;
    stats.fallback = true;
    if (statusEl) statusEl.textContent = 'Fallback procedurale';
    modelInfo = countTriangles(model);
    modelInfo.nodes = modelInfo.meshes;
    stats.modelTriangles = modelInfo.triangles;
    stats.modelNodes = modelInfo.nodes;
  }

  let raf = 0;
  let running = false;
  let manualPaused = false;
  let benchPaused = false;
  let visible = true;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let yaw = 0.38;
  let pitch = 0.02;
  let lastInteraction = 0;
  let t = 0;
  let fps = 60;
  let frameMs = 16.7;
  let hudClock = 0;
  const sparkSamples = [];
  const clock = new THREE.Clock();
  let width = 1;
  let height = 1;
  let lookY = TARGET_Y;

  function pixelRatio() {
    const dpr = window.devicePixelRatio || 1;
    const cap = stats.stress ? 2.25 : (window.innerWidth < 760 ? 1.5 : 1.75);
    return Math.min(dpr, cap);
  }

  function resize() {
    const parent = canvas.parentElement;
    if (!parent) return;
    width = Math.max(1, parent.clientWidth);
    height = Math.max(1, parent.clientHeight);
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(width, height, false);
    const aspect = Math.max(0.42, width / height);
    camera.aspect = aspect;
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const fitWidth = 5.5;
    const fitHeight = 4.4;
    const distV = (fitHeight / 2) / Math.tan(vFov / 2);
    const distH = (fitWidth / 2) / (Math.tan(vFov / 2) * aspect);
    const distance = Math.max(distV, distH) + 0.9;
    // On portrait cards the HUD eats the bottom of the frame: look a little
    // lower so the core sits above it instead of behind it.
    lookY = aspect < 1 ? 0.58 : TARGET_Y;
    camera.position.set(0, lookY + 1.45, distance);
    camera.lookAt(0, lookY, 0);
    camera.updateProjectionMatrix();
  }

  function drawSpark() {
    if (!sparkline || !sparkline.clientWidth) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = sparkline.clientWidth;
    const h = sparkline.clientHeight || 44;
    if (sparkline.width !== Math.round(w * dpr) || sparkline.height !== Math.round(h * dpr)) {
      sparkline.width = Math.round(w * dpr);
      sparkline.height = Math.round(h * dpr);
    }
    const ctx = sparkline.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h - 6.5);
    ctx.lineTo(w, h - 6.5);
    ctx.stroke();
    if (sparkSamples.length < 2) return;
    const max = 34;
    const step = w / Math.max(1, sparkSamples.length - 1);
    const points = sparkSamples.map((value, index) => {
      const x = index * step;
      const y = h - 4 - Math.min(1, Math.max(0, value / max)) * (h - 9);
      return [x, y];
    });
    const fill = ctx.createLinearGradient(0, 0, 0, h);
    fill.addColorStop(0, 'rgba(111,247,228,.28)');
    fill.addColorStop(1, 'rgba(111,247,228,0)');
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.beginPath();
    points.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = 'rgba(125,255,238,.92)';
    ctx.lineWidth = 1.4;
    ctx.lineJoin = 'round';
    ctx.stroke();
    const last = points[points.length - 1];
    ctx.beginPath();
    ctx.arc(last[0], last[1], 1.8, 0, Math.PI * 2);
    ctx.fillStyle = '#b5fff7';
    ctx.fill();
  }

  function updateHud(dt) {
    hudClock += dt;
    if (hudClock < 0.2) return;
    hudClock = 0;
    if (fpsEl) fpsEl.textContent = String(Math.round(fps));
    if (frameEl) frameEl.textContent = frameMs.toFixed(1);
    if (callsEl) callsEl.textContent = String(stats.calls);
    if (trisEl) trisEl.textContent = stats.triangles > 999999
      ? `${(stats.triangles / 1e6).toFixed(1)}M`
      : stats.triangles.toLocaleString('it-IT');
    if (qualityEl) qualityEl.textContent = stats.stress ? 'Stress' : 'Auto';
    drawSpark();
  }

  function animate() {
    raf = 0;
    if (!running) return;
    raf = requestAnimationFrame(animate);
    const dt = Math.min(0.1, Math.max(0.0005, clock.getDelta()));
    t += reducedMotion ? 0 : dt;

    if (!visible || manualPaused || benchPaused || document.hidden) return;

    // camera-synced ambience
    camera.position.x = reducedMotion ? 0 : Math.sin(t * 0.17) * 0.18;
    camera.position.y = lookY + 1.45 + (reducedMotion ? 0 : Math.sin(t * 0.23) * 0.05);
    camera.lookAt(0, lookY + (reducedMotion ? 0 : Math.sin(t * 0.3) * 0.015), 0);

    if (!dragging && !reducedMotion && t - lastInteraction > 1.6) yaw += dt * 0.115;
    pivot.rotation.y = yaw;
    pivot.rotation.x = pitch;
    pivot.position.y = reducedMotion ? 0 : Math.sin(t * 0.6) * 0.012;

    for (const ring of rings) {
      const wobble = reducedMotion ? 0 : Math.sin(t * 0.36 + ring.phase * 1.7) * 0.18;
      ring.mesh.rotation.x = ring.base.x + wobble;
      ring.mesh.rotation.z = ring.base.z - wobble * 0.7;
    }

    if (reducedMotion) {
      if (core) core.scale.setScalar(1);
      if (coreHot) coreHot.scale.setScalar(1);
    } else {
      const pulse = 1 + Math.sin(t * 2.1) * 0.035;
      if (core) {
        core.scale.setScalar(pulse);
        if (core.material?.emissive) core.material.emissiveIntensity = 2.4 + Math.sin(t * 2.6) * 0.55;
      }
      if (coreHot) {
        coreHot.scale.setScalar(1 + Math.sin(t * 3.2 + 1) * 0.05);
        if (coreHot.material?.emissive) coreHot.material.emissiveIntensity = 3.2 + Math.cos(t * 3.4) * 0.7;
      }
      if (crystal) crystal.rotation.y += dt * 0.045;
      for (const shard of shards) {
        const angle = shard.angle + t * 0.16 + shard.phase * 0.13;
        shard.mesh.position.x = Math.cos(angle) * shard.radius;
        shard.mesh.position.z = Math.sin(angle) * shard.radius;
        shard.mesh.position.y = shard.base.y + Math.sin(t * 1.15 + shard.phase) * 0.08;
        shard.mesh.rotation.y += dt * 0.55;
        shard.mesh.rotation.x += dt * 0.22;
      }
      dust.rotation.y += dt * 0.028;
      if (stats.stress) {
        stress.group.rotation.y += dt * 0.16;
        stress.group.rotation.x = Math.sin(t * 0.25) * 0.1;
      }
    }

    renderer.render(scene, camera);
    const rawFrame = 1000 * dt;
    frameMs = frameMs * 0.86 + rawFrame * 0.14;
    fps = fps * 0.86 + (1 / dt) * 0.14;
    stats.frameMs = frameMs;
    stats.fps = fps;
    stats.calls = renderer.info.render.calls;
    stats.triangles = renderer.info.render.triangles;
    sparkSamples.push(Math.min(60, frameMs));
    if (sparkSamples.length > 96) sparkSamples.shift();
    updateHud(dt);
  }

  function start() {
    if (running) return;
    if (manualPaused || benchPaused || document.hidden || !visible) return;
    running = true;
    clock.getDelta();
    raf = requestAnimationFrame(animate);
  }

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function syncLoop() {
    if (manualPaused || benchPaused || document.hidden || !visible) stop();
    else start();
  }

  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas.parentElement);
  const visibility = new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);
    syncLoop();
  }, { threshold: 0.02 });
  visibility.observe(canvas.parentElement);
  document.addEventListener('visibilitychange', syncLoop);
  start();

  // drag to rotate with a little inertia
  const onDown = (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    lastInteraction = t;
    canvas.setPointerCapture?.(event.pointerId);
    document.getElementById('drag-hint')?.classList.add('hide');
  };
  const onMove = (event) => {
    if (!dragging) return;
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    yaw += dx * 0.006;
    pitch = Math.max(-0.42, Math.min(0.5, pitch + dy * 0.0035));
    lastInteraction = t;
  };
  const onUp = (event) => {
    dragging = false;
    canvas.releasePointerCapture?.(event.pointerId);
    lastInteraction = t;
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('pointerleave', onUp);

  function onLost(event) {
    event.preventDefault();
    stop();
    if (statusEl) statusEl.textContent = 'Contesto GPU perso';
    onEvent('Contesto WebGL del renderer perso: ricarica la pagina per ripristinarlo', 'bad');
  }
  canvas.addEventListener('webglcontextlost', onLost, false);

  return {
    get stats() { return stats; },
    get info() {
      return {
        loaded,
        fallback,
        modelTriangles: stats.modelTriangles,
        modelNodes: stats.modelNodes,
        stress: stats.stress,
        fps: stats.fps,
        frameMs: stats.frameMs,
      };
    },
    setStress(value) {
      stats.stress = !!value;
      stress.group.visible = stats.stress;
      if (qualityEl) qualityEl.textContent = stats.stress ? 'Stress' : 'Auto';
      resize();
      return stats.stress;
    },
    setPaused(value) {
      manualPaused = !!value;
      stats.paused = manualPaused;
      if (statusEl) statusEl.textContent = manualPaused ? 'Render in pausa' : (fallback ? 'Fallback procedurale' : 'GPU core online');
      syncLoop();
      return manualPaused;
    },
    pause() {
      benchPaused = true;
      syncLoop();
    },
    resume() {
      benchPaused = false;
      syncLoop();
    },
    destroy() {
      stop();
      observer.disconnect();
      visibility.disconnect();
      document.removeEventListener('visibilitychange', syncLoop);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerleave', onUp);
      canvas.removeEventListener('webglcontextlost', onLost);
      renderer.dispose();
      environment?.dispose();
      dustTexture.dispose();
      stress.dot.dispose();
      floorGlowTexture.dispose();
    },
  };
}
