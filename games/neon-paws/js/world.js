/* Three.js layer: renderer, lights, scenery boxes, the animated cat, the follow camera. Kept thin on purpose:
   all gameplay maths lives in the pure modules. */
import { pushOut } from './move.js';
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import * as SkeletonUtils from '../../_vendor/three-addons/SkeletonUtils.js';
import { mergeGeometries } from '../../_vendor/three-addons/BufferGeometryUtils.js';
import { buildLevel } from './level-data.js';

export const QUALITY = {
  low: { pr: 0.75, shadow: false, fog: 40 },
  medium: { pr: 1, shadow: false, fog: 60 },
  high: { pr: 2, shadow: true, fog: 80 },
};
const ONCE = new Set(['jump_up', 'land', 'meow', 'knock', 'sit', 'idle_look', 'startled']);

const loader = new GLTFLoader(), cache = new Map();
export function loadModel(url) { if (!cache.has(url)) cache.set(url, loader.loadAsync(url)); return cache.get(url); }

/** An animated actor: clones the skinned scene and offers play(name) with crossfades. */
export async function createActor(url, { variant = null, tint = null } = {}) {
  const gltf = await loadModel(url), root = SkeletonUtils.clone(gltf.scene), mixer = new THREE.AnimationMixer(root), actions = {};
  for (const clip of gltf.animations) {
    const a = mixer.clipAction(clip); actions[clip.name] = a;
    if (ONCE.has(clip.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
  }
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.frustumCulled = false; if (o.material && o.geometry.attributes.color) o.material.vertexColors = true;
    if (variant && o.name.startsWith('Tinker_')) {                         // one shared rig, four bodies: show ours and tint its own copy of the material
      o.visible = o.name === 'Tinker_' + variant[0].toUpperCase() + variant.slice(1);
      if (o.visible) { o.material = o.material.clone(); if (tint) o.material.color.set(tint); }
    }
    if (o.name === 'Collar') o.visible = false;
  });
  let current = null;
  function play(name, { fade = 0.18, speed = 1, restart = false } = {}) {
    const next = actions[name]; if (!next) return false;
    next.timeScale = speed;
    if (current === next && !restart) return true;
    next.reset().play(); if (current && current !== next) current.crossFadeTo(next, fade, false); else next.fadeIn(fade);
    current = next; return true;
  }
  return { root, mixer, actions, play, get name() { return current?._clip?.name || null; }, names: Object.keys(actions), update: (dt) => mixer.update(dt) };
}


/** Loads a level GLB and turns it into: a Three group (static meshes merged per material, so a level is a handful of draw
 *  calls), the gameplay data (buildLevel) and handles to the meshes the story moves or hides (knock objects, doors, `for` props). */
export async function loadLevel(url) {
  const gltf = await loadModel(url), root = gltf.scene.clone(true); root.updateMatrixWorld(true);
  const nodes = [], movable = { knock: {}, door: {}, forId: {} }, groups = new Map(), group = new THREE.Group();
  const eps = 1e-5;
  root.traverse((o) => {
    if (o === root) return;
    const x = o.userData || {}, node = { name: o.name, extras: x, pos: [o.position.x, o.position.y, o.position.z], rotated: Math.abs(o.quaternion.w) < 1 - eps, bounds: null };
    if (o.isMesh) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; node.bounds = { min: [b.min.x, b.min.y, b.min.z], max: [b.max.x, b.max.y, b.max.z] }; }
    nodes.push(node);
    if (!o.isMesh) return;
    const hasColor = !!o.geometry.attributes.color;
    if (hasColor && o.material) o.material.vertexColors = true;
    if (x.kind === 'knock' || x.door || x.for) {                      // these move or vanish: keep as their own meshes
      o.castShadow = true; group.add(o.clone()); const m = group.children[group.children.length - 1];
      if (x.kind === 'knock') movable.knock[x.id] = m; else if (x.door) movable.door[x.door] = m; else (movable.forId[x.for] ||= []).push(m);
      return;
    }
    if (x.hidden) return;                                              // collision-only solids (NPC blockers) are not drawn
    const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    if (g.index) { /* mergeGeometries needs all-or-none index */ }
    const key = o.material.uuid; if (!groups.has(key)) groups.set(key, { material: o.material, geos: [] }); groups.get(key).geos.push(g);
  });
  for (const { material, geos } of groups.values()) {
    const merged = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false); if (!merged) continue;
    const mesh = new THREE.Mesh(merged, material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; group.add(mesh);
  }
  group.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return { group, level: buildLevel(nodes), movable };
}

