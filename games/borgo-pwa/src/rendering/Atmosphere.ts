import * as THREE from 'three';
import type { World } from '../world/world';
import type { VehicleActor } from '../world/vehicles';
import type { InteriorSpec } from '../data/interiors';
import type { GameState } from '../core/GameState';
import { localTime, nightAt } from '../simulation/Seasons';
import { piazza } from './Piazza';
import { rainEffects } from './Rain';

// Soft radial falloff, shared by low mist and condensed breath. No canvas or image download.
function hazeTexture() {
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 4096; i++) {
    const x = ((i % 64) - 31.5) / 32,
      y = (Math.floor(i / 64) - 31.5) / 32;
    const a = Math.max(0, 1 - x * x - y * y) ** 2;
    pixels.set(
      [255, 255, 255, Math.round(a * (204 + 35 * Math.sin(x * 11 + y * 3) * Math.cos(y * 7)))],
      4 * i
    );
  }
  const texture = new THREE.DataTexture(pixels, 64, 64);
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
export function atmosphere(scene: THREE.Scene, world: World, cat: THREE.Mesh) {
  const root = new THREE.Group();
  scene.add(root);
  const square = piazza(root),
    rain = rainEffects(scene, world);
  const haze = hazeTexture();
  const mist = new THREE.SpriteMaterial({ map: haze, depthWrite: false, transparent: true });
  const banks = Array.from({ length: 10 }, (_, i) => {
    const sprite = new THREE.Sprite(mist);
    sprite.scale.set(30 + 5 * (i % 4), 4 + (i % 3), 1);
    root.add(sprite);
    return sprite;
  });
  const vapor = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: haze, depthWrite: false, transparent: true })
  );
  const moths = new THREE.Points(
    new THREE.BufferGeometry(),
    new THREE.PointsMaterial({ color: 0xffe6a8, size: 0.054, toneMapped: false })
  );
  const swarm = new THREE.BufferAttribute(new Float32Array(world.lamps.length * 12), 3);
  moths.geometry.setAttribute('position', swarm);
  moths.frustumCulled = false;
  const marks = new THREE.InstancedMesh(
    new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x8491a4, transparent: true, opacity: 0.6, depthWrite: false }),
    40
  );
  const pose = new THREE.Object3D();
  const last = new THREE.Vector3(Infinity, 0, Infinity);
  let cursor = 0;
  marks.count = 0;
  marks.frustumCulled = false;
  cat.scale.setScalar(0.87);
  root.add(moths, marks, vapor, cat);
  const lantern = world.lighting.lanterns[0],
    origin = lantern.position.clone();
  let previous: GameState | undefined;
  return (
    state: GameState,
    p: THREE.Vector3,
    facing: number,
    time: number,
    dusk: number,
    room: InteriorSpec | null,
    outside: boolean,
    walking: boolean,
    car: VehicleActor | null
  ) => {
    const c = localTime(state),
      night = nightAt(c.hour),
      eco = state.life.quality === 'eco',
      animate = !state.settings.reducedMotion;
    if (previous !== state || !c.snow) {
      marks.count = cursor = 0;
      last.set(Infinity, 0, Infinity);
      previous = state;
    }
    world.climate.set(animate ? time : 0, +c.rain, +c.snow, +(animate && !eco));
    // Reuse a distant street light while the camera is inside a café.
    if (room?.isBar && !outside && (c.season === 2 || c.season === 3 || night)) {
      lantern.position.set(room.room.x, 3.35, room.room.z - 1.6);
      lantern.intensity = 18;
    } else {
      lantern.position.copy(origin);
      lantern.intensity = 34 * dusk;
    }
    rain(p, time, c.rain, c.season === 2, dusk, eco, animate, room, car, outside);
    root.visible = outside;
    if (!outside) return;
    square(p, animate ? time : 0, state.life.keepsakes, c.season, c.rain, c.hour, eco);
    const detail = animate && !eco;
    moths.visible = detail && night && !c.rain && !c.snow;
    if (moths.visible) {
      let n = 0;
      for (const light of world.lamps) {
        if (Math.hypot(p.x - light.x, p.z - light.z) > 36) continue;
        for (let j = 0; j < 4; j++) {
          const a = time * (2.3 + j * 0.47) + j * 2.7 + light.x;
          swarm.setXYZ(
            n++,
            light.x + 0.37 * Math.sin(a),
            2.42 + 0.21 * Math.cos(a * 1.6),
            light.z + 0.42 * Math.cos(a)
          );
        }
      }
      swarm.needsUpdate = true;
      moths.geometry.setDrawRange(0, n);
    }
    const fog = c.fog || (c.season === 2 && !c.rain && !c.snow);
    mist.color.setHex(night ? 0x8798ba : 0xd9d8cd);
    mist.opacity = c.mist >= 1 ? 0.52 : c.fog ? 0.38 : 0.145;
    banks.forEach((v, i) => {
      v.visible = fog && (!eco || c.mist >= 1);
      if (!v.visible) return;
      const drift = animate ? time * 0.33 : 0;
      const x = ((i * 27 + drift - p.x + 50000) % 80) - 40;
      const z = ((i * 39 - p.z + 50000) % 80) - 40;
      v.position.set(p.x + x, 1 + (i % 3) * 0.45, p.z + z);
      v.visible = x * x + z * z > 49;
    });
    const cycle = time % 3.1;
    vapor.visible =
      walking && !state.life.firstPerson && animate && (c.snow || c.season === 3) && cycle < 1.6;
    if (vapor.visible) {
      const d = 0.27 + cycle * 0.36;
      vapor.position.set(
        p.x + Math.sin(facing) * d,
        p.y + 1.57 + cycle * 0.18,
        p.z + Math.cos(facing) * d
      );
      vapor.scale.setScalar(0.18 + cycle * 0.51);
      vapor.material.opacity = 0.61 * Math.sin((cycle * Math.PI) / 1.6);
    }
    marks.visible = c.snow;
    if (c.snow && walking && p.y < 0.08 && p.distanceToSquared(last) > 0.23) {
      const side = cursor % 2 ? 0.103 : -0.103;
      pose.position.set(p.x + Math.cos(facing) * side, 0.054, p.z - Math.sin(facing) * side);
      pose.rotation.y = facing;
      pose.scale.set(0.071, 1, 0.144);
      pose.updateMatrix();
      const limit = eco ? 12 : 40;
      marks.setMatrixAt(cursor % limit, pose.matrix);
      marks.count = Math.min(++cursor, limit);
      marks.instanceMatrix.needsUpdate = true;
      last.copy(p);
    }
    // The cats cross a tested corridor in Piazza Duomo, in opposite directions.
    const phase = time % 32,
      reverse = phase > 16;
    cat.visible =
      night && animate && !c.rain && phase % 16 < 8 && Math.abs(p.x + 300) < 52 && Math.abs(p.z) < 52;
    if (cat.visible) {
      cat.position.set(
        reverse ? -298.6 : -299.4,
        0.025 * Math.abs(Math.sin(time * 10)),
        (reverse ? -1 : 1) * ((phase % 16) * 1.6 - 5)
      );
      cat.rotation.y = reverse ? Math.PI : 0;
    }
  };
}
