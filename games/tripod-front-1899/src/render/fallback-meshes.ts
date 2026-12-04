import * as THREE from 'three';
import type { TripodLegRig, TripodRig } from './tripod-ik.ts';

export interface BuiltUnitVisual {
  root: THREE.Group;
  tripodRig?: TripodRig;
  hpBarFill: THREE.Mesh;
  hpBarBg: THREE.Mesh;
}

const MAT_BRASS = new THREE.MeshStandardMaterial({ color: 0xd49a3a, metalness: 0.82, roughness: 0.28 });
const MAT_IRON = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.72, roughness: 0.42 });
const MAT_BRONZE = new THREE.MeshStandardMaterial({ color: 0x8c2d22, metalness: 0.78, roughness: 0.3 });
const MAT_STONE = new THREE.MeshStandardMaterial({ color: 0x6b645c, metalness: 0.08, roughness: 0.85 });
const MAT_BLUE_GLOW = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  emissive: 0x0ea5e9,
  emissiveIntensity: 1.4,
  roughness: 0.2,
});
const MAT_RED_GLOW = new THREE.MeshStandardMaterial({
  color: 0xfb923c,
  emissive: 0xdc2626,
  emissiveIntensity: 1.7,
  roughness: 0.2,
});
const MAT_GREEN_WEED = new THREE.MeshStandardMaterial({
  color: 0xb91c1c,
  emissive: 0x7f1d1d,
  emissiveIntensity: 0.6,
  roughness: 0.7,
});

function createHpBar(width: number, yOffset: number, isPlayer: boolean) {
  const bgGeo = new THREE.PlaneGeometry(width, 0.14);
  const bgMat = new THREE.MeshBasicMaterial({ color: 0x111827, side: THREE.DoubleSide });
  const bg = new THREE.Mesh(bgGeo, bgMat);
  bg.position.set(0, yOffset, 0);
  bg.rotation.x = -Math.PI * 0.25;

  const fillGeo = new THREE.PlaneGeometry(width - 0.04, 0.1);
  // Colorblind-safe: Sky-Blue (player) vs Amber-Crimson (enemy)
  const fillMat = new THREE.MeshBasicMaterial({
    color: isPlayer ? 0x38bdf8 : 0xf97316,
    side: THREE.DoubleSide,
  });
  const fill = new THREE.Mesh(fillGeo, fillMat);
  fill.position.set(0, yOffset, 0.01);
  fill.rotation.x = -Math.PI * 0.25;
  return { bg, fill };
}

function buildTripodMesh(scale: number, isApex: boolean): { group: THREE.Group; rig: TripodRig } {
  const group = new THREE.Group();
  const hoodGroup = new THREE.Group();
  const hoodY = 1.45 * scale;
  hoodGroup.position.y = 0;

  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.45 * scale, 14, 10), isApex ? MAT_BRONZE : MAT_IRON);
  dome.position.y = hoodY;
  dome.scale.set(1.08, 0.82, 1.08);
  hoodGroup.add(dome);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.42 * scale, 0.06 * scale, 8, 16), MAT_BRASS);
  collar.rotation.x = Math.PI * 0.5;
  collar.position.y = hoodY - 0.14 * scale;
  hoodGroup.add(collar);

  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.15 * scale, 10, 8), MAT_RED_GLOW);
  eye.position.set(0, hoodY, 0.4 * scale);
  hoodGroup.add(eye);

  if (isApex) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.16 * scale, 0.5 * scale, 6), MAT_BRASS);
    fin.position.set(0, hoodY + 0.42 * scale, 0);
    hoodGroup.add(fin);
  }

  group.add(hoodGroup);

  const legs: TripodLegRig[] = [];
  const legAngles = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
  const legPhases = [0, Math.PI, Math.PI * 0.5];

  for (let i = 0; i < 3; i++) {
    const ang = legAngles[i];
    const hipMount = new THREE.Group();
    hipMount.position.set(Math.sin(ang) * 0.34 * scale, hoodY - 0.18 * scale, Math.cos(ang) * 0.34 * scale);
    hipMount.rotation.y = ang;

    const hip = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * scale, 0.05 * scale, 0.72 * scale, 6), MAT_BRASS);
    upper.position.y = -0.36 * scale;
    hip.add(upper);

    const knee = new THREE.Group();
    knee.position.y = -0.72 * scale;
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.08 * scale, 8, 6), MAT_IRON);
    knee.add(joint);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * scale, 0.03 * scale, 0.78 * scale, 6), MAT_BRONZE);
    lower.position.y = -0.39 * scale;
    knee.add(lower);

    hip.add(knee);
    hipMount.add(hip);
    group.add(hipMount);

    legs.push({ hip, knee, phaseOffset: legPhases[i], baseAngle: ang });
  }

  return {
    group,
    rig: {
      hood: hoodGroup,
      legs,
      strideSpeed: 1,
      legLength: 1.5 * scale,
    },
  };
}

