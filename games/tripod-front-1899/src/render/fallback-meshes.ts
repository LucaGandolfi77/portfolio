import * as THREE from 'three';
import type { AssetLibrary, AssetName } from './asset-library.ts';
import type { TripodLegRig, TripodRig } from './tripod-ik.ts';

export interface BuiltUnitVisual {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  tripodRig?: TripodRig;
  hpBarGroup: THREE.Group;
  hpBarFill: THREE.Mesh;
  hpBarBg: THREE.Mesh;
  baseRing: THREE.Mesh;
  buffRing: THREE.Mesh;
  stunHalo: THREE.Mesh;
  slowRing: THREE.Mesh;
  chargeAura: THREE.Mesh;
  isAir: boolean;
  isWalker: boolean;
  isBuilding: boolean;
  baseY: number;
  builtWithGlb: boolean;
  lastHp: number;
  hitFlashTimer: number;
  attackRecoil: number;
}

const MAT_BRASS = new THREE.MeshStandardMaterial({ color: 0xd99f38, metalness: 0.85, roughness: 0.26 });
const MAT_IRON = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.74, roughness: 0.4 });
const MAT_BRONZE = new THREE.MeshStandardMaterial({ color: 0x933224, metalness: 0.82, roughness: 0.28 });
const MAT_STONE = new THREE.MeshStandardMaterial({ color: 0x746d64, metalness: 0.06, roughness: 0.85 });
const MAT_BLUE_GLOW = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  emissive: 0x0ea5e9,
  emissiveIntensity: 1.8,
  roughness: 0.18,
});
const MAT_RED_GLOW = new THREE.MeshStandardMaterial({
  color: 0xfb923c,
  emissive: 0xdc2626,
  emissiveIntensity: 2.0,
  roughness: 0.18,
});
const MAT_GREEN_WEED = new THREE.MeshStandardMaterial({
  color: 0xb91c1c,
  emissive: 0x7f1d1d,
  emissiveIntensity: 0.7,
  roughness: 0.65,
});

function createHpBar(width: number, yOffset: number, isPlayer: boolean) {
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, yOffset, 0);

  const bgGeo = new THREE.PlaneGeometry(width + 0.08, 0.19);
  const bgMat = new THREE.MeshBasicMaterial({
    color: 0x0b0f17,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
  });
  const bg = new THREE.Mesh(bgGeo, bgMat);
  bg.renderOrder = 20;

  // Pivot fill from left edge so scaling x shrinks cleanly from right to left.
  // Must also be transparent: true so Three.js honors renderOrder > bg.renderOrder!
  const fillW = width;
  const fillGeo = new THREE.PlaneGeometry(fillW, 0.12);
  fillGeo.translate(fillW * 0.5, 0, 0);
  const fillMat = new THREE.MeshBasicMaterial({
    color: isPlayer ? 0x38bdf8 : 0xf97316,
    transparent: true,
    opacity: 0.98,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
  });
  const fill = new THREE.Mesh(fillGeo, fillMat);
  fill.position.set(-fillW * 0.5, 0, 0.01);
  fill.renderOrder = 21;

  hpBarGroup.add(bg, fill);
  return { hpBarGroup, bg, fill };
}

