import * as THREE from "three";
import type { CharacterId } from "../data/types";
import { kitProp, type KitRetint } from "./kit";

/**
 * Palette per personaggio: gli stessi colori dei primitivi procedurali
 * qui sotto, applicati come ritinta ai materiali cloth/cloth2/skin/hair/
 * pants delle parti Blender (char-<id>-*) quando il kit è presente.
 */
const CHARACTER_PALETTES: Record<Exclude<CharacterId, "narrator">, KitRetint> = {
  ada: { cloth: 0xd8c7a3, cloth2: 0x9a4a3c, pants: 0x2e3a4a, skin: 0xf0cfae, hair: 0x3a2a20 },
  ettore: { cloth: 0x6a6558, cloth2: 0x8a7f68, pants: 0x2c2f36, skin: 0xe8c6a6, hair: 0x9a9790 },
  nino: { cloth: 0x3f5f7f, cloth2: 0x4d7194, pants: 0x2a3542, skin: 0xe6c2a0, hair: 0x211915 },
  pia: { cloth: 0x7a3545, cloth2: 0xa85a68, pants: 0x3a2a30, skin: 0xe9c9ab, hair: 0xcfcac0 },
  mimo: { cloth: 0x6a4f3a, cloth2: 0x8a6a4c, pants: 0x332c28, skin: 0xe6c4a2, hair: 0xd8d4ca }
};

const mat = (color: number, roughness = 0.85, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: true });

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

function addFace(head: THREE.Object3D, y = 0.04, z = 0.165, eyeColor = 0x201715): void {
  const eye = new THREE.MeshStandardMaterial({ color: eyeColor, roughness: 0.8 });
  addMesh(head, new THREE.BoxGeometry(0.028, 0.022, 0.018), eye, -0.058, y, z);
  addMesh(head, new THREE.BoxGeometry(0.028, 0.022, 0.018), eye, 0.058, y, z);
  addMesh(head, new THREE.BoxGeometry(0.055, 0.012, 0.012), eye, 0, y - 0.055, z);
}

