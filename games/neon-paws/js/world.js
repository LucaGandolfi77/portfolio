/* Three.js layer: renderer, lights, scenery boxes, the animated cat, the follow camera. Kept thin on purpose:
   all gameplay maths lives in the pure modules. */
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import * as SkeletonUtils from '../../_vendor/three-addons/SkeletonUtils.js';

export const QUALITY = {
  low: { pr: 0.75, shadow: false, fog: 40 },
  medium: { pr: 1, shadow: false, fog: 60 },
  high: { pr: 2, shadow: true, fog: 80 },
};
const ONCE = new Set(['jump_up', 'land', 'meow', 'knock', 'sit', 'idle_look']);

const loader = new GLTFLoader(), cache = new Map();
export function loadModel(url) { if (!cache.has(url)) cache.set(url, loader.loadAsync(url)); return cache.get(url); }

/** An animated actor: clones the skinned scene and offers play(name) with crossfades. */
export async function createActor(url) {
  const gltf = await loadModel(url), root = SkeletonUtils.clone(gltf.scene), mixer = new THREE.AnimationMixer(root), actions = {};
  for (const clip of gltf.animations) {
    const a = mixer.clipAction(clip); actions[clip.name] = a;
    if (ONCE.has(clip.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
  }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; if (o.material) o.material.vertexColors = true; } });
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

export function createWorld(canvas, quality = 'medium') {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120);
  scene.background = new THREE.Color(0x120a2a); scene.fog = new THREE.Fog(0x120a2a, 10, 40);
  scene.add(new THREE.HemisphereLight(0xb9a8ff, 0x2a1b4a, 1.15));
  const sun = new THREE.DirectionalLight(0xffd9b0, 1.6); sun.position.set(6, 12, 4); scene.add(sun);
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
  const neon = [0xff3fa4, 0x34e1ff].map((c, i) => { const l = new THREE.PointLight(c, 18, 14, 2); l.position.set(i ? 5 : -5, 2.5, i ? -4 : 3); scene.add(l); return l; });

  let q = quality, size = { w: 1, h: 1 };
  function setQuality(name) {
    q = QUALITY[name] ? name : 'medium'; const Q = QUALITY[q];
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.pr)); renderer.shadowMap.enabled = Q.shadow; sun.castShadow = Q.shadow;
    scene.fog.far = Q.fog; resize(size.w, size.h);
  }
  function resize(w = innerWidth, h = innerHeight) { size = { w, h }; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 68 : 55; camera.updateProjectionMatrix(); }
  setQuality(q);

  const levelGroup = new THREE.Group(); scene.add(levelGroup);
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
  function follow(cat, dt, { lookX = 0, lookY = 0, sens = 1, invert = false, snap = false } = {}) {
    cam.yaw -= lookX * 0.006 * sens; cam.pitch = Math.max(0.08, Math.min(1.2, cam.pitch + lookY * 0.005 * sens * (invert ? -1 : 1)));
    const tx = cat.x, ty = cat.y + 0.4, tz = cat.z, k = snap || !cam.ready ? 1 : 1 - Math.exp(-8 * dt);
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.z += (tz - cam.z) * k; cam.ready = true;
    const cp = Math.cos(cam.pitch);
    camera.position.set(cam.x + Math.sin(cam.yaw) * cam.dist * cp, cam.y + Math.sin(cam.pitch) * cam.dist, cam.z + Math.cos(cam.yaw) * cam.dist * cp);
    camera.lookAt(cam.x, cam.y + 0.1, cam.z);
  }
  const info = () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, quality: q });
  return { renderer, scene, camera, cam, buildRoom, follow, setQuality, resize, render: () => renderer.render(scene, camera), info, neon };
}
