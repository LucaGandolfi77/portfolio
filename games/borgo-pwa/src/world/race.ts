import * as THREE from 'three';
import { ghostAt, type Sample } from '../game/life';
import { flightHeight, currentCheckpoint, RACE_START, type RaceState } from '../game/race';

export interface RaceVisual {
  update(time: number, race: RaceState, path?: Sample[]): void;
}

/**
 * 3D markers for the "Giro del Centro" timed circuit: a subtle bronze &
 * gold starting post in Piazza Garibaldi plus a glowing ring + column on
 * the active checkpoint while a lap is running.
 */
export function createRaceVisual(scene: THREE.Scene, camera: THREE.Camera): RaceVisual {
  const startGroup = new THREE.Group();
  startGroup.position.set(RACE_START.x, 0, RACE_START.z);

  const postMat = new THREE.MeshStandardMaterial({ color: 0x4b3d2f, roughness: 0.75, metalness: 0.25 });
  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0xd9a441,
    emissive: 0x5c3e08,
    emissiveIntensity: 0.35,
    roughness: 0.45,
    metalness: 0.35
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.18, 14), postMat);
  base.position.y = 0.09;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.9, 10), postMat);
  pole.position.y = 1.45;
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.07), bannerMat);
  flag.position.set(0.48, 2.55, 0);
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), bannerMat);
  finial.position.y = 3.05;
  const startRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.45, 28),
    new THREE.MeshBasicMaterial({
      color: 0xe6b44d,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  startRing.rotation.x = -Math.PI / 2;
  startRing.position.y = 0.07;

  startGroup.add(base, pole, flag, finial, startRing);
  scene.add(startGroup);

  /* Active checkpoint gate ring + vertical sky beacon */
  const cpGroup = new THREE.Group();
  cpGroup.visible = false;
  const cpTorus = new THREE.Mesh(
    new THREE.TorusGeometry(3.4, 0.18, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd269, toneMapped: false })
  );
  cpTorus.rotation.x = Math.PI / 2;
  cpTorus.position.y = 0.22;
  const cpBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 3.2, 16, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffc857,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  cpBeam.position.y = 8;
  cpGroup.add(cpTorus, cpBeam);
  scene.add(cpGroup);
  const ghost = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.36, 1, 4, 8),
    new THREE.MeshBasicMaterial({ color: 0x98f1ff, transparent: true, opacity: 0.5, depthWrite: false })
  );
  ghost.visible = false;
  scene.add(ghost);

  return {
    update(time: number, race: RaceState, path?: Sample[]): void {
      finial.rotation.y = time * 1.4;
      flag.rotation.y = Math.sin(time * 2.2) * 0.18;
      startGroup.visible = !race.active;

      const previous = path && race.active ? ghostAt(path, race.elapsed) : null;
      ghost.visible = !!previous;
      if (previous) ghost.position.set(previous.x, previous.y + 0.9, previous.z);
      const target = currentCheckpoint(race);
      if (!target) {
        cpGroup.visible = false;
        return;
      }
      cpGroup.visible = true;
      const fly = race.category === 'fly';
      cpGroup.position.set(target.x, fly ? flightHeight(race.index) : 0, target.z);
      cpBeam.visible = !fly;
      cpTorus.rotation.x = fly ? 0 : Math.PI / 2;
      if (fly) cpGroup.lookAt(camera.position);
      else cpGroup.rotation.set(0, 0, 0);
      const pulse = 1 + Math.sin(time * 4.2) * 0.06;
      cpTorus.scale.setScalar(pulse);
      cpBeam.rotation.y = time * 0.8;
    }
  };
}
