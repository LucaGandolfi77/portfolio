import { CatWalk } from '../game/cat';
import * as THREE from 'three';
import { NPCS, TILES } from '../data/town';
import { PHOTO_SPOTS } from '../data/photo';
import { calendar } from '../game/life';
import { bikeTrail } from '../game/stories';
import type { GameState } from '../game/state';
import type { World } from './world';
import { animateWalk, createPerson } from './person';
import { createBike } from './vehicles';
import { GeoBatch, staticMaterial } from './batch';

export function streetLife(scene: THREE.Scene, world: World) {
  const root = new THREE.Group();
  scene.add(root);
  const bike = createBike(0xe32621);
  root.add(bike.group);
  let landmarks: THREE.Object3D | undefined;
  const seeds = [...NPCS, ...PHOTO_SPOTS, ...TILES];
  const people = seeds.flatMap((s, index) => {
    const angle = index * 2.4,
      dx = Math.sin(angle),
      dz = Math.cos(angle);
    // The Blender portico protrudes beyond the cathedral footprint.
    const x = s.id === 'ada' ? -301 : s.x + dz * 3,
      z = s.z - dx * 3;
    for (let i = -6; i <= 6; i++) {
      if (!world.colliders.isFree(x + (dx * i) / 2, z + (dz * i) / 2, 0.44)) return [];
    }
    const rig = createPerson((['citizen1', 'pilgrim', 'citizen2', 'citizen3'] as const)[index % 4]);
    rig.group.visible = false;
    root.add(rig.group);
    return [{ rig, x, z, dx, dz, angle }];
  });
  const drops = new Float32Array(400 * 6);
  for (let n = 0; n < drops.length; n += 6) {
    drops[n] = drops[n + 3] = Math.random() * 34 - 17;
    drops[n + 1] = Math.random() * 16;
    drops[n + 4] = drops[n + 1] - 0.38;
    drops[n + 2] = drops[n + 5] = Math.random() * 34 - 17;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(drops, 3));
  const rain = new THREE.LineSegments(
    geo,
    new THREE.LineBasicMaterial({ color: 0xc2e3ff, transparent: true, opacity: 0.5, depthWrite: false })
  );
  rain.frustumCulled = false;
  root.add(rain);
  const flowers = new GeoBatch();
  for (let k = 0; k < 12; k++) {
    const x = -294 + Math.cos(k * 2.4) * 0.45,
      z = 9 + Math.sin(k * 2.4) * 0.45,
      h = 0.56 + 0.12 * Math.sin(k);
    flowers.box(0.03, h, 0.03, x, h / 2, z, 0x537051);
    flowers.sphere(0.11, x, h, z, [0xffd070, 0xb85c60, 0xe9c1ef][k % 3]);
  }
  flowers.box(0.95, 0.32, 0.95, -294, 0.16, 9, 0xa35436);
  const bouquet = flowers.build(staticMaterial())!;
  root.add(bouquet);
  const cat = new GeoBatch();
  cat.box(0.37, 0.3, 0.62, 0, 0.31, 0, 0xb46032);
  cat.sphere(0.23, 0, 0.55, 0.31, 0xd58447, 1);
  for (const x of [-0.12, 0.12]) {
    cat.cone(0.09, 0.22, 4, x, 0.76, 0.29, 0xa65730);
    cat.sphere(0.03, x, 0.58, 0.49, 0x26301f);
    for (const z of [-0.2, 0.2]) cat.box(0.09, 0.2, 0.1, x, 0.1, z, 0xf5dfbd);
  }
  cat.box(0.09, 0.48, 0.09, 0, 0.55, -0.36, 0xb46032, -0.4);
  const tabby = cat.build(staticMaterial())!;
  tabby.position.set(-297, 0, 7);
  tabby.rotation.y = -1.9;
  root.add(tabby);
  const flakes = new Float32Array(150 * 3);
  for (let n = 0; n < flakes.length; n++) flakes[n] = Math.random() * 22 - 11;
  const particles = new THREE.BufferGeometry();
  particles.setAttribute('position', new THREE.BufferAttribute(flakes, 3));
  const leaves = new THREE.Points(particles, new THREE.PointsMaterial({ color: 0xffffff, size: 0.065 }));
  leaves.frustumCulled = false;
  root.add(leaves);
  const birds = Array.from({ length: 6 }, (_, k) => {
    const b = new GeoBatch();
    b.sphere(0.12, 0, 0.14, 0, 0x747889);
    b.sphere(0.08, 0, 0.26, 0.1, 0x526576);
    b.box(0.06, 0.045, 0.09, 0, 0.25, 0.19, 0xe7a845);
    const mesh = b.build(staticMaterial())!;
    root.add(mesh);
    return { mesh, x: -298 + Math.sin(k * 2.4) * 2, z: 12 + k * 0.55 };
  });
  root.visible = false;
  const companion = new CatWalk();
  const soundOrigin = new THREE.Vector3();
  let attentionUntil = 0;
  function alertPedestrians(time: number, position: THREE.Vector3) {
    soundOrigin.copy(position);
    attentionUntil = time + 1.6;
  }
  function update(
    state: GameState,
    p: THREE.Vector3,
    time: number,
    dt: number,
    outdoors: boolean,
    walking: boolean,
    playing: boolean
  ) {
    root.visible = outdoors;
    const l = state.life,
      c = calendar(state.elapsed, l.offset);
    const eco = l.quality === 'eco';
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.near = outdoors && c.fog ? 12 : 115;
      scene.fog.far = !outdoors
        ? 760
        : c.fog
          ? 215
          : c.rain
            ? 395
            : eco
              ? 440
              : l.quality === 'high'
                ? 940
                : 760;
    }
    landmarks ??= scene.getObjectByName('BlenderLandmarks');
    const range = scene.fog instanceof THREE.Fog ? scene.fog.far : 760;
    for (const obj of landmarks?.children ?? []) {
      const dist = Math.hypot(obj.position.x - p.x, obj.position.z - p.z);
      obj.visible = !outdoors || dist < range + 70;
    }
    for (const chunk of world.cityMeshes) {
      const sphere = chunk.geometry.boundingSphere;
      if (sphere)
        chunk.visible =
          !outdoors || Math.hypot(sphere.center.x - p.x, sphere.center.z - p.z) < range + sphere.radius;
    }
    if (!outdoors || !walking) companion.reset();
    if (!outdoors) return;
    bouquet.visible = state.quests.flowers === 'done';
    bike.group.visible = l.bicycle < 4 && (l.bicycle > 0 || (c.hour >= 17 && c.hour < 20));
    const spot = bikeTrail[l.bicycle];
    if (spot) {
      bike.group.position.set(spot.x, 0, spot.z);
      bike.group.rotation.y = 3.1;
    }
    const moving = companion.step(p, playing ? dt : 0, world.colliders);
    const catPosition = companion.position;
    tabby.visible = companion.following || (!c.rain && c.hour >= 7 && c.hour < 21);
    const bounce = moving && !state.settings.reducedMotion ? Math.abs(Math.sin(time * 13)) * 0.06 : 0;
    tabby.position.set(catPosition.x, bounce, catPosition.z);
    tabby.rotation.z = state.settings.reducedMotion ? 0 : Math.sin(companion.affection * 5) * 0.13;
    if (tabby.visible && Math.hypot(p.x - catPosition.x, p.z - catPosition.z) < 10)
      tabby.rotation.y = Math.atan2(p.x - catPosition.x, p.z - catPosition.z);
    leaves.visible = c.season !== 1 && !state.settings.reducedMotion && (!c.rain || c.season === 3);
    if (leaves.visible) {
      leaves.position.copy(p);
      leaves.material.color.setHex([0xffdbda, 0, 0xcf7925, 0xfafaff][c.season]);
      particles.setDrawRange(0, c.season === 3 ? 150 : 30);
      for (let j = 0; j < flakes.length; j += 3) {
        flakes[j] += Math.sin(time + j) * dt;
        flakes[j + 1] -= dt * (c.season === 3 ? 1.8 : 0.82);
        if (flakes[j + 1] < -1) flakes[j + 1] += 13;
      }
      particles.attributes.position.needsUpdate = true;
    }
    rain.visible = c.rain && c.season !== 3 && !state.settings.reducedMotion;
    if (rain.visible) {
      rain.position.copy(p);
      const n = eco ? 120 : 400;
      geo.setDrawRange(0, n * 2);
      for (let j = 1; j < n * 6; j += 6) {
        drops[j] = (drops[j] + 16 - dt * 11) % 16;
        drops[j + 3] = drops[j] - 0.38;
      }
      geo.attributes.position.needsUpdate = true;
    }
    people.forEach(({ rig, x, z, angle, dx, dz }, k) => {
      const near = Math.hypot(p.x - x, p.z - z) < (eco ? 32 : l.quality === 'high' ? 110 : 68);
      rig.group.visible =
        near && !(eco && k % 2) && (!(c.hour < 7 || c.hour >= 22 || c.rain) || k % 4 === 0);
      if (!rig.group.visible) return;
      const phase = time * 0.42 + k,
        offset = Math.sin(phase) * 3;
      rig.group.position.set(x + dx * offset, 0, z + dz * offset);
      rig.group.rotation.y = angle + (Math.cos(phase) < 0 ? Math.PI : 0);
      if (time < attentionUntil && rig.group.position.distanceToSquared(soundOrigin) < 144) {
        const toward = Math.atan2(soundOrigin.x - rig.group.position.x, soundOrigin.z - rig.group.position.z);
        rig.group.rotation.y = toward;
      }
      animateWalk(rig, time * 6 + k, Math.abs(Math.cos(phase)) * 0.6);
    });
    for (const { mesh, x, z } of birds) {
      const d = Math.hypot(p.x - x, p.z - z);
      mesh.visible = d < 55 && !c.rain && c.hour > 6 && c.hour < 21;
      if (!mesh.visible) continue;
      const lift = state.settings.reducedMotion ? 0 : Math.max(0, 4 - d);
      mesh.position.set(x + lift * 0.6, lift * 1.6, z - lift);
      mesh.rotation.y = x + Math.sin(time + z) * 0.5;
    }
  }
  return { update, companion, tabby, alertPedestrians };
}
