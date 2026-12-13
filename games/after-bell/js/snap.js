/* Turntable snapshots for the Yearbook: a tiny private WebGL renderer draws one Echo from several angles and returns the frames as
   images. Frames are cached per species, so a page only costs a moment the first time it is opened. */
import * as THREE from '../../_vendor/three.module.js';
import { makeActor } from './view3d.js';

let R = null, scene = null, cam = null, ok = true;
const cache = new Map();
function init(size) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setPixelRatio(1); R.setSize(size, size, false); R.setClearColor(0x000000, 0);
  scene = new THREE.Scene(); const hemi = new THREE.HemisphereLight(0xffffff, 0x555a70, 1.15), sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-3, 6, 5); scene.add(hemi, sun);
  cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
}
/** n frames (data URLs) of the species model turning around; [] when WebGL or the model is unavailable. */
export function turntable(model, { n = 12, size = 200, enemy = true } = {}) {
  const key = `${model}:${n}:${size}`;
  if (!cache.has(key)) cache.set(key, (async () => {
    if (!ok) return [];
    try {
      if (!R) init(size);
      const A = await makeActor(`models/e_${model}.glb`, { enemy });
      const box = new THREE.Box3().setFromObject(A.root), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
      const pivot = new THREE.Group(); A.root.position.sub(c); pivot.add(A.root); scene.add(pivot);
      const r = Math.max(sz.x, sz.y, sz.z) * 0.5, dist = r / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * 1.25;
      cam.position.set(0, r * 0.35, dist); cam.lookAt(0, 0, 0);
      const frames = [];
      for (let i = 0; i < n; i++) { pivot.rotation.y = (i / n) * Math.PI * 2; A.pose(0.016, 0, false); R.render(scene, cam); frames.push(R.domElement.toDataURL('image/png')); }
      scene.remove(pivot);
      return frames;
    } catch (e) { ok = false; return []; }
  })());
  return cache.get(key);
}
