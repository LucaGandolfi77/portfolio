import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { transportIds, transportCatalog, type GarageStyle, type TransportId } from '../data/transport';

const models = new Map<TransportId, THREE.Object3D>();

export function installTransportModels(root: THREE.Object3D): void {
  models.clear();
  for (const id of transportIds) {
    const node = root.getObjectByName('Transport_' + id);
    if (node) models.set(id, node);
  }
}

export async function prepareTransportModels(): Promise<void> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch('./models/transport-collection.glb', {signal: controller.signal});
    if (!response.ok) throw Error(String(response.status));
    const data = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '');
    installTransportModels(data.scene);
  } catch (error) {
    console.warn('[BORGO] Transport collection unavailable, using built-in vehicles', error);
  } finally { clearTimeout(timeout); }
}

export class TransportRig {
  readonly group = new THREE.Group();
  private wheels: THREE.Object3D[] = [];
  private steering: THREE.Object3D[] = [];
  private suspension: {node: THREE.Object3D; y: number}[] = [];
  private doors: {node: THREE.Object3D; side: number}[] = [];
  private brake: THREE.MeshStandardMaterial[] = [];
  private indicators: {material: THREE.MeshStandardMaterial; side: number}[] = [];
  private paint: THREE.MeshStandardMaterial[] = [];
  private crank: THREE.Object3D | undefined;
  private steeringWheel: THREE.Object3D | undefined;
  private accessory = new THREE.Group();
  private steer = 0;
  private open = 0;
  private doorTarget = 0;
  private doorTimer = 0;
  private phase = 0;
  private styleKey = '';

  private constructor(readonly id: TransportId, source: THREE.Object3D) {
    const model = source.clone(true);
    model.position.set(0,0,0);
    model.rotation.set(0,0,0);
    model.scale.setScalar(1);
    this.group.add(model, this.accessory);
    model.traverse(node => {
      const n = node.name.toLowerCase();
      if (!(node instanceof THREE.Mesh)) {
        if (n.startsWith('wheel_')) this.wheels.push(node);
        if (n.startsWith('steer_')) this.steering.push(node);
        if (n.startsWith('suspension_')) this.suspension.push({node,y:node.position.y});
        if (n.startsWith('door_')) this.doors.push({node,side:n.startsWith('door_left')?-1:1});
        if (n.startsWith('crank')) this.crank = node;
        if (n.startsWith('cockpit_wheel')) this.steeringWheel = node;
        return;
      }
      node.castShadow = true;
      node.receiveShadow = true;
      if (!(node.material instanceof THREE.MeshStandardMaterial)) return;
      const name = node.material.name;
      if (name.startsWith('paint') || name === 'brake' || name === 'amber' || name === 'glass') {
        const mat = node.material.clone();
        node.material = mat;
        if (name.startsWith('paint')) this.paint.push(mat);
        if (name === 'brake') this.brake.push(mat);
        if (name === 'amber') {
          let p: THREE.Object3D | null = node;
          while (p && !p.name.startsWith('indicator_')) p = p.parent;
          this.indicators.push({material:mat,side:p?.name.startsWith('indicator_left')?-1:1});
        }
        if (name === 'glass') { mat.transparent = true; mat.opacity = .48; mat.depthWrite = false; }
      }
    });
  }

  static create(id: TransportId): TransportRig | null {
    const source = models.get(id);
    return source ? new TransportRig(id, source) : null;
  }

  style(style: GarageStyle): void {
    const key = style.color + '/' + style.accessory;
    if (key === this.styleKey) return;
    this.styleKey = key;
    for (const mat of this.paint) mat.color.setHex(style.color);
    this.accessory.traverse(o => {
      if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
    });
    this.accessory.clear();
    if (style.accessory === 'none') return;
    const road = transportCatalog[this.id].kind === 'car';
    const color = style.accessory === 'rack' ? 0x8e7657 : 0x373d40;
    const mat = new THREE.MeshStandardMaterial({color,roughness:.65});
    const add = (size: [number,number,number], pos: [number,number,number]) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size),mat.clone());
      mesh.position.set(...pos); this.accessory.add(mesh);
    };
    if (road) {
      const height: Record<string,number> = {bus:2.9,van:2.35,garbage:2.75,tractor:2.3,taxi:1.75,motocarro:1.8};
      const y = height[this.id] ?? 1.8;
      if (style.accessory === 'rack') {
        for (const x of [-.5,.5]) add([.055,.1,1.1],[x,y,0.3]);
        for (const z of [-.15,.25,.65]) add([1.1,.045,.045],[0,y+.07,z]);
      } else add([.55,.09,.25],[0,y,.4]);
    } else {
      if (style.accessory === 'rack') {
        add([.32,.045,.4],[0,.88,-.85]);
        for (const x of [-.13,.13]) add([.025,.26,.025],[x,.75,-.85]);
      } else add([.1,.24,.1],[0,.62,-.08]);
    }
    mat.dispose();
  }

  board(): void { this.doorTarget = 1; this.doorTimer = .85; }

  update(dt: number, speed: number, steering: number, braking: boolean, occupied: boolean): void {
    this.steer = THREE.MathUtils.damp(this.steer, steering, 7, dt);
    for (const n of this.steering) n.rotation.y = -this.steer * .48;
    const wheel = transportCatalog[this.id].wheel;
    const spin = speed * dt / wheel;
    for (const n of this.wheels) n.rotation.x += spin;
    this.phase += Math.abs(speed) * dt;
    for (const {node,y} of this.suspension)
      node.position.y = y + (occupied ? Math.sin(this.phase * 4 + node.position.x * 2) * Math.min(.022,Math.abs(speed)*.002) : 0);
    if (this.crank) this.crank.rotation.x += speed * dt * 3.2;
    if (this.steeringWheel) this.steeringWheel.rotation.z = this.steer * 1.7;
    if (this.doorTimer > 0) {
      this.doorTimer -= dt;
      if (this.doorTimer <= 0) this.doorTarget = 0;
    }
    this.open = THREE.MathUtils.damp(this.open,this.doorTarget,10,dt);
    for (const {node,side} of this.doors) node.rotation.y = -side * this.open * .95;
    for (const mat of this.brake) mat.emissiveIntensity = braking ? 2 : .12;
    const blink = Math.floor(this.phase * 1.3 + performance.now() / 500) % 2 === 0;
    for (const {material,side} of this.indicators)
      material.emissiveIntensity = occupied && blink && Math.sign(-this.steer) === side && Math.abs(this.steer) > .3 ? 2 : .05;
  }
}