/** Shows Pip's collar tinted with `hex`, or hides it when hex is null. */
export function setCollar(actor, hex) {
  const c = actor.root.getObjectByName('Collar'); if (!c) return;
  c.visible = !!hex; if (!hex) return;
  if (!c.userData.own) { c.material = c.material.clone(); c.userData.own = true; }
  c.material.color.set(hex);
}

export function createWorld(canvas, quality = 'medium') {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120);
  scene.background = new THREE.Color(0x120a2a); scene.fog = new THREE.Fog(0x120a2a, 10, 40);
  scene.add(new THREE.HemisphereLight(0xb9a8ff, 0x2a1b4a, 1.15));
  const sun = new THREE.DirectionalLight(0xffd9b0, 1.6); sun.position.set(6, 12, 4); scene.add(sun);
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
  const hemi = scene.children.find((c) => c.isHemisphereLight);
  const torch = new THREE.PointLight(0xfff0d0, 0, 9, 2); scene.add(torch);
  const uvLight = new THREE.PointLight(0xa05cff, 0, 10, 2); scene.add(uvLight);
  const setUv = (k, x, y, z) => { uvLight.intensity = 60 * k; uvLight.position.set(x, y + 0.8, z); };
  const MAX_LIGHTS = 3; let levelLights = [], current = null;

  let q = quality, size = { w: 1, h: 1 };
  function setQuality(name) {
    q = QUALITY[name] ? name : 'medium'; const Q = QUALITY[q];
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.pr)); renderer.shadowMap.enabled = Q.shadow; sun.castShadow = Q.shadow;
    scene.fog.far = Q.fog; resize(size.w, size.h);
  }
  function resize(w = innerWidth, h = innerHeight) { size = { w, h }; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 68 : 55; camera.updateProjectionMatrix(); }
  setQuality(q);

  const levelGroup = new THREE.Group(); scene.add(levelGroup);
  /** Shows a loaded level: fog, ambient level and the neon lights from its `light` nodes (capped for speed). */
  function setLevel(res) {
    if (current) { levelGroup.remove(current.group); current.group.traverse((o) => o.geometry?.dispose?.()); }
    levelLights.forEach((l) => scene.remove(l)); levelLights = []; current = res; levelGroup.clear(); levelGroup.add(res.group);
    const f = res.level.fog || { color: '#120a2a', near: 10, far: 40 }, dark = f.far < 30;
    scene.background = new THREE.Color(f.color); scene.fog.color.set(f.color); scene.fog.near = f.near; scene.fog.far = Math.min(f.far, QUALITY[q].fog);
    hemi.intensity = dark ? 0.7 : 1.7; sun.intensity = dark ? 0.5 : 1.6;
    res.level.lights.slice(0, MAX_LIGHTS).forEach((L) => { const l = new THREE.PointLight(new THREE.Color(L.color), L.intensity, L.dist, 2); l.position.set(L.x, L.y, L.z); scene.add(l); levelLights.push(l); });
  }
  const setTorch = (on, x, y, z) => { torch.intensity = on ? 16 : 0; torch.position.set(x, y, z); };
  /** Builds the test room from data. Real levels come from Blender GLBs (M2). */
  function buildRoom(boxes, { size: S = 14 } = {}) {
    levelGroup.clear();
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
    g.fillStyle = '#1b1238'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#4d3b9a'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(S, S); tex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(S * 2, S * 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; levelGroup.add(floor);
    const palette = [0x3b2a78, 0x5a2f7a, 0x2a4a7a, 0x4a3a5a];
    boxes.forEach((b, i) => {
      const w = b.maxx - b.minx, d = b.maxz - b.minz, h = b.top;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: palette[i % palette.length], roughness: 0.8 }));
      m.position.set((b.minx + b.maxx) / 2, h / 2, (b.minz + b.maxz) / 2); m.castShadow = m.receiveShadow = true; levelGroup.add(m);
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: i % 2 ? 0x34e1ff : 0xff3fa4 })); e.position.copy(m.position); levelGroup.add(e);
    });
  }

  const cam = { yaw: 0, pitch: 0.42, dist: 3.6, x: 0, y: 0, z: 0, ready: false };
  /** Smooth follow camera orbiting the cat. */
  function follow(cat, dt, { lookX = 0, lookY = 0, sens = 1, invert = false, snap = false, bounds = null, boxes = null } = {}) {
    cam.yaw -= lookX * 0.006 * sens; cam.pitch = Math.max(0.08, Math.min(1.2, cam.pitch + lookY * 0.005 * sens * (invert ? -1 : 1)));
    const tx = cat.x, ty = cat.y + 0.4, tz = cat.z, k = snap || !cam.ready ? 1 : 1 - Math.exp(-8 * dt);
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.z += (tz - cam.z) * k; cam.ready = true;
    const cp = Math.cos(cam.pitch);
    camera.position.set(cam.x + Math.sin(cam.yaw) * cam.dist * cp, cam.y + Math.sin(cam.pitch) * cam.dist, cam.z + Math.cos(cam.yaw) * cam.dist * cp);
    if (bounds) { camera.position.x = Math.min(bounds.maxx - 0.15, Math.max(bounds.minx + 0.15, camera.position.x)); camera.position.z = Math.min(bounds.maxz + 0.2, Math.max(bounds.minz + 0.15, camera.position.z)); }
    camera.position.y = Math.max(0.35, camera.position.y);
    if (boxes) pushOut(camera.position, boxes, 0.3);
    camera.lookAt(cam.x, cam.y + 0.1, cam.z);
  }
  const info = () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, quality: q });
  return { renderer, scene, camera, cam, buildRoom, setLevel, setTorch, setUv, follow, setQuality, resize, render: () => renderer.render(scene, camera), info };
}

