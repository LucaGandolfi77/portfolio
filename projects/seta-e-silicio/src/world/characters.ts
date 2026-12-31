import * as THREE from "three";
import type { BodyId } from "./layout";
import { person } from "./people";
import { BONES, createPose, pose, strideRate, type PoseState, type Stance } from "./poses";

/** Colori del ripiego procedurale, gli stessi dei modelli Blender. */
interface Look {
  scale: number;
  skin: number;
  hair: number;
  top: number;
  trim: number;
  legs: number;
  shoes: number;
  /** Lunghezza della veste sotto la vita. */
  skirt: number;
  stance: Stance;
  bun?: boolean;
  tail?: boolean;
  bob?: boolean;
}

const LOOKS: Record<BodyId, Look> = {
  mei: { scale: 1, skin: 0xf7d8be, hair: 0x26201f, top: 0x69ada3, trim: 0xf1e6cf, legs: 0x4a5c78, shoes: 0xe8e1d4, skirt: 0.2, stance: "stand", tail: true },
  nainai: { scale: 0.925, skin: 0xefcbae, hair: 0xdddad4, top: 0x46689c, trim: 0x2f4a73, legs: 0x555b69, shoes: 0x3a3940, skirt: 0.32, stance: "elder", bun: true },
  hao7: { scale: 1.02, skin: 0xf2f1ec, hair: 0xe6e9e8, top: 0xf2f1ec, trim: 0x4e8f9c, legs: 0xdfe4e4, shoes: 0xc4ced0, skirt: 0.06, stance: "robot" },
  chen: { scale: 1.03, skin: 0xeac6a6, hair: 0xe9e6df, top: 0xb7a888, trim: 0x7a6a50, legs: 0x6b6458, shoes: 0x3b3632, skirt: 0.4, stance: "elder" },
  feng: { scale: 1.04, skin: 0xf0cba8, hair: 0x231e1c, top: 0xf0c24a, trim: 0x46525e, legs: 0x46525e, shoes: 0xe8e4da, skirt: 0.1, stance: "stand" },
  shen: { scale: 1, skin: 0xf5d6bc, hair: 0x2b2422, top: 0xf4f1ea, trim: 0x7dbcae, legs: 0x5c7078, shoes: 0xe6ddd0, skirt: 0.4, stance: "stand", bob: true },
  zhou: { scale: 1.06, skin: 0xefcaa9, hair: 0x5a5a5e, top: 0x5a6c88, trim: 0xb8c4d8, legs: 0x48536a, shoes: 0x35302e, skirt: 0.16, stance: "stand" },
  lin: { scale: 0.98, skin: 0xf4d2b4, hair: 0x33251f, top: 0xd98d73, trim: 0xf3e4cc, legs: 0x7a6a64, shoes: 0xb8775a, skirt: 0.45, stance: "stand", bob: true },
  bo: { scale: 1.0, skin: 0xe4bd98, hair: 0xbdbab4, top: 0x7d8f7a, trim: 0xe4dcc6, legs: 0x5b5a58, shoes: 0x3b3632, skirt: 0.12, stance: "elder" },
  jia: { scale: 1.05, skin: 0xefcaa8, hair: 0x2a2322, top: 0x8f7fb0, trim: 0xe8e0ee, legs: 0x4c566b, shoes: 0xe9e4da, skirt: 0.1, stance: "phone" },
  rui: { scale: 0.96, skin: 0xf6d6bb, hair: 0x241d1c, top: 0xe5b95c, trim: 0xfaf0dc, legs: 0x5f7f86, shoes: 0xd9d2c6, skirt: 0.12, stance: "stand", tail: true }
};

/** Posizioni di riposo delle ossa (metri, statura 1), come in blender/people.py. */
const REST: Array<[name: string, parent: string | null, x: number, y: number, z: number]> = [
  ["hips", null, 0, 0.88, 0], ["spine", "hips", 0, 1.0, 0], ["chest", "spine", 0, 1.13, 0],
  ["neck", "chest", 0, 1.305, -0.01], ["head", "neck", 0, 1.385, 0],
  ["armL", "chest", 0.15, 1.255, -0.01], ["foreL", "armL", 0.278, 1.05, 0], ["handL", "foreL", 0.388, 0.872, 0.008],
  ["armR", "chest", -0.15, 1.255, -0.01], ["foreR", "armR", -0.278, 1.05, 0], ["handR", "foreR", -0.388, 0.872, 0.008],
  ["legL", "hips", 0.078, 0.86, 0], ["shinL", "legL", 0.082, 0.475, 0.008], ["footL", "shinL", 0.084, 0.085, 0],
  ["legR", "hips", -0.078, 0.86, 0], ["shinR", "legR", -0.082, 0.475, 0.008], ["footR", "shinR", -0.084, 0.085, 0],
  ["lids", "head", 0, 1.476, 0.09], ["mouth", "head", 0, 1.41, 0.09], ["tail1", "head", 0, 1.455, -0.115], ["tail2", "tail1", 0, 1.335, -0.15]
];

