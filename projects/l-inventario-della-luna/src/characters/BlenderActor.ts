import * as THREE from 'three';
import type { ActionName } from '../data/types';
import { cloneBlenderModel, findNode, findNodes } from '../scene/ModelLoader';
import type { BlenderModelName } from '../scene/ModelLoader';
import { clamp01, lerp } from '../utils/math';
import { makeBlobShadowTexture } from '../utils/textures';
import { StageActor } from './StageActor';
import type { ActorAnimationState, ActorKind } from './StageActor';

export interface BlenderActorOptions {
  model: BlenderModelName;
  kind: ActorKind;
  headHeight?: number;
  scale?: number;
  hover?: number;
  sitDrop?: number;
  phase?: number;
}

interface Limb {
  node: THREE.Object3D;
  base: THREE.Euler;
}

interface FacePart {
  node: THREE.Object3D;
  position: THREE.Vector3;
  scale: THREE.Vector3;
  rotation: THREE.Euler;
  /** +1 / -1 for left/right parts (from the `1` / `-1` name suffix), 0 if centred. */
  side: number;
}

interface FaceRig {
  eyes: FacePart[];
  pupils: FacePart[];
  lids: FacePart[];
  mouth: FacePart[];
  lowerLip: FacePart[];
  jaw: FacePart[];
  brows: FacePart[];
  /** Typical eye size, used to scale pupil travel and lid drop. */
  eyeSize: number;
}

/** Cheap deterministic hash in [0, 1). */
function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Expression targets: -1..1 brow raise, 0..1 eye openness bias, 0..1 mouth, brow tilt. */
interface Expression {
  brow: number;
  browTilt: number;
  squint: number;
  mouth: number;
}

export class BlenderActor extends StageActor {
  private readonly model: THREE.Group;
  private readonly phase: number;
  private readonly hoverAmp: number;
  private readonly sitDrop: number;
  private readonly limbBases = new Map<THREE.Object3D, THREE.Euler>();
  private armL: Limb[] = [];
  private armR: Limb[] = [];
  private head: Limb | null = null;
  private cape: Limb | null = null;
  private wingL: Limb | null = null;
  private wingR: Limb | null = null;
  private tail: Limb | null = null;
  private legs: Limb[] = [];
  private rings: Limb[] = [];
  private eyeGlow: THREE.Object3D | null = null;
  private face: FaceRig | null = null;
  private capeLag = 0;
  private lastTime = 0;
  private readonly blob: THREE.Mesh | null = null;
  private readonly blobBaseWidth: number = 1.3;
  private readonly blobBaseDepth: number = 0.9;
  private fallback = false;

  constructor(id: string, options: BlenderActorOptions) {
    super(id, options.kind, options.headHeight ?? 1.55);
    this.phase = options.phase ?? 0;
    this.hoverAmp = options.hover ?? 0.08;
    this.sitDrop = options.sitDrop ?? 0.42;

    const cloned = cloneBlenderModel(options.model);
    if (cloned) {
      this.model = cloned;
    } else {
      this.fallback = true;
      this.model = this.buildFallback();
    }
    if (options.scale) this.model.scale.setScalar(options.scale);
    this.root.add(this.model);

    if (options.kind !== 'whale' && typeof document !== 'undefined') {
      const scale = options.scale ?? 1;
      this.blobBaseWidth = (options.kind === 'mount' ? 2.35 : 1.28) * scale;
      this.blobBaseDepth = (options.kind === 'mount' ? 1.5 : 0.88) * scale;
      const blobMat = new THREE.MeshBasicMaterial({
        map: makeBlobShadowTexture(),
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), blobMat);
      blob.name = 'actor-blob-shadow';
      blob.rotation.x = -Math.PI / 2;
      blob.scale.set(this.blobBaseWidth, this.blobBaseDepth, 1);
      blob.position.y = 0.065;
      blob.renderOrder = 1;
      this.root.add(blob);
      this.blob = blob;
    }

    this.specialize(options.model);
  }

