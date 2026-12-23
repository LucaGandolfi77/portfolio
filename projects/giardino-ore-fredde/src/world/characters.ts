import * as THREE from "three";
import type { CharacterId } from "../data/types";
import { kitProp, type KitRetint } from "./kit";

/** Palette personaggi: ritinta dei materiali cloth/cloth2/pants/skin/hair del kit. */
const CHARACTER_PALETTES: Record<Exclude<CharacterId, "narrator">, KitRetint> = {
  nella: { cloth: 0xc96f4a, cloth2: 0xe8c07a, pants: 0x33475a, skin: 0xe8c6a6, hair: 0x241a15 },
  sami: { cloth: 0x8a6a3c, cloth2: 0xd9c27a, pants: 0x3d3a32, skin: 0xe0b490, hair: 0x4a3626 },
  rosa: { cloth: 0x6f7f6a, cloth2: 0xd9c7a8, pants: 0x3c3a36, skin: 0xe6c2a2, hair: 0xd0d4d2 },
  mira: { cloth: 0xe3b23c, cloth2: 0x6f8fa0, pants: 0x32444f, skin: 0xebc8a8, hair: 0x2a1b14 },
  teo: { cloth: 0x4f7f8c, cloth2: 0xd9a94f, pants: 0x2c3945, skin: 0xdfb18e, hair: 0x3a2a20 }
};

const CHAR_SCALE: Record<Exclude<CharacterId, "narrator">, number> = {
  nella: 1,
  sami: 1.04,
  rosa: 0.95,
  mira: 0.72,
  teo: 1.02
};

const mat = (color: number, roughness = 0.85, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: true });

const glow = (color: number, intensity = 1.2) =>
  new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.3,
    metalness: 0.1,
    flatShading: true
  });

function addMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addFace(head: THREE.Object3D, y = 0.04, z = 0.165): void {
  const eye = mat(0x201715, 0.8);
  addMesh(head, new THREE.BoxGeometry(0.028, 0.022, 0.018), eye, -0.058, y, z);
  addMesh(head, new THREE.BoxGeometry(0.028, 0.022, 0.018), eye, 0.058, y, z);
  addMesh(head, new THREE.BoxGeometry(0.05, 0.013, 0.014), mat(0xb05c52, 0.6), 0, y - 0.055, z);
}

export class CharacterRig {
  readonly group = new THREE.Group();
  readonly head: THREE.Group;
  readonly body: THREE.Group;
  readonly leftArm: THREE.Group;
  readonly rightArm: THREE.Group;
  readonly leftLeg: THREE.Group;
  readonly rightLeg: THREE.Group;
  readonly id: CharacterId;
  private readonly phase: number;
  private readonly baseY: number;
  private glowMaterial: THREE.MeshStandardMaterial | null = null;