/** Persona procedurale morbida: capsule e sfere lisce appese alle stesse ossa. */
function fallback(id: BodyId): THREE.Object3D {
  const look = LOOKS[id];
  const root = new THREE.Group();
  const bones = new Map<string, THREE.Group>();
  const rest = new Map<string, THREE.Vector3>();
  for (const [name, parent, x, y, z] of REST) {
    const bone = new THREE.Group();
    bone.name = name;
    const at = new THREE.Vector3(x, y, z);
    rest.set(name, at);
    bone.position.copy(at);
    const up = parent ? bones.get(parent) : null;
    if (parent && up) {
      bone.position.sub(rest.get(parent) as THREE.Vector3);
      up.add(bone);
    } else root.add(bone);
    bones.set(name, bone);
  }
  const mats = new Map<number, THREE.MeshStandardMaterial>();
  const mat = (color: number): THREE.MeshStandardMaterial => {
    let m = mats.get(color);
    if (!m) mats.set(color, (m = new THREE.MeshStandardMaterial({ color, roughness: 0.85 })));
    return m;
  };
  const put = (bone: string, geometry: THREE.BufferGeometry, color: number, at: [number, number, number], size?: [number, number, number]): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, mat(color));
    mesh.position.set(...at).sub(rest.get(bone) as THREE.Vector3);
    if (size) mesh.scale.set(...size);
    bones.get(bone)?.add(mesh);
    return mesh;
  };
  const ball = (): THREE.SphereGeometry => new THREE.SphereGeometry(1, 28, 20);
  /** Capsula fra due punti, appesa a un osso. */
  const limb = (bone: string, a: [number, number, number], b: [number, number, number], r: number, color: number): void => {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const mid = from.clone().add(to).multiplyScalar(0.5);
    const mesh = put(bone, new THREE.CapsuleGeometry(r, from.distanceTo(to), 8, 20), color, [mid.x, mid.y, mid.z]);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  };
  // dal basso in alto: solo così le facce guardano in fuori
  const profile = (rows: Array<[number, number]>): THREE.LatheGeometry =>
    new THREE.LatheGeometry(new THREE.SplineCurve([...rows].reverse().map(([r, y]) => new THREE.Vector2(r, y))).getPoints(28), 32);
  // busto e veste
  put("chest", profile([[0.001, 1.33], [0.055, 1.32], [0.11, 1.275], [0.15, 1.2], [0.142, 1.1], [0.13, 0.98]]), look.top, [0, 0, 0], [1, 1, 0.76]);
  put("hips", profile([[0.13, 1.0], [0.142, 0.93], [0.156, 0.88 - look.skirt * 0.5], [0.17, 0.86 - look.skirt], [0.001, 0.86 - look.skirt]]), look.top, [0, 0, 0], [1, 1, 0.8]);
  put("neck", new THREE.CylinderGeometry(0.06, 0.066, 0.05, 28), look.trim, [0, 1.325, -0.01]);
  put("neck", new THREE.CylinderGeometry(0.044, 0.05, 0.14, 24), look.skin, [0, 1.36, -0.01]);
  // testa, capelli, viso
  put("head", ball(), look.skin, [0, 1.475, 0.006], [0.103, 0.13, 0.108]);
  put("head", ball(), look.skin, [0, 1.462, 0.116], [0.012, 0.016, 0.014]);
  if (id !== "hao7") {
    put("head", ball(), look.hair, [0, 1.515, -0.022], [0.113, 0.112, 0.115]);
    if (look.bun) put("head", ball(), look.hair, [0, 1.54, -0.14], [0.05, 0.047, 0.04]);
    if (look.bob) for (const x of [-0.088, 0.088]) limb("head", [x, 1.51, -0.02], [x, 1.4, -0.02], 0.034, look.hair);
    if (look.tail) {
      limb("tail1", [0, 1.46, -0.12], [0, 1.36, -0.15], 0.032, look.hair);
      limb("tail2", [0, 1.34, -0.152], [0.01, 1.2, -0.146], 0.026, look.hair);
    }
  }
  for (const x of [-0.041, 0.041]) {
    put("lids", ball(), id === "hao7" ? 0x4fd6c4 : 0x2a1b18, [x, 1.476, 0.1], [0.0125, 0.0145, 0.008]);
    if (id !== "hao7") put("head", ball(), 0xe9a08c, [x * 1.45, 1.442, 0.083], [0.018, 0.011, 0.006]);
  }
  if (id !== "hao7") put("mouth", ball(), 0xa85550, [0, 1.41, 0.103], [0.018, 0.0045, 0.006]);
  // braccia, gambe, scarpe
  for (const [side, k] of [["L", 1], ["R", -1]] as const) {
    limb(`arm${side}`, [k * 0.142, 1.235, -0.008], [k * 0.278, 1.05, 0], 0.05, look.top);
    limb(`fore${side}`, [k * 0.278, 1.05, 0], [k * 0.372, 0.9, 0.006], 0.044, look.top);
    limb(`fore${side}`, [k * 0.374, 0.897, 0.006], [k * 0.378, 0.89, 0.006], 0.048, look.trim);
    put(`hand${side}`, ball(), look.skin, [k * 0.408, 0.838, 0.01], [0.022, 0.05, 0.034]).rotation.z = k * 0.55;
    limb(`leg${side}`, [k * 0.076, 0.82, 0], [k * 0.082, 0.475, 0.008], 0.066, look.legs);
    limb(`shin${side}`, [k * 0.082, 0.475, 0.008], [k * 0.084, 0.13, 0], 0.056, look.legs);
    put(`foot${side}`, ball(), look.shoes, [k * 0.088, 0.036, 0.034], [0.044, 0.036, 0.098]);
  }
  root.scale.setScalar(look.scale);
  root.traverse((child) => {
    child.castShadow = true;
    child.receiveShadow = true;
  });
  return root;
}