  private buildFallback(): THREE.Group {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.ConeGeometry(0.36, 1.3, 8),
      new THREE.MeshStandardMaterial({ color: 0x59617a, flatShading: true }),
    );
    body.position.y = 0.85;
    const head = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.24, 1),
      new THREE.MeshStandardMaterial({ color: 0xe9b58c, flatShading: true }),
    );
    head.position.y = 1.62;
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xffd27a,
      emissive: 0xffd27a,
      emissiveIntensity: 1.4,
    });
    for (const sx of [-0.08, 0.08]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), eyeMat);
      eye.position.set(sx, 1.66, 0.21);
      group.add(eye);
    }
    group.add(body, head);
    return group;
  }

  private limb(matcher: string | RegExp): Limb | null {
    const node = findNode(this.model, matcher);
    if (!node) return null;
    const base = node.rotation.clone();
    this.limbBases.set(node, base);
    return { node, base };
  }

  private limbs(matcher: RegExp): Limb[] {
    return findNodes(this.model, matcher)
      .map((node) => {
        const base = node.rotation.clone();
        this.limbBases.set(node, base);
        return { node, base };
      });
  }

  private specialize(model: BlenderModelName): void {
    const singleL = this.limb(/ArmL$/);
    const singleR = this.limb(/ArmR$/);
    this.armL = singleL ? [singleL] : this.limbs(/ArmL\d$/);
    this.armR = singleR ? [singleR] : this.limbs(/ArmR\d$/);
    this.head = this.limb(/(_Head$|_Neck$)/);
    this.cape = this.limb(/_Cape$/);
    this.wingL = this.limb(/WingL$/);
    this.wingR = this.limb(/WingR$/);
    this.tail = this.limb(/_Tail$/);
    this.legs = this.limbs(/_Leg[LR]$/);
    this.rings = this.limbs(/_Ring\d$/);
    this.eyeGlow = findNode(this.model, /EyeGlow$/);
    if (model === 'dimenticatore') {
      this.armL = [];
      this.armR = [];
    }
    this.face = this.buildFace();
  }

  private facePart(node: THREE.Object3D): FacePart {
    const match = node.name.match(/(-?1)$/);
    return {
      node,
      position: node.position.clone(),
      scale: node.scale.clone(),
      rotation: node.rotation.clone(),
      side: match ? Math.sign(Number(match[1])) : 0,
    };
  }

  private buildFace(): FaceRig | null {
    const all: THREE.Object3D[] = [];
    this.model.traverse((node) => {
      if (node.name) all.push(node);
    });
    const pick = (re: RegExp) => all.filter((node) => re.test(node.name)).map((node) => this.facePart(node));
    const rig: FaceRig = {
      eyes: pick(/_(EyeWhite|Eye|Iris|Pupil|EyeGlint)-?1$|^Dim_Eye(Glow|Iris|Pupil|Spark)$/),
      pupils: pick(/_(Pupil|Iris|Eye)-?1$|^Dim_Eye(Iris|Pupil|Spark)$/),
      lids: pick(/_Eyelid-?1$|^Dim_EyeLowerLid$/),
      mouth: pick(/_Mouth$|_Smile$|^Dim_MouthGlow$/),
      lowerLip: pick(/_LowerLip$/),
      jaw: pick(/^Dim_LowerJaw$/),
      brows: pick(/_Brow-?1$|_MoonBrow$|^Dim_EyeBrowRidge$/),
      eyeSize: 0.05,
    };
    const whites = rig.eyes.filter((part) => /EyeWhite|EyeGlow/.test(part.node.name));
    if (whites.length) {
      const box = new THREE.Box3().setFromObject(whites[0].node);
      const size = box.getSize(new THREE.Vector3());
      rig.eyeSize = Math.max(0.02, Math.max(size.x, size.y) / Math.max(0.0001, this.model.scale.x));
    }
    const any = rig.eyes.length + rig.mouth.length + rig.brows.length;
    return any > 0 ? rig : null;
  }

  private resetFace(): void {
    if (!this.face) return;
    for (const group of [this.face.eyes, this.face.lids, this.face.mouth, this.face.lowerLip, this.face.jaw, this.face.brows]) {
      for (const part of group) {
        part.node.position.copy(part.position);
        part.node.scale.copy(part.scale);
        part.node.rotation.copy(part.rotation);
      }
    }
  }

  /** Blink weight 0..1 at time t: irregular, deterministic, ~every 3–6 s. */
  private blinkAt(t: number): number {
    const slot = Math.floor((t + this.phase * 3.1) / 0.5);
    for (let k = 0; k < 2; k += 1) {
      const index = slot - k;
      // about one blink every ~9 half-second slots, plus double blinks now and then
      if (hash01(index * 1.37 + this.phase) > 0.11) continue;
      const start = index * 0.5 - this.phase * 3.1 + hash01(index + 9.1) * 0.3;
      const u = (t - start) / 0.16;
      if (u >= 0 && u <= 1) return Math.sin(u * Math.PI);
    }
    return 0;
  }

  private expressionFor(state: ActorAnimationState): Expression {
    const e: Expression = { brow: 0, browTilt: 0, squint: 0, mouth: 0 };
    switch (state.emotion) {
      case 'wild':
        e.brow = -0.5;
        e.browTilt = -0.6;
        break;
      case 'sad':
        e.browTilt = 0.5;
        e.squint = 0.25;
        break;
      case 'wise':
        e.squint = 0.2;
        break;
      case 'joyful':
        e.brow = 0.15;
        break;
      default:
        break;
    }
    const w = Math.max(0, state.transientWeight);
    switch (state.transient) {
      case 'shock':
        e.brow += 1.0 * w;
        e.squint -= 0.35 * w;
        e.mouth += 0.7 * w;
        break;
      case 'laugh':
        e.brow += 0.4 * w;
        e.squint += 0.6 * w;
        e.mouth += 0.6 * w;
        break;
      case 'cry':
      case 'sigh':
      case 'wipe_tear':
        e.browTilt += 0.9 * w;
        e.squint += 0.45 * w;
        break;
      case 'tremble':
      case 'raise_arms':
        if (state.emotion === 'wild') {
          e.brow -= 0.4 * w;
          e.browTilt -= 0.5 * w;
          e.mouth += 0.5 * w;
        } else {
          e.brow += 0.5 * w;
        }
        break;
      case 'look':
      case 'point':
      case 'point_up':
        e.brow += 0.35 * w;
        break;
      case 'sniff':
        e.squint += 0.5 * w;
        break;
      default:
        break;
    }
    return e;
  }

  private animateFace(state: ActorAnimationState): void {
    const rig = this.face;
    if (!rig) return;
    const t = state.time;
    const expr = this.expressionFor(state);
    const s = rig.eyeSize;

    // eyes: blink + squint (scale on Y around each part's own centre)
    const blink = this.blinkAt(t);
    const open = Math.max(0.08, 1 - Math.max(blink, Math.max(0, expr.squint) * 0.55));
    const wide = 1 + Math.max(0, -expr.squint) * 0.25;
    for (const part of rig.eyes) {
      part.node.scale.y = part.scale.y * open * wide;
    }
    for (const part of rig.lids) {
      part.node.position.y = part.position.y - (1 - open) * s * 0.6;
    }

    // pupils follow the eye line (look yaw/pitch are in radians, head-relative)
    const gazeX = THREE.MathUtils.clamp(state.lookYaw * 1.6, -1, 1);
    const gazeY = THREE.MathUtils.clamp(-state.lookPitch * 1.6, -1, 1);
    // small saccades so a held look never freezes
    const saccadeSlot = Math.floor((t + this.phase) / 1.3);
    const sx = (hash01(saccadeSlot * 3.7 + this.phase) - 0.5) * 0.3;
    const sy = (hash01(saccadeSlot * 5.3 + this.phase) - 0.5) * 0.2;
    for (const part of rig.pupils) {
      part.node.position.x = part.position.x + (gazeX + sx) * s * 0.22;
      part.node.position.y = part.position.y + (gazeY + sy) * s * 0.14;
    }

    // brows: raise/lower and tilt (inner corner up = sad, down = angry)
    for (const part of rig.brows) {
      part.node.position.y = part.position.y + expr.brow * s * 0.35;
      part.node.rotation.z = part.rotation.z + part.side * expr.browTilt * 0.28;
    }

    // mouth: syllable-like opening while speaking, plus expression
    const syllable = state.talk > 0.01
      ? state.talk * (0.35 + 0.65 * Math.abs(Math.sin(t * 10.5 + Math.sin(t * 3.7) * 1.4)))
      : 0;
    const openMouth = Math.min(1, syllable + expr.mouth * 0.6);
    for (const part of rig.mouth) {
      part.node.scale.y = part.scale.y * (1 + openMouth * 1.6);
      part.node.position.y = part.position.y - openMouth * s * 0.18;
    }
    for (const part of rig.lowerLip) {
      part.node.position.y = part.position.y - openMouth * s * 0.35;
    }
    for (const part of rig.jaw) {
      part.node.rotation.x = part.rotation.x + openMouth * 0.16;
    }
  }

  private resetLimbs(): void {
    for (const [node, base] of this.limbBases) node.rotation.copy(base);
  }

  private rotateArms(list: Limb[], x: number, z: number, weight = 1): void {
    for (const arm of list) {
      arm.node.rotation.x += x * weight;
      arm.node.rotation.z += z * weight;
    }
  }

  animate(state: ActorAnimationState): void {
    if (this.fallback) {
      this.model.position.y = Math.sin(state.time * 1.6 + this.phase) * 0.04;
      this.model.rotation.y = Math.sin(state.time * 0.6) * 0.08;
      return;
    }

    const t = state.time;
    const base = state.base;
    this.resetLimbs();
    this.resetFace();
    this.animateFace(state);
    const dt = Math.min(0.1, Math.max(0, t - this.lastTime));
    this.lastTime = t;

    let bobY = 0;
    let baseY = 0;
    let leanX = 0;
    let leanZ = 0;
    let spinY = 0;
    let swayY = 0;

    // --- persistent poses -------------------------------------------------
    if (base === 'sit') {
      baseY = -this.sitDrop;
      leanX += 0.07;
      for (let i = 0; i < this.legs.length; i += 1) {
        this.legs[i].node.rotation.x += i % 2 === 0 ? -1.0 : -0.88;
      }
      this.rotateArms(this.armL, -0.35, -0.15);
      this.rotateArms(this.armR, -0.35, 0.15);
    } else if (base === 'kneel') {
      baseY = -this.sitDrop * 0.72;
      leanX += 0.16;
      for (let i = 0; i < this.legs.length; i += 1) {
        this.legs[i].node.rotation.x += i % 2 === 0 ? -1.55 : -0.55;
      }
      this.rotateArms(this.armL, -0.5, -0.1);
      this.rotateArms(this.armR, -0.5, 0.1);
    } else if (base === 'sleep') {
      baseY = -this.sitDrop * 0.5;
      leanX += 0.2;
      if (this.head) this.head.node.rotation.x += 0.35;
    } else if (base === 'float' || base === 'hover') {
      bobY += Math.sin(t * (state.variant === 'whale' ? 0.75 : 1.7) + this.phase) * this.hoverAmp;
      if (state.variant === 'whale') {
        swayY += Math.sin(t * 0.4) * 0.05;
        leanZ += Math.sin(t * 0.5 + 1) * 0.04;
      }
    } else if (base === 'row') {
      baseY = -0.14;
      leanX += 0.12;
      const stroke = Math.sin(t * 3.3);
      for (let i = 0; i < this.legs.length; i += 1) {
        this.legs[i].node.rotation.x += -0.95;
      }
      this.rotateArms(this.armL, -0.95 + stroke * 0.6, -0.22);
      this.rotateArms(this.armR, -0.95 + stroke * 0.6, 0.22);
      leanX += stroke * 0.08;
    } else if (base === 'sing') {
      const beat = Math.abs(Math.sin(t * 3.4));
      bobY += beat * 0.07;
      this.rotateArms(this.armL, -1.0 - beat * 0.3, -0.55);
      this.rotateArms(this.armR, -1.0 - beat * 0.3, 0.55);
      if (this.head) this.head.node.rotation.x += -0.12 + Math.sin(t * 3.4) * 0.08;
      leanZ += Math.sin(t * 1.7) * 0.08;
    } else if (base === 'dance') {
      const beat = Math.abs(Math.sin(t * 5.0));
      bobY += beat * 0.13;
      leanZ += Math.sin(t * 2.5) * 0.16;
      this.rotateArms(this.armL, -1.6 - Math.sin(t * 5) * 0.7, -0.5);
      this.rotateArms(this.armR, -1.6 + Math.sin(t * 5) * 0.7, 0.5);
      for (let i = 0; i < this.legs.length; i += 1) {
        this.legs[i].node.rotation.x += Math.sin(t * 5 + i * Math.PI) * 0.3;
      }
    } else if (base === 'write') {
      this.rotateArms(this.armR, -0.95 + Math.sin(t * 8) * 0.1, 0.15);
      this.rotateArms(this.armL, -0.55, 0.1);
      if (this.head) this.head.node.rotation.x += 0.22;
    } else if (base === 'cower') {
      baseY = -0.2;
      leanX += 0.25;
      this.rotateArms(this.armL, -2.25, 0.2);
      this.rotateArms(this.armR, -2.25, -0.2);
      if (this.head) this.head.node.rotation.x += 0.2;
    }

    // --- movement ---------------------------------------------------------
    if (state.moving && this.kind !== 'whale') {
      const phase = state.walkPhase;
      const swing = Math.sin(phase);
      const isFly = base === 'fly';
      if (isFly) {
        bobY += Math.sin(phase * 0.5) * 0.12;
        leanX += 0.24;
        this.rotateArms(this.armL, -0.4, -0.55);
        this.rotateArms(this.armR, -0.4, 0.55);
      } else {
        bobY += Math.abs(Math.sin(phase)) * 0.07;
        leanX += 0.07;
        for (let i = 0; i < this.legs.length; i += 1) {
          this.legs[i].node.rotation.x += swing * (i % 2 === 0 ? 0.62 : -0.62);
        }
        this.rotateArms(this.armL, -swing * 0.5, 0);
        this.rotateArms(this.armR, swing * 0.5, 0);
      }
    } else if (base === 'fly' && this.kind !== 'whale') {
      bobY += Math.sin(t * 2.6 + this.phase) * 0.1;
      leanX += 0.16;
    }

    // --- idle breathing & look -------------------------------------------
    bobY += Math.sin(t * 1.45 + this.phase) * (this.kind === 'whale' ? 0.03 : 0.025);
    swayY += Math.sin(t * 0.55 + this.phase) * 0.04;
    if (base === 'idle' && this.kind === 'human') {
      // slow weight shift from one leg to the other
      leanZ += Math.sin(t * 0.37 + this.phase) * 0.022;
      for (let i = 0; i < this.legs.length; i += 1) {
        this.legs[i].node.rotation.z += Math.sin(t * 0.37 + this.phase) * 0.03 * (i % 2 === 0 ? 1 : -1);
      }
    }
    if (base === 'idle' && (this.kind === 'human' || this.kind === 'mount')) {
      this.rotateArms(this.armL, Math.sin(t * 1.45 + this.phase) * 0.04, 0);
      this.rotateArms(this.armR, Math.sin(t * 1.45 + this.phase + 1) * 0.04, 0);
    }

    if (this.head) {
      const limit = 0.85;
      const yaw = Math.max(-limit, Math.min(limit, state.lookYaw)) * 0.75;
      this.head.node.rotation.y += yaw;
      this.head.node.rotation.x += state.lookPitch * 0.6;
    }

    // --- talk -------------------------------------------------------------
    if (state.talk > 0.01) {
      const k = state.talk;
      // beats of emphasis: a head nod and a hand accent every ~0.7–1.2 s, not a constant wobble
      const beatSlot = Math.floor((t + this.phase) / 0.9);
      const beatU = ((t + this.phase) / 0.9) % 1;
      const accent = hash01(beatSlot * 2.3 + this.phase) > 0.35 ? Math.sin(Math.min(1, beatU / 0.45) * Math.PI) : 0;
      if (this.head) {
        this.head.node.rotation.x += (accent * 0.07 - 0.015) * k;
        this.head.node.rotation.z += Math.sin(t * 1.3 + this.phase) * 0.03 * k;
      }
      bobY += accent * 0.012 * k;
      const hand = hash01(beatSlot * 7.1) > 0.5 ? this.armR : this.armL;
      this.rotateArms(this.armL, -0.12 * k, -0.06 * k);
      this.rotateArms(this.armR, -0.16 * k, 0.06 * k);
      this.rotateArms(hand, -accent * 0.28 * k, 0);
    }

    // --- transient gestures ----------------------------------------------
    if (state.transient && state.transientWeight > 0.001) {
      const tr: ActionName = state.transient;
      const p = clamp01(state.transientProgress);
      const w = state.transientWeight;
      const arc = Math.sin(p * Math.PI);
      switch (tr) {
        case 'shock':
          bobY += arc * 0.16 * w;
          leanX -= 0.18 * w;
          this.rotateArms(this.armL, -1.2 * w, -0.35 * w);
          this.rotateArms(this.armR, -1.2 * w, 0.35 * w);
          break;
        case 'laugh':
          bobY += Math.abs(Math.sin(p * Math.PI * 3)) * 0.09 * w;
          leanX -= 0.13 * w;
          if (this.head) this.head.node.rotation.x += -Math.sin(p * Math.PI * 3) * 0.13 * w;
          this.rotateArms(this.armL, -0.3 * w, -0.25 * w);
          this.rotateArms(this.armR, -0.3 * w, 0.25 * w);
          break;
        case 'cry':
          if (this.head) this.head.node.rotation.x += 0.28 * w;
          this.rotateArms(this.armL, -2.1 * w, 0.25 * w);
          this.rotateArms(this.armR, -2.1 * w, -0.25 * w);
          bobY += Math.sin(t * 16) * 0.012 * w;
          break;
        case 'raise_arms':
          this.rotateArms(this.armL, -2.45 * w, -0.28 * w);
          this.rotateArms(this.armR, -2.45 * w, 0.28 * w);
          if (this.head) this.head.node.rotation.x += -0.18 * w;
          break;
        case 'open_arms':
          this.rotateArms(this.armL, -0.28 * w, -1.0 * w);
          this.rotateArms(this.armR, -0.28 * w, 1.0 * w);
          if (this.head) this.head.node.rotation.x += -0.06 * w;
          break;
        case 'present':
          this.rotateArms(this.armL, -0.95 * w, -0.35 * w);
          this.rotateArms(this.armR, -0.95 * w, 0.35 * w);
          leanX += 0.05 * w;
          break;
        case 'point':
          this.rotateArms(this.armR, -1.48 * w, 0.08 * w);
          if (this.head) this.head.node.rotation.y += 0.12 * w;
          break;
        case 'point_up':
          this.rotateArms(this.armR, -2.55 * w, 0.12 * w);
          if (this.head) this.head.node.rotation.x += -0.22 * w;
          break;
        case 'look':
          break;
        case 'sniff':
          leanX += 0.16 * w;
          bobY += Math.sin(p * Math.PI * 2) * 0.02 * w;
          if (this.head) this.head.node.rotation.x += 0.24 * w;
          break;
        case 'pour':
          this.rotateArms(this.armL, -1.05 * w, 0.3 * w);
          this.rotateArms(this.armR, -1.2 * w, -0.2 * w);
          leanX += 0.12 * w + Math.sin(t * 6) * 0.02 * w;
          if (this.head) this.head.node.rotation.x += 0.18 * w;
          break;
        case 'spin':
          spinY += p * Math.PI * 2 * w;
          bobY += arc * 0.12 * w;
          this.rotateArms(this.armL, -0.4 * w, -0.9 * w);
          this.rotateArms(this.armR, -0.4 * w, 0.9 * w);
          break;
        case 'stumble':
          leanZ += Math.sin(p * Math.PI * 3) * 0.3 * (1 - p) * w;
          baseY -= arc * 0.1 * w;
          this.rotateArms(this.armL, -1.4 * w, -0.5 * w);
          this.rotateArms(this.armR, -1.0 * w, 0.6 * w);
          break;
        case 'shiver':
          leanZ += Math.sin(t * 38) * 0.014 * w;
          bobY += Math.sin(t * 41) * 0.012 * w;
          this.rotateArms(this.armL, -0.35 * w, 0.15 * w);
          this.rotateArms(this.armR, -0.35 * w, -0.15 * w);
          break;
        case 'tremble':
          leanZ += Math.sin(t * 27 + this.phase) * 0.035 * w;
          if (this.head) this.head.node.rotation.z += Math.sin(t * 23) * 0.08 * w;
          this.rotateArms(this.armL, Math.sin(t * 21) * 0.22 * w, -0.35 * w);
          this.rotateArms(this.armR, Math.sin(t * 21 + 1) * 0.22 * w, 0.35 * w);
          bobY += Math.sin(t * 24) * 0.02 * w;
          break;
        case 'sigh':
          bobY -= arc * 0.05 * w;
          if (this.head) this.head.node.rotation.x += 0.12 * w;
          this.rotateArms(this.armL, -0.1 * w, 0.05 * w);
          this.rotateArms(this.armR, -0.1 * w, -0.05 * w);
          break;
        case 'faint':
          leanZ += p * 1.15 * w;
          baseY -= arc * 0.25 * w;
          break;
        case 'wipe_tear':
          this.rotateArms(this.armR, -2.05 * w, -0.3 * w);
          if (this.head) this.head.node.rotation.x += 0.12 * w;
          break;
        default:
          break;
      }
    }

    // --- capes ------------------------------------------------------------
    if (this.cape) {
      // the cape trails the body: it lags behind lean changes and settles afterwards
      const drive = (state.moving ? 0.24 : 0) + (base === 'fly' ? 0.35 : 0) - leanX * 0.8;
      const follow = dt > 0 ? 1 - Math.exp(-dt * 3.2) : 1;
      this.capeLag += (drive - this.capeLag) * follow;
      this.cape.node.rotation.x +=
        Math.sin(t * 1.7 + this.phase) * 0.05 + this.capeLag;
      this.cape.node.rotation.z += Math.sin(t * 1.1 + this.phase) * 0.025;
    }

    // --- wings / tails / special parts -----------------------------------
    if (this.wingL && this.wingR) {
      if (state.variant === 'whale') {
        const flap = 0.12 + Math.sin(t * 0.85) * 0.16;
        this.wingL.node.rotation.z = this.wingL.base.z - flap;
        this.wingR.node.rotation.z = this.wingR.base.z + flap;
      } else {
        const speed = state.moving || base === 'fly' ? 7.5 : 4.2;
        const amp = state.moving || base === 'fly' ? 0.5 : 0.34;
        const flap = Math.sin(t * speed + this.phase) * amp;
        this.wingL.node.rotation.z = this.wingL.base.z + flap;
        this.wingR.node.rotation.z = this.wingR.base.z - flap;
      }
    }
    if (this.tail) {
      if (state.variant === 'whale') {
        this.tail.node.rotation.y += Math.sin(t * 0.6) * 0.14;
        this.tail.node.rotation.x += Math.sin(t * 0.45 + 0.6) * 0.07;
      } else {
        this.tail.node.rotation.y += Math.sin(t * 1.6 + this.phase) * 0.1;
      }
    }
    if (this.armL.length > 1 || this.armR.length > 1) {
      // Madama Indice's six arms shimmer independently
      this.armL.forEach((arm, i) => {
        arm.node.rotation.z += Math.sin(t * 1.25 + i * 0.9) * 0.07;
        arm.node.rotation.x += Math.sin(t * 1.05 + i * 1.4) * 0.05;
      });
      this.armR.forEach((arm, i) => {
        arm.node.rotation.z += Math.sin(t * 1.15 + i * 0.8 + 1) * 0.07;
        arm.node.rotation.x += Math.sin(t * 0.95 + i * 1.3) * 0.05;
      });
    }
    this.rings.forEach((ring, i) => {
      ring.node.rotation.y = ring.base.y + t * (0.32 + i * 0.12) * (i % 2 === 0 ? 1 : -1);
      ring.node.rotation.x = ring.base.x + Math.sin(t * 0.5 + i) * 0.08;
    });
    if (this.eyeGlow) {
      const pulse = 1 + Math.sin(t * 1.5) * 0.05;
      this.eyeGlow.scale.setScalar(pulse);
    }

    // --- apply body transform --------------------------------------------
    this.model.position.y = baseY + bobY;
    this.model.rotation.set(leanX, spinY + swayY, leanZ);

    // --- soft contact shadow (hidden when airborne) -----------------------
    if (this.blob) {
      const airborne =
        state.variant === 'whale' ||
        base === 'fly' ||
        base === 'float' ||
        base === 'hover' ||
        base === 'row';
      this.blob.visible = !airborne;
      if (!airborne) {
        const squash = base === 'sit' ? 0.84 : base === 'kneel' ? 0.9 : 1;
        const breathe = 1 + Math.sin(t * 1.2 + this.phase) * 0.015;
        this.blob.scale.set(this.blobBaseWidth * squash * breathe, this.blobBaseDepth * squash * breathe, 1);
      }
    }
  }
}

export function emotionForActor(actorId: string): ActorAnimationState['emotion'] {
  switch (actorId) {
    case 'astolfo':
      return 'joyful';
    case 'giovanni':
      return 'wise';
    case 'indice':
      return 'serene';
    case 'orlando':
      return 'wild';
    case 'dimenticatore':
      return 'sad';
    case 'pastore':
      return 'neutral';
    default:
      return 'neutral';
  }
}
