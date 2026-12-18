/**
 * The trains of the main line: a four-car white-and-green regional, a six-car red
 * high-speed set, a two-car cream-and-blue railcar for the Salsomaggiore branch (generic designs, no real operator livery or logo). One model per timetable
 * service is built once and moved every frame from the pure timetable in game/mainline.
 */
import * as THREE from 'three';
import { carPose, CONSISTS, mainlineStates, onLine, SERVICES, type Service, type ServiceState, type TrainKind } from '../game/mainline';
import { GeoBatch, glowMaterial } from './batch';

interface CarModel { group: THREE.Group; head: THREE.Object3D | null; tail: THREE.Object3D | null }
interface TrainModel { service: Service; cars: CarModel[]; group: THREE.Group }

const bodyMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.25, flatShading: true });

function lampMesh(color: number, xs: number[], y: number, z: number): THREE.Mesh {
  const batch = new GeoBatch();
  for (const x of xs) batch.box(0.32, 0.16, 0.08, x, y, z, color);
  const material = glowMaterial();
  material.color.set(color);
  return batch.build(material)!;
}

/** Car centred at the origin, facing +z. `end` > 0: this end is a cab facing +z. */
function regionalCar(end: number, windowMaterial: THREE.Material): CarModel {
  const c = CONSISTS.regional, L = c.carLength, half = L / 2;
  const group = new THREE.Group();
  const body = new GeoBatch(), glass = new GeoBatch();
  const white = 0xf1f1ec, green = 0x2f8a5a, dark = 0x2b2d2f, grey = 0x8c9196;
  const bodyLen = end ? L - 2.2 : L, bodyZ = end ? -end * 1.1 : 0;
  body.box(2.9, 2.55, bodyLen, 0, 2.05, bodyZ, white);
  body.box(2.92, 0.42, bodyLen + 0.02, 0, 0.98, bodyZ, green);
  body.box(2.93, 0.12, bodyLen + 0.03, 0, 1.28, bodyZ, 0xe3c234);
  body.box(2.6, 0.3, L - 0.6, 0, 3.42, 0, grey);
  body.box(2.4, 0.55, L - 1.2, 0, 0.55, 0, dark);
  // Doors: two per side, darker panels with a yellow edge.
  for (const z of [-L * 0.27, L * 0.27]) for (const x of [-1.46, 1.46]) {
    body.box(0.04, 2.1, 1.3, x, 1.95, z + bodyZ * 0, 0x9ea5a8);
    body.box(0.05, 2.1, 0.08, x, 1.95, z - 0.68, 0xe3c234);
  }
  // Long window band.
  for (const x of [-1.46, 1.46]) glass.box(0.05, 0.95, bodyLen - 2.2, x, 2.4, bodyZ, 0x22303a);
  if (end) {
    // Sloping cab: a stepped nose, darker windscreen.
    const zc = end * (half - 1.1);
    body.box(2.86, 1.6, 2.2, 0, 1.6, zc, white, 0, 0, 0);
    body.box(2.86, 0.42, 2.2, 0, 0.98, zc, green);
    body.box(2.7, 1.05, 1.5, 0, 2.6, zc - end * 0.35, white, -end * 0.5, 0, 0);
    glass.box(2.5, 0.95, 1.3, 0, 2.62, zc - end * 0.28, 0x1b2228, -end * 0.5, 0, 0);
    // Pantograph on the roof.
    body.box(0.08, 0.08, 1.6, 0, 3.75, -end * 3, dark, 0.5, 0, 0);
    body.box(1.6, 0.05, 0.12, 0, 4.15, -end * 3.3, dark);
  }
  for (const z of [-half + 2.3, half - 2.3]) body.box(2.2, 0.5, 2.6, 0, 0.42, z, 0x1f1f1f);
  // No cast shadows: the shadow map is only refreshed on demand, a moving train would leave a ghost.
  const mesh = body.build(bodyMaterial())!;
  group.add(mesh);
  group.add(glass.build(windowMaterial)!);
  let head: THREE.Object3D | null = null, tail: THREE.Object3D | null = null;
  if (end) {
    head = lampMesh(0xfff3c8, [-0.95, 0.95], 1.05, end * (half + 0.01));
    tail = lampMesh(0xd23a2a, [-0.95, 0.95], 1.05, end * (half + 0.01));
    group.add(head, tail);
  }
  return { group, head, tail };
}

