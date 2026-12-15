import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { AIRCRAFT_CATALOG, AIRCRAFT_LIST } from './AircraftCatalog';
import { AircraftId, AircraftRig, Team } from '../types/game';

/**
 * Preloads all 11 Blender-exported Draco GLB aircraft models (Modern Jets,
 * WWII/Cold War Warbirds, Drones, Attack Helicopter, Dirigible, Space Shuttle)
 * using the offline self-hosted Draco decoder in `./draco/`.
 */
export class AircraftModelFactory {
  private readonly templates = new Map<AircraftId, THREE.Group>();
  private loadedCount = 0;
  private initialized = false;

  public async initAll(): Promise<{ loaded: number; total: number }> {
    if (this.initialized) return { loaded: this.loadedCount, total: AIRCRAFT_LIST.length };
    this.initialized = true;

    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('./draco/');
    loader.setDRACOLoader(draco);

    await Promise.all(
      AIRCRAFT_LIST.map(async (spec) => {
        try {
          const gltf = await loader.loadAsync(spec.modelUrl);
          this.templates.set(spec.id, gltf.scene);
          this.loadedCount += 1;
        } catch {
          // Procedural fallback will be used
        }
      })
    );

    draco.dispose();
    return { loaded: this.loadedCount, total: AIRCRAFT_LIST.length };
  }

  public createRig(aircraftId: AircraftId, team: Team, isPlayer: boolean, isBoss = false): AircraftRig {
    const spec = AIRCRAFT_CATALOG[aircraftId];
    const tpl = this.templates.get(aircraftId);
    const root = tpl
      ? this.cloneFromGlb(tpl, team, isPlayer, isBoss)
      : this.buildProceduralFallback(team, isPlayer);

    const findOrMakeEmpty = (name: string, fallbackPos: [number, number, number]): THREE.Object3D => {
      const found = root.getObjectByName(name);
      if (found) return found;
      const empty = new THREE.Object3D();
      empty.name = name;
      empty.position.set(fallbackPos[0], fallbackPos[1], fallbackPos[2]);
      root.add(empty);
      return empty;
    };

    const exhaust01 = findOrMakeEmpty('Exhaust_01', [0, 0, 6.2]);
    const wingtipL = findOrMakeEmpty('Wingtip_L', [-5.25, 0.04, 2.4]);
    const wingtipR = findOrMakeEmpty('Wingtip_R', [5.25, 0.04, 2.4]);
    const cannonMuzzle = findOrMakeEmpty('Cannon_Muzzle', [-0.8, 0.1, -3.2]);

    const hardpoints = [
      findOrMakeEmpty('Hardpoint_01', [-3.2, -0.2, 1.3]),
      findOrMakeEmpty('Hardpoint_02', [3.2, -0.2, 1.3]),
      findOrMakeEmpty('Hardpoint_03', [-1.8, -0.3, 0.8]),
      findOrMakeEmpty('Hardpoint_04', [1.8, -0.3, 0.8])
    ];

    const beaconColor = isBoss ? 0xffbe0b : isPlayer ? 0x39ff88 : team === 'blue' ? 0x00e5ff : 0xff3b5c;
    const beaconMat = new THREE.MeshBasicMaterial({ color: beaconColor });
    const beaconGeom = new THREE.SphereGeometry(0.24, 6, 4);
    wingtipL.add(new THREE.Mesh(beaconGeom, beaconMat));
    wingtipR.add(new THREE.Mesh(beaconGeom, beaconMat));

    const isRocket = spec.propulsion === 'rocket';
    const isJet = spec.propulsion === 'jet' || isRocket;

    const outerConeGeom = new THREE.ConeGeometry(isRocket ? 1.15 : 0.46, isRocket ? 7.5 : 3.8, 10, 1, true);
    outerConeGeom.rotateX(Math.PI / 2);
    outerConeGeom.translate(0, 0, isRocket ? 3.75 : 1.9);
    const outerConeMat = new THREE.MeshBasicMaterial({
      color: isRocket ? 0x38bdf8 : 0xff6b1a,
      transparent: true,
      opacity: isRocket ? 0.88 : 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const afterburnerOuter = new THREE.Mesh(outerConeGeom, outerConeMat);

    const innerConeGeom = new THREE.ConeGeometry(isRocket ? 0.65 : 0.26, isRocket ? 5.2 : 2.5, 8, 1, true);
    innerConeGeom.rotateX(Math.PI / 2);
    innerConeGeom.translate(0, 0, isRocket ? 2.6 : 1.25);
    const innerConeMat = new THREE.MeshBasicMaterial({
      color: isRocket ? 0xffffff : 0x7ae8ff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const afterburnerInner = new THREE.Mesh(innerConeGeom, innerConeMat);

    afterburnerOuter.visible = isJet;
    afterburnerInner.visible = isJet;
    exhaust01.add(afterburnerOuter, afterburnerInner);

    const missileGeom = new THREE.CylinderGeometry(0.08, 0.09, 2.0, 6);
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
      propulsion: spec.propulsion,
      fuselage: root.getObjectByName('Fuselage_Main') ?? null,
      canopy: root.getObjectByName('Canopy_Glass') ?? null,
      aileronL: root.getObjectByName('Aileron_L') ?? null,
      aileronR: root.getObjectByName('Aileron_R') ?? null,
      elevatorL: root.getObjectByName('Elevator_L') ?? null,
      elevatorR: root.getObjectByName('Elevator_R') ?? null,
      rudderMain: root.getObjectByName('Rudder_Main') ?? null,
      rudderL: root.getObjectByName('Rudder_L') ?? null,
      rudderR: root.getObjectByName('Rudder_R') ?? null,
      propeller: root.getObjectByName('Propeller_Main') ?? null,
      propellerR: root.getObjectByName('Propeller_R') ?? null,
      mainRotor: root.getObjectByName('MainRotor_Main') ?? null,
      tailRotor: root.getObjectByName('TailRotor_Main') ?? null,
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

  private cloneFromGlb(template: THREE.Group, team: Team, isPlayer: boolean, isBoss: boolean): THREE.Group {
    const clone = template.clone(true);
    const accent = isBoss ? 0xffbe0b : isPlayer ? 0x00e5ff : team === 'blue' ? 0x3b82f6 : 0xff3b5c;
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        if (
          mesh.name !== 'Canopy_Glass' &&
          mesh.name !== 'Propeller_Main' &&
          mesh.name !== 'Propeller_R' &&
          mesh.name !== 'MainRotor_Main' &&
          mesh.name !== 'TailRotor_Main' &&
          mesh.material
        ) {
          const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
          const customGlow =
            /glow|cyan|sensor|energy|plasma/i.test(mat.name) ||
            (mat.emissive && mat.emissive.r + mat.emissive.g + mat.emissive.b > 0.45);
          if (customGlow) {
            // Preserve authored Blender emissive hull strips, engines and sensors.
            mat.emissiveIntensity = Math.max(mat.emissiveIntensity || 1, 2.2);
            mat.toneMapped = false;
          } else {
            mat.emissive = new THREE.Color(accent);
            mat.emissiveIntensity = isBoss ? 0.14 : 0.04;
          }
          mesh.material = mat;
        }
      }
    });
    return clone;
  }

  private buildProceduralFallback(team: Team, isPlayer: boolean): THREE.Group {
    const root = new THREE.Group();
    root.name = 'Fighter_Root';
    const hullColor = isPlayer ? 0x627385 : team === 'blue' ? 0x4f6d8a : 0x5d4a4e;
    const mat = new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.42, metalness: 0.35, flatShading: true });
    const noseGeom = new THREE.ConeGeometry(0.74, 4.2, 6);
    noseGeom.rotateX(-Math.PI / 2);
    const nose = new THREE.Mesh(noseGeom, mat);
    nose.position.set(0, 0, -5.0);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.82, 8.2), mat);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.16, 2.6), mat);
    wings.position.set(0, 0, 1.2);
    root.add(nose, body, wings);
    return root;
  }
}

