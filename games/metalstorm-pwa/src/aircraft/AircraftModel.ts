import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { AircraftRig, Team } from '../types/game';

/**
 * Loads `/models/fighter.glb` (with Draco support) once and caches the prototype.
 * Automatically falls back to a procedural low-poly F-16/F-22 stealth fighter
 * with the exact same standardized hierarchy, hinge-aligned pivots, and functional Empties
 * if `fighter.glb` has not been exported from Blender yet.
 */
export class AircraftModelFactory {
  private glbTemplate: THREE.Group | null = null;
  private initialized = false;

  public async init(modelUrl = './models/fighter.glb'): Promise<'glb' | 'procedural'> {
    if (this.initialized) return this.glbTemplate ? 'glb' : 'procedural';
    this.initialized = true;

    try {
      const headResp = await fetch(modelUrl, { method: 'HEAD' });
      if (!headResp.ok) {
        return 'procedural';
      }

      const loader = new GLTFLoader();
      const draco = new DRACOLoader();
      draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
      loader.setDRACOLoader(draco);

      const gltf = await loader.loadAsync(modelUrl);
      this.glbTemplate = gltf.scene;
      draco.dispose();
      return 'glb';
    } catch {
      this.glbTemplate = null;
      return 'procedural';
    }
  }