function highspeedCar(end: number, windowMaterial: THREE.Material): CarModel {
  const c = CONSISTS.highspeed, L = c.carLength, half = L / 2;
  const group = new THREE.Group();
  const body = new GeoBatch(), glass = new GeoBatch();
  const red = 0xc4161c, silver = 0xb9bcc0, dark = 0x26282b, white = 0xe9e9e6;
  const nose = end ? 9 : 0;
  const bodyLen = L - nose, bodyZ = -end * nose / 2;
  body.box(2.95, 2.7, bodyLen, 0, 2.2, bodyZ, red);
  body.box(2.96, 0.5, bodyLen + 0.02, 0, 1.05, bodyZ, silver);
  body.box(2.5, 0.6, L - 1.2, 0, 0.55, 0, dark);
  body.box(2.6, 0.25, bodyLen - 0.4, 0, 3.62, bodyZ, 0xa31217);
  for (const x of [-1.48, 1.48]) {
    glass.box(0.05, 0.78, bodyLen - 1.6, x, 2.55, bodyZ, 0x1a1f24);
    body.box(0.04, 0.08, bodyLen - 0.4, x * 1.003, 2.06, bodyZ, white);
  }
  for (const z of [-half + 0.9, half - 0.9]) for (const x of [-1.47, 1.47]) {
    if (end && Math.sign(z) === end) continue;
    body.box(0.04, 2.0, 1.0, x, 2.0, z, 0x8e1015);
  }
  if (end) {
    // Long tapered nose: stacked scaled ellipsoids, a dark wrap-round windscreen.
    const zs = end * (half - nose);
    const ellipsoid = (sx: number, sy: number, sz: number, y: number, color: number, target: GeoBatch) => {
      const g = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI);
      target.add(g, color, target.matrix(0, y, zs, 0, 0, 0, sx, sy, sz));
    };
    ellipsoid(1.47, 1.36, nose, 2.2, red, body);
    ellipsoid(1.48, 0.5, nose * 0.98, 1.05, silver, body);
    ellipsoid(1.05, 0.55, nose * 0.6, 3.0, 0x14181c, glass);
    body.box(2.4, 0.6, nose * 0.8, 0, 0.55, zs + end * nose * 0.4, dark);
    // Pantograph.
    body.box(0.08, 0.08, 1.8, 0, 3.9, -end * 4, dark, 0.45, 0, 0);
    body.box(1.6, 0.05, 0.12, 0, 4.3, -end * 4.3, dark);
  }
  for (const z of [-half + 2.6, half - 2.6]) body.box(2.2, 0.5, 2.8, 0, 0.42, z, 0x1f1f1f);
  const mesh = body.build(bodyMaterial())!;
  group.add(mesh);
  group.add(glass.build(windowMaterial)!);
  let head: THREE.Object3D | null = null, tail: THREE.Object3D | null = null;
  if (end) {
    const tip = end * (half - 1.2);
    head = lampMesh(0xffffff, [-0.75, 0.75], 1.25, tip);
    tail = lampMesh(0xd23a2a, [-0.75, 0.75], 1.25, tip);
    group.add(head, tail);
  }
  return { group, head, tail };
}

