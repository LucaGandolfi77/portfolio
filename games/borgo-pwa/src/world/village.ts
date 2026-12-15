import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { PersonLook, PersonRig } from './person';
import type { GeoBatch } from './batch';
import type { Collider } from '../data/colliders';
import type { CityRender } from './city';

export const VILLAGE_URL = './models/village.glb';
const parts = new Map<string, THREE.Mesh>();
const material = new THREE.MeshLambertMaterial({ vertexColors: true });
const shared = new WeakSet<THREE.BufferGeometry>();
export const sharedVillageGeometry = (g: THREE.BufferGeometry) => shared.has(g);
export const sharedVillageMaterial = (m:THREE.Material) => m===material;

export function installVillage(root: THREE.Object3D) {
  const next = new Map<string, THREE.Mesh>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    if (!node.geometry.hasAttribute('color')) throw Error('Missing vertex colours on ' + node.name);
    next.set(node.name, node);
    shared.add(node.geometry);
  });
  parts.clear();
  for (const [name, mesh] of next) parts.set(name, mesh);
}

// Settle before creating the first rig. A slow or absent pack leaves the procedural models active.
export async function prepareVillage() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const response = await fetch(VILLAGE_URL, { signal: controller.signal });
    if (!response.ok) throw Error(String(response.status));
    const data = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '');
    installVillage(data.scene);
  } catch (error) {
    console.warn('[BORGO] Using built-in village models', error);
  } finally {
    clearTimeout(timeout);
  }
}

const joints = [
  'body',
  'head',
  'leftLeg',
  'rightLeg',
  'leftShin',
  'rightShin',
  'leftArm',
  'rightArm',
  'leftForearm',
  'rightForearm'
] as const;
type Joint = (typeof joints)[number];
export function villagePerson(look: PersonLook): PersonRig | undefined {
  const name = (key: Joint) => look + '_' + key;
  if (!joints.every((key) => parts.has(name(key)))) return;
  const group = new THREE.Group();
  const pose = {} as Record<Joint, THREE.Group>;
  for (const key of joints) {
    const source = parts.get(name(key))!;
    const pivot = (pose[key] = new THREE.Group());
    pivot.name = source.name;
    pivot.position.copy(source.position);
    pivot.quaternion.copy(source.quaternion);
    pivot.scale.copy(source.scale);
    // Clothes are recoloured independently on the walking player and each bicycle.
    const geometry = look === 'player' ? source.geometry.clone() : source.geometry;
    pivot.add(new THREE.Mesh(geometry, material));
    const parent = source.parent?.name.slice(look.length + 1) as Joint;
    (pose[parent] ?? group).add(pivot);
  }
  const face: Pick<PersonRig, 'eyes' | 'mouth'> = {};
  for (const key of ['eyes', 'mouth'] as const) {
    const source = parts.get(look + '_' + key);
    if (!source) continue;
    const pivot = new THREE.Group();
    pivot.name = source.name;
    pivot.position.copy(source.position);
    pivot.quaternion.copy(source.quaternion);
    pivot.scale.copy(source.scale);
    pivot.add(new THREE.Mesh(look === 'player' ? source.geometry.clone() : source.geometry, material));
    pose.head.add(pivot);
    face[key] = pivot;
  }
  return { group, ...pose, ...face };
}

export function villageAnimal(id: 'tabby' | 'pigeon') {
  const mesh = parts.get(id);
  if (mesh) return new THREE.Mesh(mesh.geometry, material);
}

// Leave the cathedral entrance and the winter market aisle clear.
const forecourt = [
  { id: 'bench', x: -294.1, z: -1.55, hw: 0.32, hd: 0.98 },
  { id: 'pot', x: -294.1, z: -0.18, hw: 0.32, hd: 0.32 },
  { id: 'planter', x: -294.1, z: 5.7, hw: 0.32, hd: 0.73 }
];
export function villageObstacles(): Collider[] {
  return forecourt
    .filter((p) => parts.has(p.id))
    .map(({ x, z, hw, hd }) => ({ kind: 'box', x, z, hw, hd }));
}

