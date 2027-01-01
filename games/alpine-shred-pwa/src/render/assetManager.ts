import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GearType, GraphicsPreset, RiderSkin, RiderSnapshot } from '../types';
import {
  createKitMaterial,
  createPineMaterial,
  createRockMaterial,
  createTrimMaterial,
  KitMaterial
} from './materials';
import { createRiderModel } from './riderModel';
import { TextureLibrary } from './textureLibrary';

export interface PropTemplate {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  /** Lighter mesh for distant instances (same material). */
  farGeometry?: THREE.BufferGeometry;
}

/** What the game needs from a rider, whether baked or procedural. */
export interface RiderRig {
  root: THREE.Group;
  setGear: (gear: GearType) => void;
  applySkin: (skin: RiderSkin) => void;
  updatePose: (snap: RiderSnapshot, dt: number) => void;
}

/** Low-poly fallback rig, used when rider.glb or its maps are missing. */
export interface RiderRigHandle extends RiderRig {
  bodyPivot: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  snowboardGroup: THREE.Group;
  skisGroup: THREE.Group;
  polesGroup: THREE.Group;
  jacketMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  boardMat: THREE.MeshStandardMaterial;
}

/** Paint flat vertex colors on a geometry so merged procedural meshes share 1 material & 1 draw call */
function colorizeGeo(geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo.clone();
  const count = nonIdx.attributes.position!.count;
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color(hex);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  nonIdx.computeVertexNormals();
  return nonIdx;
}

/** Meshes of a GLB with their node transforms applied, keyed by object name. */
function bakedMeshes(scene: THREE.Object3D): Array<{ name: string; geometry: THREE.BufferGeometry; material: string }> {
  const out: Array<{ name: string; geometry: THREE.BufferGeometry; material: string }> = [];
  scene.updateMatrixWorld(true);
  scene.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const mat = (Array.isArray(child.material) ? child.material[0] : child.material) as THREE.Material | undefined;
    out.push({
      name: child.name,
      geometry: (child.geometry as THREE.BufferGeometry).clone().applyMatrix4(child.matrixWorld),
      material: mat?.name ?? ''
    });
  });
  return out;
}

/**
 * Loads the baked GLB models (Draco, offline-cached by the SW) with their shared maps,
 * and keeps stylized low-poly Three.js fallbacks for whatever is absent or fails to decode.
 */
export class AssetManager {
  private readonly gltfLoader: GLTFLoader;
  private readonly dracoLoader: DRACOLoader;
  public readonly textures: TextureLibrary;

  public pineTemplate!: PropTemplate;
  public boulderTemplate!: PropTemplate;
  public gateTemplate!: PropTemplate;
  public fenceTemplate!: PropTemplate;

  public kickerTemplate!: THREE.Group;
  public tabletopTemplate!: THREE.Group;
  public railTemplate!: THREE.Group;
  public funboxTemplate!: THREE.Group;
  public finishArchTemplate!: THREE.Group;

