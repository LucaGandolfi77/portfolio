import * as THREE from 'three';
import type { CharacterId } from '../data/cast-data';

/**
 * Builds articulated procedural Three.js rigs for all 5 SOLARIS-9 cast members.
 * Every sub-assembly matches the partName in cast-data.ts for Exploded Cutaway & animations.
 */
export function buildProceduralCastRig(id: CharacterId): THREE.Group {
  switch (id) {
    case 'bramble-7':
      return buildBramble7();
    case 'pip':
      return buildPip();
    case 'sentinel-0':
      return buildSentinel0();
    case 'aether-manta':
      return buildAetherManta();
    case 'seed-core':
      return buildSeedCore();
  }
}

function buildBramble7(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'Bramble7';

  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd6963d, metalness: 0.88, roughness: 0.28 });
  const porcelainMat = new THREE.MeshStandardMaterial({ color: 0xe8e3d6, metalness: 0.06, roughness: 0.24 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x222733, metalness: 0.78, roughness: 0.42 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8cf2e1,
    roughness: 0.08,
    transmission: 0.65,
    transparent: true,
    opacity: 0.52,
  });
  const floraMat = new THREE.MeshStandardMaterial({
    color: 0x14e8b4,
    emissive: 0x14e8b4,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  const treadBase = new THREE.Group();
  treadBase.name = 'TreadBase';
  for (const sx of [-0.36, 0.36]) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.68), darkMat);
    tread.position.set(sx, 0.16, 0);
    treadBase.add(tread);
    for (const wz of [-0.22, 0, 0.22]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 12), brassMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx, 0.16, wz);
      treadBase.add(wheel);
    }
  }
  root.add(treadBase);

  const hull = new THREE.Group();
  hull.name = 'ChassisHull';
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.44, 0.62, 24), porcelainMat);
  body.position.set(0, 0.62, 0);
  const waist = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.04, 12, 28), brassMat);
  waist.rotation.x = Math.PI / 2;
  waist.position.set(0, 0.34, 0);
  hull.add(body, waist);
  root.add(hull);

  const terr = new THREE.Group();
  terr.name = 'TerrariumCore';
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 14), glassMat);
  dome.position.set(0, 0.92, 0.08);
  const sprout = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 8), floraMat);
  sprout.position.set(0, 0.92, 0.08);
  terr.add(dome, sprout);
  root.add(terr);

  const head = new THREE.Group();
  head.name = 'HeadUnit';
  const camBox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.24, 0.26), brassMat);
  camBox.position.set(0, 1.24, 0.14);
  head.add(camBox);
  for (const ex of [-0.13, 0.13]) {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 16), darkMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(ex, 1.24, 0.28);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 16), floraMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(ex, 1.24, 0.29);
    lens.name = ex < 0 ? 'EyeLeft' : 'EyeRight';
    head.add(bezel, lens);
  }
  root.add(head);

  const solarLeaf = new THREE.Group();
  solarLeaf.name = 'SolarLeaf';
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.34), brassMat);
  panel.position.set(0, 1.45, -0.2);
  panel.rotation.x = -0.45;
  solarLeaf.add(panel);
  root.add(solarLeaf);

  const mem = new THREE.Group();
  mem.name = 'MemoryCylinder';
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.34, 16), brassMat);
  cyl.position.set(-0.28, 0.82, -0.24);
  mem.add(cyl);
  root.add(mem);

  const wArm = new THREE.Group();
  wArm.name = 'WateringArm';
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.48, 12), brassMat);
  nozzle.position.set(0.56, 0.8, 0.12);
  nozzle.rotation.set(0.35, 0, -0.9);
  wArm.add(nozzle);
  root.add(wArm);

  const pArm = new THREE.Group();
  pArm.name = 'PruningArm';
  const claw = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.45, 12), darkMat);
  claw.position.set(-0.56, 0.8, 0.12);
  claw.rotation.set(0.35, 0, 0.9);
  pArm.add(claw);
  root.add(pArm);

  return root;
}