  public createRig(team: Team, isPlayer: boolean): AircraftRig {
    const root = this.glbTemplate
      ? this.cloneFromGlb(this.glbTemplate, team, isPlayer)
      : this.buildProceduralFighter(team, isPlayer);

    const findOrMakeEmpty = (name: string, fallbackPos: [number, number, number]): THREE.Object3D => {
      const found = root.getObjectByName(name);
      if (found) return found;
      const empty = new THREE.Object3D();
      empty.name = name;
      empty.position.set(fallbackPos[0], fallbackPos[1], fallbackPos[2]);
      root.add(empty);
      return empty;
    };

    const exhaust01 = findOrMakeEmpty('Exhaust_01', [0, 0, 7.25]);
    const wingtipL = findOrMakeEmpty('Wingtip_L', [-5.25, 0.04, 2.5]);
    const wingtipR = findOrMakeEmpty('Wingtip_R', [5.25, 0.04, 2.5]);
    const cannonMuzzle = findOrMakeEmpty('Cannon_Muzzle', [-0.82, 0.14, -3.2]);

    const hardpoints = [
      findOrMakeEmpty('Hardpoint_01', [-3.35, -0.22, 1.35]),
      findOrMakeEmpty('Hardpoint_02', [3.35, -0.22, 1.35]),
      findOrMakeEmpty('Hardpoint_03', [-1.85, -0.34, 0.85]),
      findOrMakeEmpty('Hardpoint_04', [1.85, -0.34, 0.85])
    ];

    // Attach procedural animated afterburner plasma cones to Exhaust_01
    const outerConeGeom = new THREE.ConeGeometry(0.46, 3.8, 10, 1, true);
    outerConeGeom.rotateX(Math.PI / 2);
    outerConeGeom.translate(0, 0, 1.9);
    const outerConeMat = new THREE.MeshBasicMaterial({
      color: 0xff6b1a,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const afterburnerOuter = new THREE.Mesh(outerConeGeom, outerConeMat);

    const innerConeGeom = new THREE.ConeGeometry(0.26, 2.5, 8, 1, true);
    innerConeGeom.rotateX(Math.PI / 2);
    innerConeGeom.translate(0, 0, 1.25);
    const innerConeMat = new THREE.MeshBasicMaterial({
      color: 0x7ae8ff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const afterburnerInner = new THREE.Mesh(innerConeGeom, innerConeMat);

    exhaust01.add(afterburnerOuter, afterburnerInner);

    // Attach lightweight visual air-to-air missiles under each hardpoint
    const missileGeom = new THREE.CylinderGeometry(0.08, 0.09, 2.1, 6);
    missileGeom.rotateX(Math.PI / 2);
    const missileMat = new THREE.MeshLambertMaterial({ color: 0xe6edf5 });
    const hardpointMissiles: THREE.Mesh[] = [];
    for (let i = 0; i < hardpoints.length; i++) {
      const m = new THREE.Mesh(missileGeom, missileMat);
      m.position.set(0, -0.1, 0);
      hardpoints[i].add(m);
      hardpointMissiles.push(m);
    }

    return {
      root,
      fuselage: root.getObjectByName('Fuselage_Main') ?? null,
      canopy: root.getObjectByName('Canopy_Glass') ?? null,
      aileronL: root.getObjectByName('Aileron_L') ?? null,
      aileronR: root.getObjectByName('Aileron_R') ?? null,
      elevatorL: root.getObjectByName('Elevator_L') ?? null,
      elevatorR: root.getObjectByName('Elevator_R') ?? null,
      rudderMain: root.getObjectByName('Rudder_Main') ?? null,
      rudderL: root.getObjectByName('Rudder_L') ?? null,
      rudderR: root.getObjectByName('Rudder_R') ?? null,
      exhaust01,
      wingtipL,
      wingtipR,
      cannonMuzzle,
      hardpoints,
      afterburnerOuter,
      afterburnerInner,
      hardpointMissiles
    };
  }

  private cloneFromGlb(template: THREE.Group, team: Team, isPlayer: boolean): THREE.Group {
    const clone = template.clone(true);
    const accent = isPlayer ? 0x00e5ff : team === 'blue' ? 0x3b82f6 : 0xff4057;
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        if (mesh.name !== 'Canopy_Glass' && mesh.material) {
          const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
          mat.emissive = new THREE.Color(accent);
          mat.emissiveIntensity = 0.06;
          mesh.material = mat;
        }
      }
    });
    return clone;
  }

  /**
   * Procedural fallback fighter (nose aligned to -Z, wings along ±X, up along +Y).
   * Matches the Blender script hierarchy & hinge pivots 1:1.
   */
  private buildProceduralFighter(team: Team, isPlayer: boolean): THREE.Group {
    const root = new THREE.Group();
    root.name = 'Fighter_Root';

    const hullColor = isPlayer ? 0x627385 : team === 'blue' ? 0x4f6d8a : 0x5d4a4e;
    const stripeColor = isPlayer ? 0x00e5ff : team === 'blue' ? 0x38bdf8 : 0xff3b5c;

    const airframeMat = new THREE.MeshStandardMaterial({
      color: hullColor,
      roughness: 0.42,
      metalness: 0.35,
      flatShading: true
    });

    const accentMat = new THREE.MeshStandardMaterial({
      color: stripeColor,
      emissive: stripeColor,
      emissiveIntensity: 0.18,
      roughness: 0.35,
      metalness: 0.25
    });

    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x222830,
      roughness: 0.5,
      metalness: 0.7
    });

    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x1e5c78,
      emissive: 0x062030,
      roughness: 0.08,
      metalness: 0.9,
      transparent: true,
      opacity: 0.88
    });

    // Fuselage_Main group
    const fuselage = new THREE.Group();
    fuselage.name = 'Fuselage_Main';
    root.add(fuselage);

    // Nose cone pointing toward -Z
    const noseGeom = new THREE.ConeGeometry(0.74, 4.2, 6);
    noseGeom.rotateX(-Math.PI / 2);
    const nose = new THREE.Mesh(noseGeom, airframeMat);
    nose.position.set(0, 0.02, -5.2);
    fuselage.add(nose);

    // Center stealth fuselage body
    const bodyGeom = new THREE.BoxGeometry(1.9, 0.82, 8.2);
    const body = new THREE.Mesh(bodyGeom, airframeMat);
    body.position.set(0, 0.02, 0.8);
    fuselage.add(body);

    // Twin side air intakes
    const intakeGeom = new THREE.BoxGeometry(0.62, 0.56, 3.2);
    for (const side of [-1, 1]) {
      const intake = new THREE.Mesh(intakeGeom, darkMetalMat);
      intake.position.set(side * 1.12, -0.06, -1.2);
      fuselage.add(intake);
    }

    // Swept main wings (left & right)
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0.95, -1.7);
    wingShape.lineTo(5.25, 1.85);
    wingShape.lineTo(5.25, 2.55);
    wingShape.lineTo(0.95, 2.65);
    wingShape.closePath();

    const wingExtrude = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.14,
      bevelEnabled: false
    });
    wingExtrude.rotateX(Math.PI / 2);

    const wingR = new THREE.Mesh(wingExtrude, airframeMat);
    wingR.position.set(0, 0.08, 0);
    const wingL = wingR.clone();
    wingL.scale.x = -1;
    fuselage.add(wingR, wingL);

    // Team livery tactical stripes on wings
    const stripeGeom = new THREE.BoxGeometry(1.1, 0.17, 0.45);
    for (const side of [-1, 1]) {
      const stripe = new THREE.Mesh(stripeGeom, accentMat);
      stripe.position.set(side * 3.1, 0.02, 1.35);
      stripe.rotation.y = side * -0.45;
      fuselage.add(stripe);
    }

    // Twin canted vertical stabilizer bases
    const finGeom = new THREE.BoxGeometry(0.11, 2.15, 2.1);
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(finGeom, airframeMat);
      fin.position.set(side * 1.15, 1.05, 4.4);
      fin.rotation.z = side * -0.26;
      fuselage.add(fin);

      const finTip = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.3, 1.5), accentMat);
      finTip.position.set(side * 1.42, 2.02, 4.55);
      finTip.rotation.z = side * -0.26;
      fuselage.add(finTip);
    }

    // Engine exhaust nozzle ring
    const nozzleGeom = new THREE.CylinderGeometry(0.56, 0.68, 1.25, 10);
    nozzleGeom.rotateX(Math.PI / 2);
    const nozzle = new THREE.Mesh(nozzleGeom, darkMetalMat);
    nozzle.position.set(0, 0, 5.55);
    fuselage.add(nozzle);

    // Canopy_Glass (separate mesh for specular tint)
    const canopyGeom = new THREE.SphereGeometry(0.62, 10, 8);
    canopyGeom.scale(0.88, 0.72, 2.65);
    const canopy = new THREE.Mesh(canopyGeom, canopyMat);
    canopy.name = 'Canopy_Glass';
    canopy.position.set(0, 0.54, -2.15);
    root.add(canopy);

    // Hinged Control Surfaces (origins precisely on leading-edge hinge line!)
    const makeControlSurface = (
      name: string,
      w: number,
      h: number,
      d: number,
      pivot: [number, number, number],
      offset: [number, number, number]
    ): THREE.Group => {
      const g = new THREE.Group();
      g.name = name;
      g.position.set(pivot[0], pivot[1], pivot[2]);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), airframeMat);
      mesh.position.set(offset[0], offset[1], offset[2]);
      g.add(mesh);
      root.add(g);
      return g;
    };

    // Ailerons (trailing edge of main wings)
    makeControlSurface('Aileron_L', 2.25, 0.08, 0.58, [-3.25, 0.02, 2.62], [0, 0, 0.29]);
    makeControlSurface('Aileron_R', 2.25, 0.08, 0.58, [3.25, 0.02, 2.62], [0, 0, 0.29]);

    // Elevators / All-moving horizontal stabilators
    makeControlSurface('Elevator_L', 2.15, 0.1, 1.35, [-1.95, 0.0, 4.95], [0, 0, 0.35]);
    makeControlSurface('Elevator_R', 2.15, 0.1, 1.35, [1.95, 0.0, 4.95], [0, 0, 0.35]);

    // Twin Rudders
    makeControlSurface('Rudder_L', 0.09, 1.8, 0.65, [-1.25, 1.15, 5.42], [0, 0, 0.32]);
    makeControlSurface('Rudder_R', 0.09, 1.8, 0.65, [1.25, 1.15, 5.42], [0, 0, 0.32]);

    // Functional attachment Empties
    const addEmpty = (name: string, pos: [number, number, number]) => {
      const e = new THREE.Object3D();
      e.name = name;
      e.position.set(pos[0], pos[1], pos[2]);
      root.add(e);
    };

    addEmpty('Exhaust_01', [0, 0, 6.2]);
    addEmpty('Wingtip_L', [-5.25, 0.04, 2.45]);
    addEmpty('Wingtip_R', [5.25, 0.04, 2.45]);
    addEmpty('Cannon_Muzzle', [-0.82, 0.12, -3.2]);
    addEmpty('Hardpoint_01', [-3.3, -0.18, 1.4]);
    addEmpty('Hardpoint_02', [3.3, -0.18, 1.4]);
    addEmpty('Hardpoint_03', [-1.8, -0.28, 0.9]);
    addEmpty('Hardpoint_04', [1.8, -0.28, 0.9]);

    return root;
  }
}