export interface RigInput {
  /** Velocità effettiva (m/s): il passo segue la strada fatta davvero. */
  speed: number;
  talking?: boolean;
  /** Punto del mondo da guardare, all'altezza degli occhi. */
  look?: THREE.Vector3 | null;
}

export class CharacterRig {
  readonly group = new THREE.Group();
  readonly id: BodyId;
  /** Vero se il corpo viene dal modello Blender. */
  readonly modelled: boolean;
  stance: Stance;
  private readonly body: THREE.Object3D;
  private readonly bones = new Map<string, THREE.Object3D>();
  private readonly hipsY: number;
  private readonly rest = new Map<string, THREE.Vector3>();
  private readonly state: PoseState;
  private readonly out = createPose();
  private readonly scale: number;
  private carried: THREE.Object3D | null = null;
  private carriedFrom = "handR";
  private nextBlink = 1 + Math.random() * 3;
  private greetLeft = 0;
  private heading = 0;
  private readonly glow: THREE.MeshStandardMaterial[] = [];

  constructor(id: BodyId, calm = false) {
    this.id = id;
    this.group.name = `character-${id}`;
    const model = person(id);
    this.modelled = model !== null;
    this.body = model ?? fallback(id);
    this.scale = LOOKS[id].scale;
    this.stance = LOOKS[id].stance;
    this.group.add(this.body);
    this.body.traverse((child) => {
      if ((BONES as readonly string[]).includes(child.name) || ["lids", "gaze", "brow", "jaw", "mouth"].includes(child.name)) {
        this.bones.set(child.name, child);
        this.rest.set(child.name, child.position.clone());
      }
      if (child instanceof THREE.Mesh && (child.material as THREE.Material).name === "glow") {
        // la luce di Hao-7 respira per conto suo: materiale proprio
        const own = (child.material as THREE.MeshStandardMaterial).clone();
        own.userData.setaKitOwned = true;
        child.material = own;
        this.glow.push(own);
      }
    });
    this.hipsY = this.rest.get("hips")?.y ?? 0.88;
    this.state = {
      stance: this.stance, time: Math.random() * 40, stride: Math.random() * 6.28, walk: 0, run: 0, talk: 0,
      lookYaw: 0, lookPitch: 0, blink: 0, greet: 0, calm
    };
    this.update(0, { speed: 0 });
  }

  setPosition(x: number, z: number): void {
    this.group.position.set(x, 0, z);
  }

  /** Verso da tenere subito, senza girarsi piano. */
  setRotation(y: number): void {
    this.heading = y;
    this.group.rotation.y = y;
  }

  /** Verso a cui girarsi nei prossimi istanti. */
  turnTo(y: number): void {
    this.heading = y;
  }

  greet(): void {
    this.greetLeft = 2.2;
  }

  /** Oggetto tenuto in mano, sempre dritto (ombrello, pennello). */
  carry(object: THREE.Object3D, from: "handR" | "chest" = "handR"): void {
    this.carried = object;
    this.carriedFrom = from;
    this.group.add(object);
  }