function buildPip(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'Pip';

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x14e8b4,
    emissive: 0x0b6b58,
    emissiveIntensity: 0.75,
    roughness: 0.1,
    transparent: true,
    opacity: 0.78,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0x6ee7b7,
    emissiveIntensity: 2.2,
    roughness: 0.1,
  });

  const bulb = new THREE.Group();
  bulb.name = 'GlassBulb';
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 18), glassMat);
  sphere.position.set(0, 0.86, 0);
  bulb.add(sphere);
  root.add(bulb);

  const heart = new THREE.Group();
  heart.name = 'SporeHeart';
  const ico = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 1), coreMat);
  ico.position.set(0, 0.86, 0);
  heart.add(ico);
  root.add(heart);

  const fins = new THREE.Group();
  fins.name = 'PetalFins';
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 8), glassMat);
    petal.position.set(Math.cos(ang) * 0.34, 0.78, Math.sin(ang) * 0.34);
    petal.rotation.set(0.55 * Math.sin(ang), 0, -0.55 * Math.cos(ang));
    fins.add(petal);
  }
  root.add(fins);

  return root;
}

function buildSentinel0(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'Sentinel0';

  const obsidian = new THREE.MeshStandardMaterial({ color: 0x131622, metalness: 0.78, roughness: 0.25 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe5b14a, metalness: 0.92, roughness: 0.22 });
  const crimson = new THREE.MeshStandardMaterial({
    color: 0xff3b5c,
    emissive: 0xff2248,
    emissiveIntensity: 2.6,
    roughness: 0.15,
  });

  const outer = new THREE.Group();
  outer.name = 'OuterGyro';
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.055, 16, 48), obsidian);
  r1.position.set(0, 1.0, 0);
  outer.add(r1);
  root.add(outer);

  const inner = new THREE.Group();
  inner.name = 'InnerGyro';
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.04, 14, 42), gold);
  r2.position.set(0, 1.0, 0);
  r2.rotation.set(0.6, 0.4, 0);
  inner.add(r2);
  root.add(inner);

  const core = new THREE.Group();
  core.name = 'CrimsonCore';
  const iris = new THREE.Mesh(new THREE.SphereGeometry(0.22, 22, 16), crimson);
  iris.position.set(0, 1.0, 0);
  core.add(iris);
  root.add(core);

  return root;
}

function buildAetherManta(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'AetherManta';

  const mantaMat = new THREE.MeshStandardMaterial({
    color: 0x8b6cff,
    emissive: 0x3b2299,
    emissiveIntensity: 1.2,
    roughness: 0.2,
    transparent: true,
    opacity: 0.86,
  });

  const wings = new THREE.Group();
  wings.name = 'WingMembrane';
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.16, 6), mantaMat);
  body.scale.set(1.35, 1, 0.78);
  body.position.set(0, 0.95, 0);
  wings.add(body);
  root.add(wings);

  const tail = new THREE.Group();
  tail.name = 'FilamentTail';
  const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.06, 1.1, 8), mantaMat);
  tailMesh.rotation.x = Math.PI / 2;
  tailMesh.position.set(0, 0.92, -0.75);
  tail.add(tailMesh);
  root.add(tail);

  return root;
}

function buildSeedCore(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'SeedCore';

  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x14e8b4,
    emissiveIntensity: 1.8,
    roughness: 0.08,
    transparent: true,
    opacity: 0.88,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd6963d, metalness: 0.9, roughness: 0.25 });

  const heart = new THREE.Group();
  heart.name = 'CrystalHeart';
  const ico = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 1), crystalMat);
  ico.position.set(0, 1.0, 0);
  heart.add(ico);
  root.add(heart);

  const ring = new THREE.Group();
  ring.name = 'ContainmentRing';
  const torus = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.032, 12, 36), brassMat);
  torus.position.set(0, 1.0, 0);
  torus.rotation.set(0.45, 0.2, 0);
  ring.add(torus);
  root.add(ring);

  return root;
}