// Keep one draw per design regardless of the number of placements.
export function streetFurniture(scene: THREE.Scene, city: CityRender, glow: GeoBatch) {
  const groups = new Map<string, { id:string; matrices:THREE.Matrix4[] }>();
  function place(id: string, x: number, z: number, scale = 1, angle = 0) {
    if (!parts.has(id)) return false;
    const key=id+':'+Math.floor(x/96)+':'+Math.floor(z/96);
    const cell=groups.get(key) ?? {id,matrices:[]};
    cell.matrices.push(
      new THREE.Matrix4()
        .makeRotationY(angle)
        .scale(new THREE.Vector3(scale, scale, scale))
        .setPosition(x, 0.025, z)
    );
    groups.set(key,cell);
    return true;
  }
  for (const p of forecourt) place(p.id, p.x, p.z, 1, -Math.PI / 2);
  const designs = new Map([
    ['bench', 'bench'],
    ['drinking_water', 'pot'],
    ['waste_basket', 'bin'],
    ['bus_stop', 'stop'],
    ['bicycle_parking', 'rack'],
    ['bollard', 'bollard']
  ]);
  const pending = city.furniture.filter(({ type, x, z }) => {
    const model = designs.get(type);
    return !model || !place(model, x, z, type === 'drinking_water' ? 0.8 : 1);
  });
  const lamps = city.lamps.filter(({ x, z }) => {
    if (!place('lantern', x, z)) return true;
    glow.cylinder(0.195, 0.151, 0.239, 8, x, 2.42, z, 0xffd294);
    return false;
  });
  function mount() {
    for (const {id,matrices} of groups.values()) {
      const mesh = new THREE.InstancedMesh(parts.get(id)!.geometry, material, matrices.length);
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.name = 'Borgo_' + id;
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }
  return { pending, lamps, place, mount };
}

// Only the vermilion paint is configurable. Keep rubber, glass and trim intact.
export function vehiclePart(id: 'cycleFrame' | 'cycleWheel' | 'berlina' | 'autoWheel', paint?: number) {
  const part = parts.get(id);
  if (!part) return;
  const geometry = paint === undefined ? part.geometry : part.geometry.clone();
  if (paint !== undefined) {
    const source = new THREE.Color(0xc24632);
    const target = new THREE.Color(paint);
    const colors = geometry.getAttribute('color');
    const sample = new THREE.Color();
    for (let i = 0; i < colors.count; i++) {
      sample.fromBufferAttribute(colors, i);
      if (
        Math.abs(sample.r - source.r) + Math.abs(sample.g - source.g) + Math.abs(sample.b - source.b) <
        0.0001
      )
        colors.setXYZ(i, target.r, target.g, target.b);
    }
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = id;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// Spatial groups allow frustum culling without one draw per opening or tree.
export class StreetDetails {
  readonly shutterColors:THREE.Color[]=[];
  // Streamed groups already have their own bounds and lifetime.
  constructor(private readonly perCell = false) {}
  private cells = new Map<string, { id: string; matrices: THREE.Matrix4[] }>();
  place(
    id: 'espresso' | 'balcone' | 'platano' | 'persiane' | 'awning_brick' | 'awning_sage'
      | 'cycleFrame' | 'cycleWheel' | 'bench'
      | 'coppi' | 'posta' | 'bucato' | 'aiuola' | 'intonaco' | 'antenna' | 'comignolo' | 'gronda' | 'pluviale' | 'rattoppo',
    x: number,
    y: number,
    z: number,
    angle: number,
    scale = 1, scaleY = scale, scaleZ = scale
  ) {
    if (!parts.has(id)) return false;
    const key = this.perCell ? id : id + ':' + Math.floor(x / 96) + ':' + Math.floor(z / 96);
    const cell = this.cells.get(key) ?? { id, matrices: [] as THREE.Matrix4[] };
    cell.matrices.push(
      new THREE.Matrix4()
        .makeRotationY(angle)
        .scale(new THREE.Vector3(scale, scaleY, scaleZ))
        .setPosition(x, y, z)
    );
    this.cells.set(key, cell);
    return true;
  }
  mount(scene: THREE.Object3D): THREE.InstancedMesh[] {
    const mounted:THREE.InstancedMesh[]=[];
    for (const { id, matrices } of this.cells.values()) {
      const mesh = new THREE.InstancedMesh(parts.get(id)!.geometry, material, matrices.length);
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.name = 'Borgo_' + id;
      mesh.castShadow = !['persiane','rattoppo','posta','intonaco','pluviale','gronda','antenna','coppi'].includes(id);
      mesh.receiveShadow = true;
      scene.add(mesh);
      mounted.push(mesh);
    }
    this.cells.clear();
    return mounted;
  }
}
