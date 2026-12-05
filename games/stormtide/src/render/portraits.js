/* Little pictures for the harbour (the ship and the bestiary), rendered once from the
   same Blender models the game uses, on a throwaway offscreen renderer. */
import * as T from '../../vendor/three.js';
import { vtoon } from './models.js';
import { geometries, outlineMaterial } from './assets.js';

let kit = null;
function setup() {
  if (kit) return kit;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  const scene = new T.Scene();
  const sun = new T.DirectionalLight(0xfff1d6, 2.2);
  sun.position.set(3, 6, 5);
  scene.add(sun, new T.HemisphereLight(0xcff6ff, 0xe8c78f, 1.3));
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 100);
  kit = { renderer, scene, camera, paint: vtoon(), glow: new T.MeshBasicMaterial({ vertexColors: true }) };
  return kit;
}

/* geos: BufferGeometries sharing one origin; dir: where the camera looks from */
function shoot(geos, width, height, dir, outline, fit = 0.92) {
  const { renderer, scene, camera, paint, glow } = setup();
  const group = new T.Group(), line = outlineMaterial(outline), box = new T.Box3();
  for (const g of geos) {
    group.add(new T.Mesh(g, g.groups.length > 1 ? [paint, glow] : paint), new T.Mesh(g, line));
    g.computeBoundingBox();
    box.union(g.boundingBox);
  }
  scene.add(group);
  const sphere = box.getBoundingSphere(new T.Sphere());
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  const half = (camera.fov * Math.PI) / 360;
  const dist = (sphere.radius * fit) / Math.sin(Math.min(half, Math.atan(Math.tan(half) * camera.aspect)));
  camera.position.copy(new T.Vector3(...dir).normalize().multiplyScalar(dist).add(sphere.center));
  camera.lookAt(sphere.center);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(group);
  line.dispose();
  return url;
}

export async function shipPortrait(owned) {
  const parts = await geometries('ship');
  return shoot(['base', ...owned].map(k => parts[k]).filter(Boolean), 640, 480, [1, 0.45, 0.55], 0.025, 0.76);
}

const done = new Map();
export async function creaturePortrait(type, boss) {
  if (!done.has(type)) {
    const geo = (await geometries(boss ? 'bosses' : 'enemies'))[type];
    done.set(type, geo ? shoot([geo], 160, 160, [0.45, 0.55, 1], boss ? 0.05 : 0.025) : '');
  }
  return done.get(type);
}

const icons = new Map();
export async function abilityPortrait(id) {
  if (!icons.has(id)) {
    const geo = (await geometries('abilities'))[id];
    icons.set(id, geo ? shoot([geo], 128, 128, [0.35, 1, 0.8], 0.04, 0.84) : '');
  }
  return icons.get(id);
}