  update(dt: number, input: RigInput): void {
    const s = this.state;
    s.stance = this.stance;
    s.time += dt;
    const ease = (rate: number): number => 1 - Math.exp(-dt * rate);
    const turn = Math.atan2(Math.sin(this.heading - this.group.rotation.y), Math.cos(this.heading - this.group.rotation.y));
    this.group.rotation.y += turn * ease(12);
    const speed = input.speed / this.scale;
    s.walk += (Math.min(1, speed / 0.7) - s.walk) * ease(10);
    s.run += (Math.max(0, Math.min(1, (speed - 1.7) / 1.8)) - s.run) * ease(8);
    s.stride = (s.stride + speed * dt * strideRate(this.stance, s.run, 0.86)) % (Math.PI * 2);
    s.talk += ((input.talking ? 1 : 0) - s.talk) * ease(5);
    this.greetLeft = Math.max(0, this.greetLeft - dt);
    s.greet += ((this.greetLeft > 0.3 ? 1 : 0) - s.greet) * ease(6);
    // battito di ciglia, ogni tanto doppio
    this.nextBlink -= dt;
    if (this.nextBlink < -0.17) this.nextBlink = Math.random() < 0.15 ? 0.12 : 1.8 + Math.random() * 3.6;
    s.blink = this.nextBlink < 0 ? Math.sin((Math.min(0.17, -this.nextBlink) / 0.17) * Math.PI) : 0;
    let yaw = 0;
    let pitch = 0;
    if (input.look) {
      const dx = input.look.x - this.group.position.x;
      const dz = input.look.z - this.group.position.z;
      const angle = Math.atan2(dx, dz) - this.group.rotation.y;
      yaw = Math.atan2(Math.sin(angle), Math.cos(angle));
      // alle spalle non si gira: la testa torna avanti
      if (Math.abs(yaw) > 1.9) yaw = 0;
      else pitch = -Math.atan2(input.look.y - 1.48 * this.scale, Math.hypot(dx, dz));
    }
    s.lookYaw += (yaw - s.lookYaw) * ease(4);
    s.lookPitch += (pitch - s.lookPitch) * ease(4);
    pose(s, this.out);
    this.apply();
  }

  private apply(): void {
    const { out, bones } = this;
    for (const name of BONES) {
      const bone = bones.get(name);
      const r = out.bones[name];
      if (bone) bone.rotation.set(r[0], r[1], r[2]);
    }
    const hips = bones.get("hips");
    if (hips) {
      hips.position.y = this.hipsY + out.lift;
      hips.position.x = out.sway;
    }
    const k = this.scale;
    bones.get("lids")?.scale.set(1, out.lids, 1);
    const move = (name: string, x: number, y: number): void => {
      const bone = bones.get(name);
      const rest = this.rest.get(name);
      if (bone && rest) bone.position.set(rest.x + x * k, rest.y + y * k, rest.z);
    };
    move("gaze", out.gazeX * 0.0032, out.gazeY * 0.0018);
    move("brow", 0, out.brow * 0.003);
    move("jaw", 0, -out.mouth * 0.0062);
    const mouth = bones.get("mouth");
    if (mouth && this.modelled) mouth.scale.set(0.55 + out.mouth * 0.45, Math.max(0.03, out.mouth), 1);
    else if (mouth) mouth.scale.y = 1 + out.mouth * 2.2;
    for (const material of this.glow) material.emissiveIntensity = 1.5 + Math.sin(this.state.time * 2.2) * 0.25 + out.mouth * 1.1;
    if (this.carried) {
      const hand = bones.get(this.carriedFrom);
      if (hand) {
        hand.updateWorldMatrix(true, false);
        this.group.worldToLocal(this.carried.position.setFromMatrixPosition(hand.matrixWorld));
        const offset = this.carried.userData.offset as THREE.Vector3 | undefined;
        if (offset) this.carried.position.add(offset);
      }
    }
  }

  /** Altezza degli occhi nel mondo. */
  eyes(target = new THREE.Vector3()): THREE.Vector3 {
    return target.set(this.group.position.x, 1.48 * this.scale, this.group.position.z);
  }

  dispose(): void {
    this.group.traverse((child) => {
      if (child instanceof THREE.SkinnedMesh) child.skeleton.dispose();
      if (!(child instanceof THREE.Mesh)) return;
      const materials = (Array.isArray(child.material) ? child.material : [child.material]) as THREE.Material[];
      if (child.userData.setaKitShared) {
        // geometria e materiali del modello restano per il prossimo capitolo
        for (const material of materials) if (material.userData.setaKitOwned) material.dispose();
        return;
      }
      child.geometry.dispose();
      for (const material of materials) material.dispose();
    });
    this.group.removeFromParent();
  }
}

export function createCharacter(id: BodyId, calm = false): CharacterRig {
  return new CharacterRig(id, calm);
}