export function createUnitVisual(meshKey: string, isPlayer: boolean, isTower = false): BuiltUnitVisual {
  const root = new THREE.Group();
  let tripodRig: TripodRig | undefined;
  let hpHeight = 1.5;
  let hpWidth = 1.0;

  if (meshKey === 'apex_tripod' || meshKey === 'scout_tripod' || meshKey === 'harvester') {
    const scale = meshKey === 'apex_tripod' ? 1.25 : meshKey === 'harvester' ? 1.0 : 0.85;
    const built = buildTripodMesh(scale, meshKey === 'apex_tripod');
    root.add(built.group);
    tripodRig = built.rig;
    hpHeight = 2.4 * scale;
    hpWidth = 1.3;
  } else if (meshKey === 'landship') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 1.5), MAT_IRON);
    hull.position.y = 0.3;
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.34, 10), MAT_BRASS);
    turret.position.y = 0.72;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.85, 8), MAT_BRASS);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.74, 0.55);
    root.add(hull, turret, barrel);
    hpHeight = 1.45;
    hpWidth = 1.4;
  } else if (meshKey === 'zeppelin') {
    const env = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), MAT_BRASS);
    env.scale.set(0.85, 0.75, 1.65);
    env.position.y = 2.2;
    const gondola = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.25, 0.85), MAT_IRON);
    gondola.position.y = 1.68;
    root.add(env, gondola);
    hpHeight = 2.9;
    hpWidth = 1.25;
  } else if (meshKey === 'skimmer' || meshKey === 'monolith') {
    if (meshKey === 'monolith') {
      const obelisk = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), MAT_BRONZE);
      obelisk.scale.set(0.8, 1.8, 0.8);
      obelisk.position.y = 2.1;
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), MAT_RED_GLOW);
      core.position.y = 2.1;
      root.add(obelisk, core);
      hpHeight = 3.2;
    } else {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.18, 14), MAT_BRONZE);
      disc.position.y = 2.0;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), MAT_RED_GLOW);
      dome.position.y = 2.12;
      root.add(disc, dome);
      hpHeight = 2.7;
    }
  } else if (meshKey === 'valkyrie') {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.42, 4, 8), MAT_BRASS);
    body.position.y = 1.9;
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.18), MAT_BLUE_GLOW);
    pack.position.set(0, 1.95, -0.18);
    root.add(body, pack);
    hpHeight = 2.6;
  } else if (meshKey.startsWith('bastion_') || meshKey.startsWith('citadel_')) {
    const isCitadel = meshKey.startsWith('citadel_');
    const isCoalition = meshKey.endsWith('coalition');
    const r = isCitadel ? 1.35 : 0.95;
    const h = isCitadel ? 2.1 : 1.5;
    const body = isCoalition
      ? new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, h, 8), MAT_STONE)
      : new THREE.Mesh(new THREE.ConeGeometry(r, h * 1.15, 6), MAT_BRONZE);
    body.position.y = h * 0.5;
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(isCitadel ? 0.36 : 0.25, 10, 8),
      isCoalition ? MAT_BLUE_GLOW : MAT_RED_GLOW,
    );
    cap.position.y = h + 0.25;
    root.add(body, cap);
    hpHeight = h + 0.9;
    hpWidth = isCitadel ? 2.1 : 1.5;
  } else if (meshKey === 'tesla_tower' || meshKey === 'prism_pylon' || meshKey === 'mortar' || meshKey === 'red_weed') {
    if (meshKey === 'red_weed') {
      const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 1), MAT_GREEN_WEED);
      mound.scale.set(1.2, 0.55, 1.2);
      mound.position.y = 0.22;
      root.add(mound);
      hpHeight = 1.0;
    } else {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 0.9, 8), MAT_IRON);
      base.position.y = 0.45;
      const top = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 10, 8),
        meshKey === 'tesla_tower' ? MAT_BLUE_GLOW : meshKey === 'prism_pylon' ? MAT_RED_GLOW : MAT_BRASS,
      );
      top.position.y = 1.08;
      root.add(base, top);
      hpHeight = 1.75;
    }
  } else {
    // Infantry / Hound / Lancer / Mite
    const isCoalition = isPlayer ? meshKey !== 'mite' : meshKey !== 'mite';
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.2, 0.38, 4, 8),
      meshKey === 'mite' ? MAT_BRONZE : isCoalition ? MAT_BRASS : MAT_IRON,
    );
    body.position.y = 0.42;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), meshKey === 'mite' ? MAT_RED_GLOW : MAT_IRON);
    head.position.y = 0.78;
    root.add(body, head);
    hpHeight = 1.2;
    hpWidth = 0.72;
  }

  const { bg, fill } = createHpBar(hpWidth, hpHeight, isPlayer);
  if (isTower) {
    bg.visible = true;
    fill.visible = true;
  }
  root.add(bg, fill);

  return { root, tripodRig, hpBarBg: bg, hpBarFill: fill };
}