  public loadedGlbCount = 0;
  private riderParts: { scene: THREE.Object3D; body: KitMaterial; gear: KitMaterial } | null = null;
  private readonly lampMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.0, 2.6), name: 'LAMP' });

  constructor(tier: GraphicsPreset = 'medium', maxAnisotropy = 1) {
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('./draco/');
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
    this.textures = new TextureLibrary(tier);
    this.textures.maxAnisotropy = maxAnisotropy;
  }

  public loadModel(file: string): Promise<GLTF> {
    return this.gltfLoader.loadAsync(`./models/${file}`);
  }

  /** `snowMaterial` shades the sculpted snow of kickers and run-ups like the piste. */
  public async loadAll(snowMaterial: THREE.Material): Promise<void> {
    // Build instant procedural fallbacks first so the game is 100% playable even without GLBs
    this.pineTemplate = this.buildProceduralPine();
    this.boulderTemplate = this.buildProceduralBoulder();
    this.gateTemplate = this.buildProceduralSlalomGate();
    this.fenceTemplate = this.buildProceduralFencePost();
    this.kickerTemplate = this.buildProceduralKicker();
    this.tabletopTemplate = this.buildProceduralTabletop();
    this.railTemplate = this.buildProceduralRail();
    this.funboxTemplate = this.buildProceduralFunbox();
    this.finishArchTemplate = this.buildProceduralFinishArch();

    const trim = createTrimMaterial(this.textures);
    const prop = async (file: string, material: Promise<THREE.Material>, assign: (t: PropTemplate) => void) => {
      const [gltf, mat] = await Promise.all([this.loadModel(file), material]);
      const meshes = bakedMeshes(gltf.scene);
      if (meshes.length === 0) return;
      const far = meshes.find((m) => m.name.includes('LOD1'));
      const near = meshes.find((m) => m !== far)!;
      assign({ geometry: near.geometry, material: mat, farGeometry: far?.geometry });
      this.loadedGlbCount++;
    };
    const park = async (file: string, assign: (g: THREE.Group) => void) => {
      const [gltf, mat] = await Promise.all([this.loadModel(file), trim]);
      const group = new THREE.Group();
      for (const m of bakedMeshes(gltf.scene)) {
        const isSnow = m.material === 'SNOW';
        const mesh = new THREE.Mesh(m.geometry, isSnow ? snowMaterial : m.material === 'LAMP' ? this.lampMaterial : mat);
        mesh.name = m.name;
        mesh.castShadow = m.material !== 'LAMP';
        mesh.receiveShadow = true;
        group.add(mesh);
      }
      group.userData.baked = true;
      assign(group);
      this.loadedGlbCount++;
    };

    // Every task is independent: one missing file only falls back to its own stand-in
    await Promise.allSettled([
      prop('pine_tree.glb', createPineMaterial(this.textures), (t) => (this.pineTemplate = t)),
      prop('alpine_boulder.glb', createRockMaterial(this.textures), (t) => (this.boulderTemplate = t)),
      prop('slalom_gate.glb', trim, (t) => (this.gateTemplate = t)),
      prop('piste_marker.glb', trim, (t) => (this.fenceTemplate = t)),
      park('kicker_big_air.glb', (g) => (this.kickerTemplate = g)),
      park('tabletop.glb', (g) => (this.tabletopTemplate = g)),
      park('grind_rail.glb', (g) => (this.railTemplate = g)),
      park('funbox.glb', (g) => (this.funboxTemplate = g)),
      park('finish_arch.glb', (g) => (this.finishArchTemplate = g)),
      Promise.all([
        this.loadModel('rider.glb'),
        createKitMaterial(this.textures, 'body'),
        createKitMaterial(this.textures, 'gear')
      ]).then(([gltf, body, gear]) => {
        this.riderParts = { scene: gltf.scene, body, gear };
        this.loadedGlbCount++;
      })
    ]);
  }

  /** Baked, IK-driven rider when available, otherwise the procedural low-poly one. */
  public createRider(): RiderRig {
    if (this.riderParts) {
      try {
        return createRiderModel(this.riderParts.scene, this.riderParts.body, this.riderParts.gear);
      } catch {
        // Unexpected asset layout: the procedural rig below still works
      }
    }
    return this.createRiderRig();
  }

  /**
   * Build stylized articulated Rider Rig with Root_Contact origin (0,0,0), forward -Z,
   * toggleable Snowboard vs Twin-Tip Skis + Poles, unlockable Skins, and rich procedural posing.
   */
  public createRiderRig(): RiderRigHandle {
    const root = new THREE.Group();
    root.name = 'Root_Contact';

    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const jacketMat = new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.55, flatShading: true });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, roughness: 0.3, metalness: 0.15, flatShading: true });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x162a45, roughness: 0.72, flatShading: true });
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0x1c2532, roughness: 0.38, metalness: 0.15, flatShading: true });
    const goggleMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x005266,
      roughness: 0.12,
      metalness: 0.85,
      flatShading: true
    });
    const boardMat = new THREE.MeshStandardMaterial({ color: 0x00d9ff, roughness: 0.25, metalness: 0.22, flatShading: true });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xd4e2ee, roughness: 0.22, metalness: 0.9, flatShading: true });

    // Pelvis
    const pelvis = new THREE.Group();
    pelvis.name = 'Pelvis';
    pelvis.position.set(0, 0.84, 0);
    bodyPivot.add(pelvis);

    const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.24), pantsMat);
    pelvisMesh.position.y = 0.06;
    pelvis.add(pelvisMesh);

    const beltMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.26), accentMat);
    beltMesh.position.y = 0.15;
    pelvis.add(beltMesh);

    // Torso
    const torso = new THREE.Group();
    torso.name = 'Torso';
    torso.position.set(0, 0.16, 0);
    pelvis.add(torso);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.27), jacketMat);
    chest.position.y = 0.23;
    torso.add(chest);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.29), accentMat);
    stripe.position.y = 0.34;
    torso.add(stripe);

    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.14), helmetMat);
    backpack.position.set(0, 0.24, 0.19);
    torso.add(backpack);

    // Head
    const head = new THREE.Group();
    head.name = 'Head';
    head.position.set(0, 0.49, 0);
    torso.add(head);

    const helmet = new THREE.Mesh(new THREE.IcosahedronGeometry(0.155, 1), helmetMat);
    helmet.position.y = 0.14;
    head.add(helmet);

    const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.1), goggleMat);
    goggles.position.set(0, 0.145, -0.105);
    head.add(goggles);

    // Arms
    const armL = new THREE.Group();
    armL.name = 'Arm_L';
    armL.position.set(-0.25, 0.41, 0);
    torso.add(armL);

    const armR = new THREE.Group();
    armR.name = 'Arm_R';
    armR.position.set(0.25, 0.41, 0);
    torso.add(armR);

    for (const [arm, sign] of [
      [armL, -1],
      [armR, 1]
    ] as const) {
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.42, 7), jacketMat);
      sleeve.position.set(sign * 0.07, -0.2, -0.02);
      sleeve.rotation.z = sign * 0.22;
      arm.add(sleeve);

      const glove = new THREE.Mesh(new THREE.IcosahedronGeometry(0.065, 0), helmetMat);
      glove.position.set(sign * 0.13, -0.42, -0.04);
      arm.add(glove);
    }

    // Ski Poles (attached to hands, shown only on Skis)
    const polesGroup = new THREE.Group();
    const poleL = new THREE.Group();
    const poleR = new THREE.Group();
    for (const [pg, arm, sign] of [
      [poleL, armL, -1],
      [poleR, armR, 1]
    ] as const) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 1.05, 6), steelMat);
      shaft.position.set(sign * 0.14, -0.82, 0.12);
      shaft.rotation.x = 0.35;
      pg.add(shaft);
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.015, 7), accentMat);
      basket.position.set(sign * 0.14, -1.24, 0.28);
      pg.add(basket);
      arm.add(pg);
    }
    polesGroup.visible = false;

    // Legs
    const legL = new THREE.Group();
    legL.name = 'Leg_L';
    legL.position.set(-0.14, 0.0, 0);
    pelvis.add(legL);

    const legR = new THREE.Group();
    legR.name = 'Leg_R';
    legR.position.set(0.14, 0.0, 0);
    pelvis.add(legR);

    for (const leg of [legL, legR]) {
      const pant = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.66, 7), pantsMat);
      pant.position.y = -0.34;
      leg.add(pant);

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.14, 0.27), helmetMat);
      boot.position.set(0, -0.72, -0.04);
      leg.add(boot);
    }

    // Gear 1: Snowboard (twin-tip curved nose/tail)
    const snowboardGroup = new THREE.Group();
    snowboardGroup.name = 'Snowboard_Attach';
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.032, 1.32), boardMat);
    deck.position.y = 0.025;
    snowboardGroup.add(deck);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.028, 0.26), accentMat);
    nose.position.set(0, 0.06, -0.74);
    nose.rotation.x = 0.3;
    snowboardGroup.add(nose);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.028, 0.26), accentMat);
    tail.position.set(0, 0.06, 0.74);
    tail.rotation.x = -0.3;
    snowboardGroup.add(tail);
    const bindF = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.14), helmetMat);
    bindF.position.set(0, 0.06, -0.25);
    const bindB = bindF.clone();
    bindB.position.z = 0.25;
    snowboardGroup.add(bindF, bindB);
    bodyPivot.add(snowboardGroup);

    // Gear 2: Twin-Tip Skis
    const skisGroup = new THREE.Group();
    skisGroup.name = 'Skis_Attach';
    for (const sx of [-0.16, 0.16]) {
      const ski = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.025, 1.52), boardMat);
      ski.position.set(sx, 0.02, 0);
      skisGroup.add(ski);
      const tipF = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.022, 0.24), accentMat);
      tipF.position.set(sx, 0.058, -0.82);
      tipF.rotation.x = 0.32;
      skisGroup.add(tipF);
      const tipB = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.022, 0.2), accentMat);
      tipB.position.set(sx, 0.05, 0.8);
      tipB.rotation.x = -0.28;
      skisGroup.add(tipB);
      const bind = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.24), helmetMat);
      bind.position.set(sx, 0.05, 0);
      skisGroup.add(bind);
    }
    skisGroup.visible = false;
    bodyPivot.add(skisGroup);

    let currentGear: GearType = 'snowboard';

    const setGear = (gear: GearType) => {
      currentGear = gear;
      const isBoard = gear === 'snowboard';
      snowboardGroup.visible = isBoard;
      skisGroup.visible = !isBoard;
      poleL.visible = !isBoard;
      poleR.visible = !isBoard;
      // Snowboard sideways stance vs Ski forward stance
      pelvis.rotation.y = isBoard ? 0.58 : 0;
      legL.position.set(isBoard ? -0.1 : -0.15, 0, isBoard ? -0.2 : 0);
      legR.position.set(isBoard ? 0.1 : 0.15, 0, isBoard ? 0.2 : 0);
    };

    const applySkin = (skin: RiderSkin) => {
      jacketMat.color.setHex(skin.jacketHex);
      accentMat.color.setHex(skin.accentHex);
      pantsMat.color.setHex(skin.pantsHex);
      boardMat.color.setHex(skin.boardHex);
    };

    const updatePose = (snap: RiderSnapshot, dt: number) => {
      const k = Math.min(1, dt * 14);
      const isBoard = currentGear === 'snowboard';

      // Root world placement & downhill heading
      root.position.set(snap.x, snap.y, snap.z);
      root.rotation.set(0, -snap.heading, 0);

      // Apply pitch, carve roll, air spins/flips, or grind boardslide yaw
      let targetSpin = snap.airSpinYaw;
      let targetFlip = snap.airFlipPitch;
      let targetRoll = snap.roll;
      let targetPitch = snap.pitch;

      if (snap.state === 'grinding') {
        targetSpin = isBoard ? 1.18 : 0.35; // Stylish boardslide / 50-50 stance
      }

      bodyPivot.rotation.order = 'YXZ';
      bodyPivot.rotation.y = targetSpin;
      bodyPivot.rotation.x = targetPitch + targetFlip;
      bodyPivot.rotation.z = targetRoll;

      // Crouch compression (ollie charge + landing absorb + tuck + grab knees up)
      const grabTuck = snap.activeGrab !== 'none' ? 0.26 : 0;
      const crouch = Math.min(0.42, snap.crouchCharge * 0.28 + snap.landCompress * 0.24 + snap.tuckAmount * 0.18 + grabTuck);
      pelvis.position.y += (0.84 - crouch - pelvis.position.y) * k;

      // Torso lean & grab animations
      let torsoX = -0.14 - snap.tuckAmount * 0.65 - snap.crouchCharge * 0.35;
      let torsoZ = -snap.carveLean * 0.28;
      let armLX = -0.15;
      let armLZ = 0.25 + Math.abs(snap.carveLean) * 0.45;
      let armRX = -0.15;
      let armRZ = -0.25 - Math.abs(snap.carveLean) * 0.45;
      let headX = snap.tuckAmount * 0.42;

      if (snap.state === 'grinding') {
        // Wide balancing arms on rail!
        armLZ = 1.15 + snap.railBalance * 0.45;
        armRZ = -1.15 + snap.railBalance * 0.45;
        torsoZ = -snap.railBalance * 0.4;
      } else if (snap.state === 'airborne' && snap.activeGrab !== 'none') {
        torsoX = -0.78;
        if (snap.activeGrab === 'indy' || snap.activeGrab === 'mute') {
          armRX = -1.25;
          armRZ = 0.28;
          armLZ = 1.05;
        } else if (snap.activeGrab === 'method') {
          torsoZ = 0.45;
          armLX = -1.15;
          armRZ = -1.15;
        } else {
          // Tail / Japan grab
          torsoX = -0.58;
          torsoZ = -0.35;
          armRX = -1.1;
          armRZ = -0.45;
          armLZ = 1.1;
        }
      } else if (snap.state === 'wipeout') {
        armLZ = 1.4;
        armRZ = -1.4;
        torsoX = -0.55;
      }

      torso.rotation.x += (torsoX - torso.rotation.x) * k;
      torso.rotation.z += (torsoZ - torso.rotation.z) * k;
      head.rotation.x += (headX - head.rotation.x) * k;
      armL.rotation.x += (armLX - armL.rotation.x) * k;
      armL.rotation.z += (armLZ - armL.rotation.z) * k;
      armR.rotation.x += (armRX - armR.rotation.x) * k;
      armR.rotation.z += (armRZ - armR.rotation.z) * k;

      // Knee bend visual scale when crouching / grabbing
      const legScaleY = Math.max(0.62, 1.0 - crouch * 0.82);
      legL.scale.y += (legScaleY - legL.scale.y) * k;
      legR.scale.y += (legScaleY - legR.scale.y) * k;
    };

    setGear('snowboard');

    return {
      root,
      bodyPivot,
      pelvis,
      torso,
      head,
      armL,
      armR,
      legL,
      legR,
      snowboardGroup,
      skisGroup,
      polesGroup,
      jacketMat,
      accentMat,
      pantsMat,
      boardMat,
      setGear,
      applySkin,
      updatePose
    };
  }

  /* ==================== Procedural Low-Poly Fallbacks ==================== */

  private buildProceduralPine(): PropTemplate {
    const parts: THREE.BufferGeometry[] = [];
    const trunk = new THREE.CylinderGeometry(0.16, 0.34, 2.6, 7);
    trunk.translate(0, 1.3, 0);
    parts.push(colorizeGeo(trunk, 0x5c3c28));

    const tiers = [
      [2.4, 2.25, 2.5],
      [4.1, 1.8, 2.2],
      [5.6, 1.35, 1.9],
      [6.9, 0.85, 1.6]
    ] as const;

    for (const [y, r, h] of tiers) {
      const foliage = new THREE.ConeGeometry(r, h, 8);
      foliage.translate(0, y, 0);
      parts.push(colorizeGeo(foliage, 0x164a35));

      const cap = new THREE.ConeGeometry(r * 0.84, h * 0.42, 8);
      cap.translate(0, y + h * 0.3, 0);
      parts.push(colorizeGeo(cap, 0xf0f8ff));
    }

    const merged = mergeGeometries(parts, false)!;
    return {
      geometry: merged,
      material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, flatShading: true })
    };
  }

  private buildProceduralBoulder(): PropTemplate {
    const rock = new THREE.IcosahedronGeometry(1.45, 1);
    const pos = rock.attributes.position!;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const n = 0.85 + 0.28 * Math.abs(Math.sin(x * 3.1 + z * 2.7));
      pos.setXYZ(i, x * 1.2 * n, Math.max(-0.2, y * 0.78 * n + 0.65), z * 1.05 * n);
    }
    rock.computeVertexNormals();
    const nonIdx = rock.index ? rock.toNonIndexed() : rock.clone();
    const nAttr = nonIdx.attributes.normal!;
    const pAttr = nonIdx.attributes.position!;
    const colors = new Float32Array(pAttr.count * 3);
    const rockCol = new THREE.Color(0x4b596b);
    const snowCol = new THREE.Color(0xeef7ff);
    for (let i = 0; i < pAttr.count; i++) {
      const isSnow = nAttr.getY(i) > 0.56 && pAttr.getY(i) > 0.65;
      const c = isSnow ? snowCol : rockCol;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return {
      geometry: nonIdx,
      material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, flatShading: true })
    };
  }

  private buildProceduralSlalomGate(): PropTemplate {
    const parts: THREE.BufferGeometry[] = [];
    for (const sx of [-0.38, 0.38]) {
      const pole = new THREE.CylinderGeometry(0.045, 0.048, 2.3, 6);
      pole.translate(sx, 1.15, 0);
      parts.push(colorizeGeo(pole, 0xff2e4c));
    }
    const banner = new THREE.BoxGeometry(0.76, 0.72, 0.04);
    banner.translate(0, 1.82, 0);
    parts.push(colorizeGeo(banner, 0xffffff));

    const merged = mergeGeometries(parts, false)!;
    return {
      geometry: merged,
      material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, flatShading: true })
    };
  }

  private buildProceduralFencePost(): PropTemplate {
    const parts: THREE.BufferGeometry[] = [];
    const post = new THREE.CylinderGeometry(0.06, 0.075, 1.65, 6);
    post.translate(0, 0.82, 0);
    parts.push(colorizeGeo(post, 0xff6b1a));

    const cap = new THREE.CylinderGeometry(0.072, 0.072, 0.24, 6);
    cap.translate(0, 1.48, 0);
    parts.push(colorizeGeo(cap, 0x00e5ff));

    const merged = mergeGeometries(parts, false)!;
    return {
      geometry: merged,
      material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, flatShading: true })
    };
  }

  private buildProceduralKicker(): THREE.Group {
    const group = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(-5.6, 0);
    shape.quadraticCurveTo(1.2, 0.3, 5.6, 3.2);
    shape.lineTo(5.6, 0);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: 7.2, bevelEnabled: false, curveSegments: 8 });
    geo.translate(0, 0, -3.6);
    // Rotate so ramp launches along -Z
    geo.rotateY(Math.PI * 0.5);
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xecf6ff, roughness: 0.82, flatShading: true });
    group.add(new THREE.Mesh(geo, snowMat));

    const lipMat = new THREE.MeshStandardMaterial({
      color: 0xff6b1a,
      emissive: 0x331200,
      roughness: 0.35,
      flatShading: true
    });
    const lip = new THREE.Mesh(new THREE.BoxGeometry(7.25, 0.22, 0.72), lipMat);
    lip.position.set(0, 3.16, -5.25);
    group.add(lip);

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x003344, roughness: 0.3 });
    for (const sx of [-3.7, 3.7]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.9, 7), poleMat);
      p.position.set(sx, 3.85, -5.1);
      group.add(p);
    }
    return group;
  }

  private buildProceduralTabletop(): THREE.Group {
    const group = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(-9.5, 0);
    shape.lineTo(-3.2, 2.6);
    shape.lineTo(3.2, 2.6);
    shape.lineTo(9.5, 0);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: 7.6, bevelEnabled: false });
    geo.translate(0, 0, -3.8);
    geo.rotateY(Math.PI * 0.5);
    group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xeaf5ff, roughness: 0.84, flatShading: true })));

    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x003244, roughness: 0.35 });
    const lip = new THREE.Mesh(new THREE.BoxGeometry(7.65, 0.16, 0.65), stripeMat);
    lip.position.set(0, 2.62, -3.2);
    group.add(lip);
    return group;
  }

  private buildProceduralRail(): THREE.Group {
    const group = new THREE.Group();
    const barMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x004455,
      roughness: 0.22,
      metalness: 0.72
    });
    const postMat = new THREE.MeshStandardMaterial({ color: 0xff6b1a, roughness: 0.42 });

    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 17.5, 10), barMat);
    bar.rotation.x = Math.PI * 0.5;
    bar.position.y = 1.08;
    group.add(bar);

    for (const sz of [-7.0, -3.5, 0, 3.5, 7.0]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 1.08, 7), postMat);
      post.position.set(0, 0.54, sz);
      group.add(post);
    }
    return group;
  }

  private buildProceduralFunbox(): THREE.Group {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.96, 16.5),
      new THREE.MeshStandardMaterial({ color: 0x1d2633, roughness: 0.6, flatShading: true })
    );
    body.position.y = 0.48;
    group.add(body);

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.08, 16.3),
      new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        emissive: 0x004659,
        roughness: 0.25,
        metalness: 0.35
      })
    );
    deck.position.y = 0.99;
    group.add(deck);
    return group;
  }

  private buildProceduralFinishArch(): THREE.Group {
    const group = new THREE.Group();
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xff6b1a, emissive: 0x331000, roughness: 0.4 });
    const cyanMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x003c4d, roughness: 0.3 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x18212d, roughness: 0.5 });

    for (const sx of [-8.2, 8.2]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.0, 7.6, 1.0), orangeMat);
      col.position.set(sx, 3.8, 0);
      group.add(col);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(17.6, 1.5, 1.15), darkMat);
    header.position.set(0, 7.8, 0);
    group.add(header);

    const banner = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.95, 1.22), cyanMat);
    banner.position.set(0, 7.8, 0);
    group.add(banner);
    return group;
  }
}