function buildTripodMesh(
  scale: number,
  meshKey: string,
  assetLib?: AssetLibrary,
): { group: THREE.Group; rig: TripodRig; usedGlb: boolean } {
  const group = new THREE.Group();
  const hoodGroup = new THREE.Group();
  const hoodY = 1.48 * scale;
  hoodGroup.position.y = 0;

  const isApex = meshKey === 'apex_tripod';
  const hoodAsset: AssetName = isApex
    ? 'Tripod_Apex_Hood'
    : meshKey === 'harvester'
      ? 'Tripod_Harvester_Hood'
      : 'Tripod_Scout_Hood';

  const glbHood = assetLib?.clone(hoodAsset) ?? null;
  let usedGlb = false;

  if (glbHood) {
    usedGlb = true;
    glbHood.scale.setScalar(scale);
    glbHood.position.y = hoodY;
    hoodGroup.add(glbHood);
  } else {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.45 * scale, 14, 10), isApex ? MAT_BRONZE : MAT_IRON);
    dome.position.y = hoodY;
    dome.scale.set(1.08, 0.82, 1.08);
    dome.castShadow = true;
    hoodGroup.add(dome);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.42 * scale, 0.06 * scale, 8, 16), MAT_BRASS);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.y = hoodY - 0.14 * scale;
    hoodGroup.add(collar);

    // Forward is -Z
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.15 * scale, 10, 8), MAT_RED_GLOW);
    eye.position.set(0, hoodY, -0.4 * scale);
    hoodGroup.add(eye);
  }

  group.add(hoodGroup);

  const legs: TripodLegRig[] = [];
  const legAngles = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
  const legPhases = [0, Math.PI, Math.PI * 0.5];

  const upperLen = 0.74 * scale;
  const lowerLen = 0.80 * scale;

  for (let i = 0; i < 3; i++) {
    const ang = legAngles[i];
    const hipMount = new THREE.Group();
    hipMount.position.set(Math.sin(ang) * 0.34 * scale, hoodY - 0.18 * scale, Math.cos(ang) * 0.34 * scale);
    hipMount.rotation.y = ang;

    const hip = new THREE.Group();
    const glbUpper = assetLib?.clone('Tripod_Leg_Upper') ?? null;
    if (glbUpper) {
      glbUpper.scale.set(scale, upperLen, scale);
      hip.add(glbUpper);
    } else {
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * scale, 0.05 * scale, upperLen, 6), MAT_BRASS);
      upper.position.y = -upperLen * 0.5;
      upper.castShadow = true;
      hip.add(upper);
    }

    const knee = new THREE.Group();
    knee.position.y = -upperLen;

    const glbLower = assetLib?.clone('Tripod_Leg_Lower') ?? null;
    if (glbLower) {
      glbLower.scale.set(scale, lowerLen, scale);
      knee.add(glbLower);
    } else {
      const joint = new THREE.Mesh(new THREE.SphereGeometry(0.08 * scale, 8, 6), MAT_IRON);
      knee.add(joint);
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * scale, 0.03 * scale, lowerLen, 6), MAT_BRONZE);
      lower.position.y = -lowerLen * 0.5;
      lower.castShadow = true;
      knee.add(lower);
    }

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
      legLength: (upperLen + lowerLen),
    },
    usedGlb,
  };
}

const STATIC_ASSET_MAP: Record<
  string,
  { asset: AssetName; scale: number; yOffset: number; hpHeight: number; hpWidth: number; ringRadius: number; isAir?: boolean }
> = {
  fusilier: { asset: 'Coalition_Fusilier', scale: 0.92, yOffset: 0, hpHeight: 1.25, hpWidth: 0.72, ringRadius: 0.38 },
  hound: { asset: 'Coalition_Hound', scale: 1.0, yOffset: 0, hpHeight: 1.05, hpWidth: 0.78, ringRadius: 0.44 },
  lancer: { asset: 'Coalition_Lancer', scale: 1.0, yOffset: 0, hpHeight: 1.45, hpWidth: 0.92, ringRadius: 0.54 },
  landship: { asset: 'Landship_Mk4', scale: 1.06, yOffset: 0, hpHeight: 1.65, hpWidth: 1.45, ringRadius: 0.95 },
  zeppelin: { asset: 'Zeppelin_Gunboat', scale: 1.15, yOffset: 2.25, hpHeight: 3.15, hpWidth: 1.35, ringRadius: 0.78, isAir: true },
  valkyrie: { asset: 'Coalition_Valkyrie', scale: 1.1, yOffset: 1.95, hpHeight: 2.75, hpWidth: 0.9, ringRadius: 0.48, isAir: true },
  tesla_tower: { asset: 'Coalition_TeslaTower', scale: 1.05, yOffset: 0, hpHeight: 2.15, hpWidth: 1.2, ringRadius: 0.78 },
  mortar: { asset: 'Coalition_Mortar', scale: 1.05, yOffset: 0, hpHeight: 1.45, hpWidth: 1.15, ringRadius: 0.78 },
  bastion_coalition: { asset: 'Bastion_Coalition', scale: 1.05, yOffset: 0, hpHeight: 2.65, hpWidth: 1.6, ringRadius: 1.28 },
  citadel_coalition: { asset: 'Citadel_Coalition', scale: 1.05, yOffset: 0, hpHeight: 3.6, hpWidth: 2.2, ringRadius: 1.72 },
  mite: { asset: 'Martian_Mite', scale: 0.95, yOffset: 0, hpHeight: 0.95, hpWidth: 0.64, ringRadius: 0.34 },
  skimmer: { asset: 'Martian_Skimmer', scale: 1.05, yOffset: 2.05, hpHeight: 2.85, hpWidth: 1.05, ringRadius: 0.62, isAir: true },
  monolith: { asset: 'Martian_Monolith', scale: 1.12, yOffset: 2.15, hpHeight: 3.4, hpWidth: 1.35, ringRadius: 0.85, isAir: true },
  red_weed: { asset: 'Martian_RedWeed', scale: 1.05, yOffset: 0, hpHeight: 1.15, hpWidth: 1.05, ringRadius: 0.78 },
  prism_pylon: { asset: 'Martian_PrismPylon', scale: 1.05, yOffset: 0, hpHeight: 2.15, hpWidth: 1.2, ringRadius: 0.76 },
  bastion_martians: { asset: 'Bastion_Martian', scale: 1.05, yOffset: 0, hpHeight: 2.65, hpWidth: 1.6, ringRadius: 1.26 },
  citadel_martians: { asset: 'Citadel_Martian', scale: 1.05, yOffset: 0, hpHeight: 3.65, hpWidth: 2.2, ringRadius: 1.72 },
};