/**
 * Synchronizes Blender control surfaces, spinning WWII/Drone/Airship propellers,
 * Helicopter Main + Tail rotors, jet/shuttle plumes, and pylon ordnance.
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
  const maxDeflect = 0.44;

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

  // Spin propellers (Spitfire, Mustang, MQ-9 Reaper, Zeppelin twin props)
  const spinSpeed = afterburner ? 62 : 24 + throttle * 30;
  if (rig.propeller) rig.propeller.rotation.z += dt * spinSpeed;
  if (rig.propellerR) rig.propellerR.rotation.z -= dt * spinSpeed;

  // Spin Helicopter Main Rotor (Y) & Tail Rotor (X)
  if (rig.mainRotor) rig.mainRotor.rotation.y += dt * (afterburner ? 38 : 26 + throttle * 10);
  if (rig.tailRotor) rig.tailRotor.rotation.x += dt * 52;

  // Jet & Space Shuttle rocket plumes
  if (rig.propulsion === 'jet' || rig.propulsion === 'rocket') {
    const flicker = 0.88 + Math.sin(elapsed * 58) * 0.12;
    const baseScale = afterburner ? 1.55 * flicker : Math.max(0.32, throttle * 0.78) * flicker;
    rig.afterburnerOuter.scale.set(afterburner ? 1.2 : 0.8, afterburner ? 1.2 : 0.8, baseScale);
    rig.afterburnerInner.scale.set(afterburner ? 1.08 : 0.68, afterburner ? 1.08 : 0.68, baseScale * 0.92);
    (rig.afterburnerOuter.material as THREE.MeshBasicMaterial).opacity = afterburner ? 0.90 : 0.45;
  }

  for (let i = 0; i < rig.hardpointMissiles.length; i++) {
    rig.hardpointMissiles[i].visible = i < missileAmmo;
  }
}