/** Branch-line railcar: cream with a blue band, a cab at the outer end of each car (generic design). */
function railcarCar(end: number, windowMaterial: THREE.Material): CarModel {
  const c = CONSISTS.railcar, L = c.carLength, half = L / 2;
  const group = new THREE.Group();
  const body = new GeoBatch(), glass = new GeoBatch();
  const cream = 0xeee6d2, blue = 0x2d5f9a, dark = 0x2a2c2e, grey = 0x868b90;
  body.box(2.85, 2.45, L - 0.3, 0, 2.0, 0, cream);
  body.box(2.87, 0.5, L - 0.28, 0, 1.05, 0, blue);
  body.box(2.88, 0.1, L - 0.26, 0, 3.0, 0, blue);
  body.box(2.5, 0.3, L - 1, 0, 3.32, 0, grey);
  body.box(2.3, 0.55, L - 1.4, 0, 0.55, 0, dark);
  // Diesel exhaust box on the roof, one door per side in the middle.
  body.box(0.8, 0.35, 1.6, 0, 3.6, -end * 2, dark);
  for (const x of [-1.43, 1.43]) {
    body.box(0.04, 2.05, 1.25, x, 1.95, 0, 0x93999c);
    glass.box(0.05, 0.85, L - 4.2, x, 2.38, 0, 0x22303a);
  }
  if (end) {
    glass.box(2.4, 0.9, 0.06, 0, 2.45, end * (half - 0.14), 0x1b2228);
    body.box(2.86, 0.5, 0.1, 0, 1.05, end * (half - 0.12), 0xe3c234);
  }
  for (const z of [-half + 2.2, half - 2.2]) body.box(2.1, 0.5, 2.4, 0, 0.42, z, 0x1f1f1f);
  group.add(body.build(bodyMaterial())!);
  group.add(glass.build(windowMaterial)!);
  let head: THREE.Object3D | null = null, tail: THREE.Object3D | null = null;
  if (end) {
    head = lampMesh(0xfff3c8, [-0.9, 0.9], 1.1, end * (half - 0.05));
    tail = lampMesh(0xd23a2a, [-0.9, 0.9], 1.1, end * (half - 0.05));
    group.add(head, tail);
  }
  return { group, head, tail };
}

function buildTrain(service: Service, windows: THREE.MeshStandardMaterial): TrainModel {
  const c = CONSISTS[service.kind], group = new THREE.Group();
  const cars: CarModel[] = [];
  for (let i = 0; i < c.cars; i++) {
    // Car 0 leads: its cab faces forward (+z); the last car's cab faces backward.
    const end = i === 0 ? 1 : i === c.cars - 1 ? -1 : 0;
    const car = service.kind === 'regional' ? regionalCar(end, windows)
      : service.kind === 'railcar' ? railcarCar(end, windows) : highspeedCar(end, windows);
    car.group.visible = false;
    group.add(car.group);
    cars.push(car);
  }
  return { service, cars, group };
}

export class MainlineTrains {
  readonly group = new THREE.Group();
  private trains: TrainModel[];
  private windows = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.4, emissive: 0xffe2a8, emissiveIntensity: 0 });
  states: ServiceState[] = [];

  constructor() {
    this.group.name = 'mainline-trains';
    this.trains = SERVICES.map(svc => buildTrain(svc, this.windows));
    for (const t of this.trains) this.group.add(t.group);
  }

  /** Move every train to its place at play time `t`. `night` 0..1 lights the windows. */
  update(t: number, camera: THREE.Vector3, night: number, visible: boolean, eco = false): ServiceState[] {
    this.group.visible = visible;
    this.states = mainlineStates(t);
    // Eco quality: no lit windows, and only the cars close by are drawn.
    this.windows.emissiveIntensity = eco ? 0 : 0.85 * night;
    const reach = eco ? 420 : 900;
    if (!visible) return this.states;
    for (const train of this.trains) {
      const state = this.states.find(s => s.service === train.service)!;
      const on = onLine(state);
      train.cars.forEach((car, i) => {
        if (!on) { car.group.visible = false; return; }
        const pose = carPose(state, i);
        // Far cars are left out: the fog hides them anyway.
        car.group.visible = Math.hypot(pose.x - camera.x, pose.z - camera.z) < reach;
        car.group.position.set(pose.x, 0.17, pose.z);
        car.group.rotation.y = pose.heading;
        // The cab at the front shows white lights, the one at the back red.
        if (car.head) car.head.visible = i === 0;
        if (car.tail) car.tail.visible = i !== 0;
      });
    }
    return this.states;
  }

  /** Nearest point of any moving train to `p`, for noise and safety. */
  nearest(p: { x: number; z: number }): { distance: number; state: ServiceState | null } {
    let best = { distance: Infinity, state: null as ServiceState | null };
    for (const train of this.trains) {
      const state = this.states.find(s => s.service === train.service);
      if (!state || !onLine(state)) continue;
      train.cars.forEach((_, i) => {
        const pose = carPose(state, i);
        const d = Math.hypot(pose.x - p.x, pose.z - p.z);
        if (d < best.distance) best = { distance: d, state };
      });
    }
    return best;
  }

  kindOf(id: string): TrainKind | undefined {
    return this.trains.find(t => t.service.id === id)?.service.kind;
  }
}