/**
 * Synchronizes Blender/procedural control surfaces, afterburner plume, and pylon ordnance
 * with real-time flight inputs.
 */
export function updateAircraftRigVisuals(
  rig: AircraftRig,
  dt: number,
  elapsed: number,
  throttle: number,
  afterburner: boolean,
  pitchInput: number,
  rollInput: number,
  yawInput: number,
  missileAmmo: number
): void {
  const lerpRate = Math.min(1, dt * 14);
  const maxDeflect = 0.44; // ~25 degrees

  const targetAileronL = THREE.MathUtils.clamp(-rollInput * maxDeflect, -maxDeflect, maxDeflect);
  const targetAileronR = -targetAileronL;
  const targetElevator = THREE.MathUtils.clamp(pitchInput * maxDeflect, -maxDeflect, maxDeflect);
  const targetRudder = THREE.MathUtils.clamp(yawInput * 0.38, -0.38, 0.38);

  if (rig.aileronL) rig.aileronL.rotation.x = THREE.MathUtils.lerp(rig.aileronL.rotation.x, targetAileronL, lerpRate);
  if (rig.aileronR) rig.aileronR.rotation.x = THREE.MathUtils.lerp(rig.aileronR.rotation.x, targetAileronR, lerpRate);
  if (rig.elevatorL) rig.elevatorL.rotation.x = THREE.MathUtils.lerp(rig.elevatorL.rotation.x, targetElevator, lerpRate);
  if (rig.elevatorR) rig.elevatorR.rotation.x = THREE.MathUtils.lerp(rig.elevatorR.rotation.x, targetElevator, lerpRate);
  if (rig.rudderMain) rig.rudderMain.rotation.y = THREE.MathUtils.lerp(rig.rudderMain.rotation.y, targetRudder, lerpRate);
  if (rig.rudderL) rig.rudderL.rotation.y = THREE.MathUtils.lerp(rig.rudderL.rotation.y, targetRudder, lerpRate);
  if (rig.rudderR) rig.rudderR.rotation.y = THREE.MathUtils.lerp(rig.rudderR.rotation.y, targetRudder, lerpRate);

  // Animated procedural afterburner flame cone
  const flicker = 0.9 + Math.sin(elapsed * 55) * 0.1;
  const baseScale = afterburner ? 1.45 * flicker : Math.max(0.28, throttle * 0.72) * flicker;
  rig.afterburnerOuter.scale.set(afterburner ? 1.15 : 0.78, afterburner ? 1.15 : 0.78, baseScale);
  rig.afterburnerInner.scale.set(afterburner ? 1.05 : 0.65, afterburner ? 1.05 : 0.65, baseScale * 0.92);
  (rig.afterburnerOuter.material as THREE.MeshBasicMaterial).opacity = afterburner ? 0.85 : 0.42;

  // Toggle visual missiles mounted on Hardpoint_01..04
  for (let i = 0; i < rig.hardpointMissiles.length; i++) {
    rig.hardpointMissiles[i].visible = i < missileAmmo;
  }
}