/** The Rustmite swarm as instanced meshes (one draw call per part). update(swarm, t) places every mite; the two leg sets swing in turns. */
export async function createMites(max = 40) {
  const gltf = await loadModel('models/rustmite.glb'), parts = [], group = new THREE.Group();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return; const m = new THREE.InstancedMesh(o.geometry, o.material, max); m.frustumCulled = false; m.count = 0; m.castShadow = false;
    parts.push({ name: o.name, mesh: m, local: o.matrix.clone() }); group.add(m);
  });
  const M = new THREE.Matrix4(), P = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(1.35, 1.35, 1.35);
  function update(swarm, time) {
    const list = swarm && swarm.mode !== 'off' ? swarm.mites : [], n = Math.min(max, list.length);
    for (let i = 0; i < n; i++) {
      const m = list[i], moving = m.spd > 0.2, ph = time * (moving ? 22 : 3) + m.ph, bob = moving ? Math.abs(Math.sin(ph)) * 0.012 : 0;
      for (const p of parts) {
        const swing = p.name === 'LegsA' ? Math.sin(ph) * 0.35 : p.name === 'LegsB' ? -Math.sin(ph) * 0.35 : 0;
        E.set(0, m.h + swing * (p.name.startsWith('Legs') ? 0.2 : 0), 0); Q.setFromEuler(E); V.set(m.x, bob, m.z); M.compose(V, Q, S); P.multiplyMatrices(M, p.local);
        p.mesh.setMatrixAt(i, P);
      }
    }
    for (const p of parts) { p.mesh.count = n; p.mesh.instanceMatrix.needsUpdate = true; }
  }
  return { group, update };
}