export function createUnitVisual(
  meshKey: string,
  isPlayer: boolean,
  isTower = false,
  assetLib?: AssetLibrary,
): BuiltUnitVisual {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  let tripodRig: TripodRig | undefined;
  let hpHeight = 1.5;
  let hpWidth = 1.0;
  let ringRadius = 0.55;
  let isAir = false;
  let isWalker = false;
  let isBuilding = isTower;
  let baseY = 0;
  let builtWithGlb = false;

  if (meshKey === 'apex_tripod' || meshKey === 'scout_tripod' || meshKey === 'harvester') {
    isWalker = true;
    const scale = meshKey === 'apex_tripod' ? 1.22 : meshKey === 'harvester' ? 1.0 : 0.85;
    const built = buildTripodMesh(scale, meshKey, assetLib);
    bodyGroup.add(built.group);
    tripodRig = built.rig;
    builtWithGlb = built.usedGlb;
    hpHeight = 2.45 * scale;
    hpWidth = meshKey === 'apex_tripod' ? 1.55 : 1.2;
    ringRadius = 0.82 * scale;
  } else {
    const spec = STATIC_ASSET_MAP[meshKey];
    const glbClone = spec && assetLib?.isReady ? assetLib.clone(spec.asset) : null;

    if (spec && glbClone) {
      builtWithGlb = true;
      glbClone.scale.setScalar(spec.scale);
      bodyGroup.position.y = spec.yOffset;
      bodyGroup.add(glbClone);
      hpHeight = spec.hpHeight;
      hpWidth = spec.hpWidth;
      ringRadius = spec.ringRadius;
      isAir = Boolean(spec.isAir);
      baseY = spec.yOffset;
      isBuilding =
        isTower ||
        meshKey === 'tesla_tower' ||
        meshKey === 'mortar' ||
        meshKey === 'red_weed' ||
        meshKey === 'prism_pylon';
    } else if (meshKey === 'landship') {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 1.5), MAT_IRON);
      hull.position.y = 0.3;
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.34, 10), MAT_BRASS);
      turret.position.y = 0.72;
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.85, 8), MAT_BRASS);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0.74, -0.55);
      bodyGroup.add(hull, turret, barrel);
      hpHeight = 1.55;
      hpWidth = 1.4;
      ringRadius = 0.92;
    } else if (meshKey === 'zeppelin') {
      isAir = true;
      baseY = 2.2;
      bodyGroup.position.y = baseY;
      const env = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), MAT_BRASS);
      env.scale.set(0.85, 0.75, 1.65);
      const gondola = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.25, 0.85), MAT_IRON);
      gondola.position.y = -0.52;
      bodyGroup.add(env, gondola);
      hpHeight = 2.95;
      hpWidth = 1.25;
      ringRadius = 0.75;
    } else if (meshKey === 'skimmer' || meshKey === 'monolith') {
      isAir = true;
      baseY = 2.05;
      bodyGroup.position.y = baseY;
      if (meshKey === 'monolith') {
        const obelisk = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), MAT_BRONZE);
        obelisk.scale.set(0.8, 1.8, 0.8);
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), MAT_RED_GLOW);
        bodyGroup.add(obelisk, core);
        hpHeight = 3.25;
        ringRadius = 0.82;
      } else {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.18, 14), MAT_BRONZE);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), MAT_RED_GLOW);
        dome.position.y = 0.12;
        bodyGroup.add(disc, dome);
        hpHeight = 2.75;
        ringRadius = 0.62;
      }
    } else if (meshKey === 'valkyrie') {
      isAir = true;
      baseY = 1.95;
      bodyGroup.position.y = baseY;
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.42, 4, 8), MAT_BRASS);
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.18), MAT_BLUE_GLOW);
      pack.position.set(0, 0.05, 0.18);
      bodyGroup.add(body, pack);
      hpHeight = 2.65;
      ringRadius = 0.48;
    } else if (meshKey.startsWith('bastion_') || meshKey.startsWith('citadel_')) {
      isBuilding = true;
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
      bodyGroup.add(body, cap);
      hpHeight = h + 0.9;
      hpWidth = isCitadel ? 2.1 : 1.5;
      ringRadius = isCitadel ? 1.7 : 1.25;
    } else if (meshKey === 'tesla_tower' || meshKey === 'prism_pylon' || meshKey === 'mortar' || meshKey === 'red_weed') {
      isBuilding = true;
      if (meshKey === 'red_weed') {
        const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 1), MAT_GREEN_WEED);
        mound.scale.set(1.2, 0.55, 1.2);
        mound.position.y = 0.22;
        bodyGroup.add(mound);
        hpHeight = 1.05;
        ringRadius = 0.78;
      } else {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 0.9, 8), MAT_IRON);
        base.position.y = 0.45;
        const top = new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 10, 8),
          meshKey === 'tesla_tower' ? MAT_BLUE_GLOW : meshKey === 'prism_pylon' ? MAT_RED_GLOW : MAT_BRASS,
        );
        top.position.y = 1.08;
        bodyGroup.add(base, top);
        hpHeight = 1.85;
        ringRadius = 0.78;
      }
    } else if (meshKey === 'thunder_child' && assetLib?.isReady) {
      const ship = assetLib.clone('HMS_ThunderChild');
      if (ship) {
        builtWithGlb = true;
        bodyGroup.add(ship);
      }
      hpHeight = 2.0;
      ringRadius = 1.3;
    } else {
      // Infantry / Hound / Lancer / Mite fallback
      const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.2, 0.38, 4, 8),
        meshKey === 'mite' ? MAT_BRONZE : isPlayer ? MAT_BRASS : MAT_IRON,
      );
      body.position.y = 0.42;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), meshKey === 'mite' ? MAT_RED_GLOW : MAT_IRON);
      head.position.y = 0.78;
      bodyGroup.add(body, head);
      hpHeight = 1.2;
      hpWidth = 0.72;
      ringRadius = 0.4;
    }
  }

  // Team identification ground ring (colorblind-safe Sky-Blue vs Amber-Crimson)
  const baseRing = new THREE.Mesh(
    new THREE.RingGeometry(ringRadius * 0.82, ringRadius, 24),
    new THREE.MeshBasicMaterial({
      color: isPlayer ? 0x38bdf8 : 0xf97316,
      transparent: true,
      opacity: isTower ? 0.55 : isAir ? 0.38 : 0.62,
      side: THREE.DoubleSide,
    }),
  );
  baseRing.rotation.x = -Math.PI * 0.5;
  baseRing.position.y = 0.04;
  root.add(baseRing);

  // Air shadow disc directly beneath flying units for crisp altitude readability
  if (isAir) {
    const airShadow = new THREE.Mesh(
      new THREE.CircleGeometry(ringRadius * 0.75, 16),
      new THREE.MeshBasicMaterial({
        color: 0x050507,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
      }),
    );
    airShadow.rotation.x = -Math.PI * 0.5;
    airShadow.position.y = 0.03;
    root.add(airShadow);
  }

  // Diegetic status rings (Aegis buff, Tesla stun, Red Weed slow, Lancer charge)
  const buffRing = new THREE.Mesh(
    new THREE.RingGeometry(ringRadius * 1.02, ringRadius * 1.22, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
    }),
  );
  buffRing.rotation.x = -Math.PI * 0.5;
  buffRing.position.y = 0.07;
  buffRing.visible = false;

  const stunHalo = new THREE.Mesh(
    new THREE.TorusGeometry(ringRadius * 0.55, 0.045, 6, 16),
    new THREE.MeshBasicMaterial({ color: 0x67e8f9 }),
  );
  stunHalo.rotation.x = Math.PI * 0.5;
  stunHalo.position.y = hpHeight - 0.18;
  stunHalo.visible = false;

  const slowRing = new THREE.Mesh(
    new THREE.RingGeometry(ringRadius * 0.5, ringRadius * 1.15, 18),
    new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  slowRing.rotation.x = -Math.PI * 0.5;
  slowRing.position.y = 0.05;
  slowRing.visible = false;

  const chargeAura = new THREE.Mesh(
    new THREE.ConeGeometry(ringRadius * 0.75, 0.9, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  chargeAura.rotation.x = -Math.PI * 0.5;
  chargeAura.position.set(0, 0.55, -0.3);
  chargeAura.visible = false;

  root.add(buffRing, stunHalo, slowRing, chargeAura);

  const { hpBarGroup, bg, fill } = createHpBar(hpWidth, hpHeight, isPlayer);
  root.add(hpBarGroup);

  return {
    root,
    bodyGroup,
    tripodRig,
    hpBarGroup,
    hpBarBg: bg,
    hpBarFill: fill,
    baseRing,
    buffRing,
    stunHalo,
    slowRing,
    chargeAura,
    isAir,
    isWalker,
    isBuilding,
    baseY,
    builtWithGlb,
    lastHp: -1,
    hitFlashTimer: 0,
    attackRecoil: 0,
  };
}