function addGlasses(head: THREE.Object3D, y = 0.04, z = 0.175): void {
  const frame = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.5, metalness: 0.3, flatShading: true });
  for (const sx of [-1, 1]) {
    const rim = addMesh(head, new THREE.TorusGeometry(0.052, 0.008, 5, 12), frame, sx * 0.062, y, z);
    rim.rotation.x = 0.05;
  }
  addMesh(head, new THREE.BoxGeometry(0.035, 0.008, 0.008), frame, 0, y + 0.006, z);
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
  private idleArm: "piano" | "eyes" | "none" = "none";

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

    // Parti Blender ai pivot del rig (stessa animazione); se il kit non c'è,
    // si costruisce il personaggio procedurale qui sotto.
    if (!this.dressWithKit(id)) {
      const palette = id === "narrator" ? null : CHARACTER_PALETTES[id];
      if (palette) {
        const { cloth, cloth2, pants, skin: skinColor, hair: hairColor } = palette as Record<string, number>;
        const clothMat = mat(cloth);
        const cloth2Mat = mat(cloth2);
        const pantsMat = mat(pants);
        const skinMat = mat(skinColor);
        const hairMat = mat(hairColor);
        const white = mat(0xd9d2c2);
        const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9964a, roughness: 0.45, metalness: 0.5, flatShading: true });

        // Corpo comune: gonna o pantaloni a seconda del personaggio.
        addMesh(torso, new THREE.CylinderGeometry(0.22, 0.3, 0.58, 6), clothMat, 0, 1.08, 0);
        addMesh(torso, new THREE.BoxGeometry(0.44, 0.44, 0.27), cloth2Mat, 0, 1.14, 0);

        switch (id) {
          case "ada": {
            addMesh(this.head, new THREE.DodecahedronGeometry(0.18, 0), skinMat, 0, 0.05, 0);
            addMesh(this.head, new THREE.SphereGeometry(0.195, 8, 6), hairMat, 0, 0.14, -0.02);
            const braid = addMesh(this.head, new THREE.CylinderGeometry(0.065, 0.09, 0.42, 6), hairMat, 0.02, -0.1, 0.17);
            braid.rotation.x = 0.32;
            addMesh(this.head, new THREE.BoxGeometry(0.1, 0.026, 0.03), brassMat, 0.05, 0.18, 0.145);
            addMesh(torso, new THREE.CylinderGeometry(0.27, 0.34, 0.42, 6), clothMat, 0, 0.66, 0);
            addMesh(torso, new THREE.BoxGeometry(0.1, 0.4, 0.03), cloth2Mat, 0.09, 1.14, 0.15);
            addMesh(this.leftArm, new THREE.CylinderGeometry(0.065, 0.085, 0.56, 6), cloth2Mat, 0, -0.25, 0);
            addMesh(this.rightArm, new THREE.CylinderGeometry(0.065, 0.085, 0.56, 6), cloth2Mat, 0, -0.25, 0);
            addMesh(this.leftLeg, new THREE.CylinderGeometry(0.06, 0.075, 0.42, 6), mat(0x4a3a34), 0, -0.2, 0);
            addMesh(this.rightLeg, new THREE.CylinderGeometry(0.06, 0.075, 0.42, 6), mat(0x4a3a34), 0, -0.2, 0);
            addFace(this.head);
            break;
          }
          case "ettore": {
            addMesh(this.head, new THREE.DodecahedronGeometry(0.18, 0), skinMat, 0, 0.05, 0);
            addMesh(this.head, new THREE.SphereGeometry(0.19, 8, 6), hairMat, 0, 0.14, -0.03);
            addMesh(this.head, new THREE.ConeGeometry(0.09, 0.2, 6), mat(0xb8b2a6), 0, -0.1, 0.13).rotation.x = 0.15;
            addGlasses(this.head);
            addMesh(torso, new THREE.BoxGeometry(0.36, 0.36, 0.05), clothMat, 0, 1.14, 0.16);
            addMesh(torso, new THREE.BoxGeometry(0.07, 0.3, 0.03), mat(0x2a2420), 0, 1.16, 0.19);
            addMesh(this.leftArm, new THREE.CylinderGeometry(0.07, 0.09, 0.58, 6), clothMat, 0, -0.25, 0);
            addMesh(this.rightArm, new THREE.CylinderGeometry(0.07, 0.09, 0.58, 6), clothMat, 0, -0.25, 0);
            addMesh(this.leftLeg, new THREE.CylinderGeometry(0.08, 0.1, 0.72, 6), pantsMat, 0, -0.34, 0);
            addMesh(this.rightLeg, new THREE.CylinderGeometry(0.08, 0.1, 0.72, 6), pantsMat, 0, -0.34, 0);
            addFace(this.head);
            this.idleArm = "eyes";
            break;
          }
          case "nino": {
            addMesh(this.head, new THREE.DodecahedronGeometry(0.18, 0), skinMat, 0, 0.05, 0);
            addMesh(this.head, new THREE.SphereGeometry(0.19, 8, 6), hairMat, 0, 0.14, -0.02);
            addMesh(this.head, new THREE.BoxGeometry(0.36, 0.05, 0.34), mat(0x3f4a52), 0, 0.23, 0.02);
            addMesh(this.head, new THREE.BoxGeometry(0.24, 0.03, 0.24), mat(0x2f383e), 0, 0.22, 0.18);
            addMesh(torso, new THREE.BoxGeometry(0.34, 0.3, 0.04), clothMat, 0, 1.14, 0.16);
            addMesh(torso, new THREE.BoxGeometry(0.07, 0.22, 0.02), cloth2Mat, -0.1, 1.22, 0.19);
            addMesh(torso, new THREE.BoxGeometry(0.07, 0.22, 0.02), cloth2Mat, 0.1, 1.22, 0.19);
            addMesh(this.leftArm, new THREE.CylinderGeometry(0.07, 0.085, 0.58, 6), clothMat, 0, -0.25, 0);
            addMesh(this.rightArm, new THREE.CylinderGeometry(0.07, 0.085, 0.58, 6), clothMat, 0, -0.25, 0);
            addMesh(this.leftLeg, new THREE.CylinderGeometry(0.085, 0.1, 0.74, 6), pantsMat, 0, -0.35, 0);
            addMesh(this.rightLeg, new THREE.CylinderGeometry(0.085, 0.1, 0.74, 6), pantsMat, 0, -0.35, 0);
            addFace(this.head);
            break;
          }
          case "pia": {
            addMesh(this.head, new THREE.DodecahedronGeometry(0.165, 0), skinMat, 0, 0.04, 0);
            addMesh(this.head, new THREE.SphereGeometry(0.185, 8, 6), hairMat, 0, 0.14, -0.02);
            const bun = addMesh(this.head, new THREE.SphereGeometry(0.105, 8, 6), hairMat, 0.02, 0.27, -0.08);
            bun.scale.set(1, 0.82, 1);
            addMesh(this.head, new THREE.TorusGeometry(0.13, 0.03, 5, 12), mat(0xd8c7a3), 0, 1.3, 0).rotation.x = Math.PI / 2;
            addMesh(torso, new THREE.BoxGeometry(0.46, 0.2, 0.3), cloth2Mat, 0, 1.3, 0);
            addMesh(torso, new THREE.CylinderGeometry(0.27, 0.42, 0.62, 6), pantsMat, 0, 0.56, 0);
            addMesh(this.leftArm, new THREE.CylinderGeometry(0.06, 0.08, 0.54, 6), clothMat, 0, -0.24, 0);
            addMesh(this.rightArm, new THREE.CylinderGeometry(0.06, 0.08, 0.54, 6), clothMat, 0, -0.24, 0);
            addMesh(this.leftLeg, new THREE.CylinderGeometry(0.07, 0.08, 0.42, 6), pantsMat, 0, -0.2, 0);
            addMesh(this.rightLeg, new THREE.CylinderGeometry(0.07, 0.08, 0.42, 6), pantsMat, 0, -0.2, 0);
            addFace(this.head, 0.03, 0.155);
            break;
          }
          case "mimo": {
            addMesh(this.head, new THREE.DodecahedronGeometry(0.175, 0), skinMat, 0, 0.04, 0);
            addMesh(this.head, new THREE.SphereGeometry(0.185, 8, 6), hairMat, 0, 0.14, -0.02);
            for (const sx of [-1, 1]) {
              addMesh(this.head, new THREE.CylinderGeometry(0.05, 0.06, 0.14, 6), hairMat, sx * 0.16, 0.07, 0);
            }
            addMesh(this.head, new THREE.BoxGeometry(0.13, 0.028, 0.03), white, 0, -0.035, 0.168);
            addMesh(torso, new THREE.BoxGeometry(0.36, 0.3, 0.04), clothMat, 0, 1.12, 0.16);
            addMesh(torso, new THREE.BoxGeometry(0.1, 0.05, 0.03), mat(0x7a2a2a), 0, 1.36, 0.16);
            addMesh(this.leftArm, new THREE.CylinderGeometry(0.065, 0.085, 0.56, 6), clothMat, 0, -0.25, 0);
            addMesh(this.rightArm, new THREE.CylinderGeometry(0.065, 0.085, 0.56, 6), clothMat, 0, -0.25, 0);
            addMesh(this.leftLeg, new THREE.CylinderGeometry(0.075, 0.09, 0.7, 6), pantsMat, 0, -0.33, 0);
            addMesh(this.rightLeg, new THREE.CylinderGeometry(0.075, 0.09, 0.7, 6), pantsMat, 0, -0.33, 0);
            addFace(this.head, 0.03, 0.158);
            this.idleArm = "piano";
            break;
          }
          case "narrator":
            break;
        }
      }
    }

    this.group.scale.setScalar(id === "pia" ? 0.92 : id === "mimo" ? 0.95 : id === "nino" ? 1.02 : id === "ada" ? 0.98 : 1);
    this.group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }

  private dressWithKit(id: CharacterId): boolean {
    if (id === "narrator") return false;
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
    return true;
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
    this.head.rotation.x = 0;
    this.group.position.y = this.baseY + (moving ? Math.abs(Math.sin(time * 9 + this.phase)) * 0.025 : 0);
    if (!moving) {
      if (this.idleArm === "eyes" && this.id === "ettore") {
        this.rightArm.rotation.x = -0.9 + Math.sin(time * 0.7) * 0.12;
        this.rightArm.rotation.z = -0.35;
        this.head.rotation.x = 0.14 + Math.sin(time * 0.5) * 0.03;
      } else if (this.idleArm === "piano" && this.id === "mimo") {
        this.leftArm.rotation.x = -0.62 + Math.sin(time * 2.1) * 0.16;
        this.rightArm.rotation.x = -0.62 + Math.sin(time * 2.1 + 1.3) * 0.16;
        this.leftArm.rotation.z = 0.18;
        this.rightArm.rotation.z = -0.18;
        this.head.rotation.x = 0.08 + Math.sin(time * 1.1) * 0.03;
      } else if (this.id === "pia") {
        this.head.rotation.y = Math.sin(time * 0.42) * 0.12;
        this.rightArm.rotation.x = -0.3 + Math.sin(time * 0.9) * 0.04;
      } else if (this.id === "nino") {
        this.head.rotation.y = Math.sin(time * 0.7 + this.phase) * 0.14;
      } else if (this.id === "ada") {
        this.head.rotation.y = Math.sin(time * 0.6 + this.phase) * 0.1;
      }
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
        if (child.userData.auroraKitShared) {
          // Geometrie/materiali del template GLB restano; si dispone solo
          // dei materiali clonati propri.
          const shared = child.material;
          (Array.isArray(shared) ? shared : [shared]).forEach((entry) => {
            if (entry.userData.auroraKitOwned) entry.dispose();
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