  constructor(id: CharacterId) {
    this.id = id;
    this.phase = Math.random() * Math.PI * 2;
    this.baseY = 0;
    this.group.name = `character-${id}`;

    const torso = new THREE.Group();
    this.group.add(torso);
    this.body = torso;

    this.head = new THREE.Group();
    this.head.position.y = 1.46;
    this.group.add(this.head);

    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.3, 1.26, 0);
    this.group.add(this.leftArm);
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.3, 1.26, 0);
    this.group.add(this.rightArm);

    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.12, 0.78, 0);
    this.group.add(this.leftLeg);
    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.12, 0.78, 0);
    this.group.add(this.rightLeg);

    if (id !== "narrator" && !this.dressWithKit(id)) {
      this.dressProcedural(id);
    }

    if (id !== "narrator") this.group.scale.setScalar(CHAR_SCALE[id]);
    this.group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }

  private dressWithKit(id: Exclude<CharacterId, "narrator">): boolean {
    const palette = CHARACTER_PALETTES[id];
    const torso = kitProp(`char-${id}-torso`, palette);
    const head = torso ? kitProp(`char-${id}-head`, palette) : null;
    const armLeft = head ? kitProp(`char-${id}-arm`, palette) : null;
    const legLeft = armLeft ? kitProp(`char-${id}-leg`, palette) : null;
    if (!torso || !head || !armLeft || !legLeft) return false;
    this.body.add(torso);
    this.head.add(head);
    this.leftArm.add(armLeft);
    this.leftLeg.add(legLeft);
    const armRight = kitProp(`char-${id}-arm`, palette);
    if (armRight) this.rightArm.add(armRight);
    const legRight = kitProp(`char-${id}-leg`, palette);
    if (legRight) this.rightLeg.add(legRight);
    if (id === "nella") {
      const satchel = kitProp("char-nella-satchel", palette);
      if (satchel) this.body.add(satchel);
    }
    if (id === "mira") {
      const notebook = kitProp("char-mira-notebook", palette);
      if (notebook) this.leftArm.add(notebook);
    }
    if (id === "teo") {
      const lantern = kitProp("char-teo-lantern", palette);
      if (lantern) {
        this.rightArm.add(lantern);
        lantern.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            const material = (Array.isArray(child.material) ? child.material[0] : child.material) as THREE.MeshStandardMaterial;
            if (material.name === "gold_glow" || (material.emissive && material.emissiveIntensity > 1)) {
              this.glowMaterial = material.clone();
              this.glowMaterial.userData.giardinoKitOwned = true;
              child.material = this.glowMaterial;
            }
          }
        });
      }
    }
    return true;
  }

  /** Fallback procedurale completo quando il kit GLB non è disponibile. */
  private dressProcedural(id: Exclude<CharacterId, "narrator">): void {
    const p = CHARACTER_PALETTES[id];
    const cloth = mat(p.cloth ?? 0xc96f4a);
    const cloth2 = mat(p.cloth2 ?? 0xe8c07a);
    const pants = mat(p.pants ?? 0x33475a);
    const skin = mat(p.skin ?? 0xe8c6a6);
    const hair = mat(p.hair ?? 0x241a15);
    addMesh(this.body, new THREE.CylinderGeometry(0.24, 0.31, 0.62, 8), cloth, 0, 1.05, 0);
    addMesh(this.body, new THREE.BoxGeometry(0.48, 0.52, 0.29), cloth2, 0, 1.09, 0);
    addMesh(this.body, new THREE.SphereGeometry(0.27, 10, 7), cloth2, 0, 1.27, 0).scale.set(1.15, 0.55, 0.85);
    addMesh(this.head, new THREE.SphereGeometry(0.185, 10, 8), skin, 0, 0.05, 0);
    addMesh(this.head, new THREE.SphereGeometry(0.195, 10, 8), hair, 0, 0.16, -0.05);
    addFace(this.head);
    if (id === "sami") {
      addMesh(this.head, new THREE.SphereGeometry(0.12, 8, 6), hair, 0, -0.12, 0.09).scale.set(0.95, 1.2, 0.6);
      addMesh(this.head, new THREE.CylinderGeometry(0.21, 0.24, 0.16, 10), mat(0xd9c27a), 0, 0.3, -0.02);
      addMesh(this.head, new THREE.CylinderGeometry(0.24, 0.24, 0.025, 12), mat(0xd9c27a), 0, 0.23, 0.0);
    }
    if (id === "rosa") {
      addMesh(this.head, new THREE.SphereGeometry(0.1, 8, 6), hair, 0, 0.3, -0.1);
      addMesh(this.body, new THREE.BoxGeometry(0.5, 0.36, 0.06), cloth2, 0, 1.12, 0.18);
    }
    if (id === "mira") {
      addMesh(this.head, new THREE.CylinderGeometry(0.2, 0.18, 0.12, 10), cloth, 0, 0.26, -0.02);
      addMesh(this.leftArm, new THREE.BoxGeometry(0.16, 0.2, 0.04), mat(0xf0e6cf), 0.02, -0.56, 0.09);
    }
    if (id === "nella") {
      addMesh(this.body, new THREE.BoxGeometry(0.26, 0.22, 0.12), mat(0x8b5b3d), 0.29, 1.0, 0.04);
      addMesh(this.body, new THREE.BoxGeometry(0.2, 0.28, 0.04), cloth2, 0, 1.08, 0.18);
    }
    if (id === "teo") {
      addMesh(this.head, new THREE.CylinderGeometry(0.2, 0.21, 0.14, 10), cloth, 0, 0.28, -0.02);
      addMesh(this.head, new THREE.BoxGeometry(0.24, 0.03, 0.16), cloth, 0, 0.25, 0.16);
      this.glowMaterial = glow(0xffd27a, 2);
      addMesh(this.rightArm, new THREE.CylinderGeometry(0.008, 0.01, 0.16, 4), mat(0x252b30), 0, -0.62, 0.06);
      addMesh(this.rightArm, new THREE.BoxGeometry(0.12, 0.16, 0.12), this.glowMaterial, 0, -0.76, 0.06);
    }
    for (const arm of [this.leftArm, this.rightArm]) {
      addMesh(arm, new THREE.CylinderGeometry(0.09, 0.07, 0.56, 8), cloth, 0, -0.28, 0);
      addMesh(arm, new THREE.SphereGeometry(0.055, 8, 6), skin, 0, -0.6, 0);
    }
    for (const leg of [this.leftLeg, this.rightLeg]) {
      addMesh(leg, new THREE.CylinderGeometry(0.1, 0.08, 0.66, 8), pants, 0, -0.33, 0);
      addMesh(leg, new THREE.BoxGeometry(0.13, 0.09, 0.27), mat(0x241c16), 0, -0.735, 0.045);
    }
  }

  setPosition(x: number, z: number): void {
    this.group.position.set(x, this.baseY, z);
  }

  setRotation(y: number): void {
    this.group.rotation.y = y;
  }

  update(dt: number, moving: boolean, time: number): void {
    const swing = moving ? Math.sin(time * 9 + this.phase) * 0.55 : Math.sin(time * 1.6 + this.phase) * 0.04;
    const counter = moving ? -swing : -swing * 0.5;
    this.leftLeg.rotation.x = swing;
    this.rightLeg.rotation.x = counter;
    this.leftArm.rotation.x = counter * 0.7;
    this.rightArm.rotation.x = swing * 0.7;
    this.body.position.y = Math.sin(time * 1.8 + this.phase) * (moving ? 0.015 : 0.008);
    this.head.rotation.y = Math.sin(time * 0.55 + this.phase) * 0.08;
    this.group.position.y = this.baseY + (moving ? Math.abs(Math.sin(time * 9 + this.phase)) * 0.025 : 0);
    // Gesti: Teo dondola la lanterna; Rosa tiene le mani in grembo; Mira studia il quaderno.
    if (this.glowMaterial) {
      this.glowMaterial.emissiveIntensity = 1.6 + Math.sin(time * 2.4 + this.phase) * 0.6;
      if (this.id === "teo" && !moving) {
        this.rightArm.rotation.x = -0.35 + Math.sin(time * 1.1 + this.phase) * 0.1;
        this.rightArm.rotation.z = -0.12;
      }
    }
    if (this.id === "rosa" && !moving) {
      this.leftArm.rotation.x = -0.42 + Math.sin(time * 0.9) * 0.06;
      this.rightArm.rotation.x = -0.42 + Math.sin(time * 0.9 + 0.5) * 0.06;
      this.head.rotation.x = Math.sin(time * 0.7 + this.phase) * 0.04;
    }
    if (this.id === "mira" && !moving) {
      this.leftArm.rotation.x = -0.75 + Math.sin(time * 0.8 + this.phase) * 0.06;
      this.head.rotation.x = 0.12;
    }
    if (this.id === "sami" && !moving) {
      this.head.rotation.z = Math.sin(time * 0.6 + this.phase) * 0.05;
    }
    if (dt < 0) return;
  }

  lookAt(targetX: number, targetZ: number): void {
    const dx = targetX - this.group.position.x;
    const dz = targetZ - this.group.position.z;
    if (Math.abs(dx) + Math.abs(dz) > 0.001) {
      this.group.rotation.y = Math.atan2(dx, dz);
    }
  }

  dispose(): void {
    this.group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        if (child.userData.giardinoKitShared) {
          const shared = child.material;
          (Array.isArray(shared) ? shared : [shared]).forEach((entry) => {
            if (entry.userData.giardinoKitOwned) entry.dispose();
          });
          return;
        }
        child.geometry.dispose();
        const material = child.material;
        if (Array.isArray(material)) material.forEach((entry) => entry.dispose());
        else material.dispose();
      }
    });
  }
}

export function createCharacter(id: CharacterId): CharacterRig {
  return new CharacterRig(id);
}
