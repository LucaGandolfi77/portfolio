import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { InteriorRuntime } from './InteriorManager';
import type { RenderQuality } from '../rendering/RenderProfiles';
import { beginLoad, endLoad } from '../rendering/LoadMetrics';

type Detail = 'low' | 'high';
type Entry = { promise: Promise<THREE.Object3D | null>; scene?: THREE.Object3D };
const cache = new Map<Detail, Entry>();
let generation = 0;
const installed = new Map<InteriorRuntime, Detail>();
export function cathedralDetail(quality: RenderQuality, distance: number, previous?: Detail): Detail {
  if (quality === 'eco') return 'low';
  const limit = quality === 'high' ? 30 : 14;
  return distance <= limit + (previous === 'high' ? 3 : 0) ? 'high' : 'low';
}

function disposeScene(scene: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
  scene.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    geometries.add(o.geometry);
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
  });
  geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose());
}
function load(detail: Detail): Promise<THREE.Object3D | null> {
  const existing = cache.get(detail);
  if (existing) return existing.promise;
  const entry: Entry = { promise: Promise.resolve(null) };
  const file = detail === 'low' ? 'fidenza-cattedrale-low.glb' : 'fidenza-cattedrale.glb';
  const started = beginLoad();
  entry.promise = new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'models/' + file)
    .then(({ scene }) => {
      endLoad('cathedral-'+detail, started);
      if (cache.get(detail) !== entry) { disposeScene(scene); return null; }
      entry.scene = scene;
      return scene;
    }).catch(() => {
      if (cache.get(detail) === entry) cache.delete(detail);
      return null;
    });
  cache.set(detail, entry);
  return entry.promise;
}

/** Keep the previous mesh visible until the requested level has arrived. */
export async function installCathedral(room: InteriorRuntime, id: 'duomo' | 'cripta',
  detail: Detail = 'low'): Promise<void> {
  if (installed.get(room) === detail) return;
  const ticket = generation;
  const scene = await load(detail);
  if (!scene || ticket !== generation || installed.get(room) === detail) return;
  if (detail === 'low' && installed.get(room) === 'high' && room.group.userData.cathedralWanted !== 'low') return;
  if (detail === 'high' && room.group.userData.cathedralWanted === 'low') return;
  if (room.group.visible === false) return;
  const root = scene.getObjectByName(id === 'duomo' ? 'CathedralNave' : 'CathedralCrypt');
  if (!root) return;
  const old = room.group.getObjectByName('cathedral-model');
  old?.removeFromParent();
  const model = root.clone(true);
  model.name = 'cathedral-model';
  model.position.set(room.spec.room.x, 0, room.spec.room.z);
  model.traverse(o => { if (o instanceof THREE.Mesh) { o.receiveShadow = true; o.castShadow = false; } });
  room.group.add(model);
  const fallback = room.group.getObjectByName('cathedral-fallback');
  if (fallback) fallback.visible = false;
  const previous = installed.get(room);
  installed.set(room, detail);
  if (previous === 'high' && detail === 'low' && ![...installed.values()].includes('high')) {
    const high = cache.get('high');
    if (high?.scene) disposeScene(high.scene);
    cache.delete('high');
  }
}
export function updateCathedral(room: InteriorRuntime, id: 'duomo' | 'cripta',
  quality: RenderQuality, distance: number): void {
  const detail = cathedralDetail(quality, distance, installed.get(room));
  // Deduplicate requests and ignore a high-detail response after moving away.
  const key = room.group.userData;
  if (key.cathedralWanted === detail) return;
  key.cathedralWanted = detail;
  if (detail === 'high') {
    void installCathedral(room, id, 'low');
    void load('high').then(() => {
      if (key.cathedralWanted === 'high') void installCathedral(room, id, 'high');
    });
  } else void installCathedral(room, id, 'low');
}
/** Remove an inactive room's instance while retaining the shared source. */
export function detachCathedralRoom(room: InteriorRuntime) {
  room.group.getObjectByName('cathedral-model')?.removeFromParent();
  const fallback = room.group.getObjectByName('cathedral-fallback');
  if (fallback) fallback.visible = true;
  delete room.group.userData.cathedralWanted;
  installed.delete(room);
}
/** Call after hiding the rooms. Pending loads dispose themselves on arrival. */
export function releaseCathedral(rooms: InteriorRuntime[]): void {
  generation++;
  for (const room of rooms) detachCathedralRoom(room);
  for (const entry of cache.values()) if (entry.scene) disposeScene(entry.scene);
  cache.clear();
}
