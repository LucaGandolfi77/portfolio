import * as THREE from 'three';
import type { CardDef } from '../data/cards.ts';
import type { CardFlair } from '../core/pack-sim.ts';
import { PANTHEONS } from '../data/pantheons.ts';
import { getCardArtTexture } from './card-art-gen.ts';
import { createProceduralRelicMesh } from './fallback-meshes.ts';
import { cachedModel, cardsModelName, loadModel, prepareModelMaterials } from './assets.ts';

const HOLO_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
void main() {
  vUv = uv;
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/* Transparent holographic film laid over the Blender bas-relief card. Commons
   (bronze, no flair) get no film at all; silver/gold/mythic and fancy flairs
   receive progressively stronger spectral sheen on top of their glossier
   Blender materials. */
const HOLO_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform vec2 uTilt;
uniform float uHoloStrength;
uniform float uFlairMode; // 0=standard, 1=prismatic, 2=solar, 3=void
uniform float uPortal;    // 1 = discard the mythic portal window
varying vec2 vUv;
varying vec3 vNormalView;

vec3 spectral(float x) {
  return 0.5 + 0.5 * cos(6.28318 * (x + vec3(0.0, 0.33, 0.67)));
}

void main() {
  if (uPortal > 0.5) {
    vec2 p = abs(vUv - vec2(0.5, 0.598));
    vec2 q = max(p - vec2(0.305, 0.218), 0.0);
    if (length(q) < 0.022) discard;
  }
  float angle = dot(vUv - 0.5, vec2(1.0, 0.65)) * 4.5 + uTilt.x * 2.2 + uTilt.y * 1.6;
  float band = smoothstep(0.45, 0.92, sin(angle + uTime * 0.9) * 0.5 + 0.5);

  vec3 holo = spectral(angle * 0.45 + uTime * 0.12);
  if (uFlairMode > 1.5 && uFlairMode < 2.5) {
    holo = mix(holo, vec3(1.0, 0.82, 0.32), 0.65);
  } else if (uFlairMode >= 2.5) {
    holo = mix(vec3(0.45, 0.12, 0.85), vec3(0.1, 0.9, 0.95), band);
  }

  float fresnel = pow(1.0 - max(0.0, vNormalView.z), 2.2);
  float alpha = clamp((band * 0.38 + fresnel * 0.26 + 0.06) * uHoloStrength, 0.0, 0.55);
  gl_FragColor = vec4(holo * (0.6 + 0.4 * band) + fresnel * 0.2, alpha);
}
`;

export interface Card3DInstance {
  group: THREE.Group;
  setTilt(pitchDeg: number, rollDeg: number): void;
  update(dt: number, elapsed: number): void;
  dispose(): void;
}

const TIER_HOLO: Record<CardDef['rarity'], number> = {
  bronze: 0,
  silver: 0.42,
  gold: 0.6,
  mythic: 0.74,
};

function flairModeOf(flair: CardFlair): number {
  return flair === 'prismatic' ? 1 : flair === 'solar' ? 2 : flair === 'void' ? 3 : 0;
}

function createTiltDriver(
  group: THREE.Group
): { setTilt(pitch: number, roll: number): void; apply(dt: number): { roll: number; pitch: number } } {
  let targetPitch = 0;
  let targetRoll = 0;
  let curPitch = 0;
  let curRoll = 0;
  return {
    setTilt(pitchDeg: number, rollDeg: number) {
      targetPitch = Math.max(-22, Math.min(22, pitchDeg));
      targetRoll = Math.max(-22, Math.min(22, rollDeg));
    },
    apply(dt: number) {
      const lerp = 1 - Math.exp(-10 * dt);
      curPitch += (targetPitch - curPitch) * lerp;
      curRoll += (targetRoll - curRoll) * lerp;
      group.rotation.x = THREE.MathUtils.degToRad(curPitch);
      group.rotation.y = THREE.MathUtils.degToRad(curRoll);
      return { roll: curRoll, pitch: curPitch };
    },
  };
}

function createReliefCard3D(card: CardDef, flair: CardFlair, modelRoot: THREE.Object3D): Card3DInstance {
  const group = new THREE.Group();
  group.userData = { cardId: card.id, rarity: card.rarity, relief: true, source: 'blender' };
  const ownedMaterials: THREE.Material[] = [];
  const ownedGeometries: THREE.BufferGeometry[] = [];

  // Blender bas-relief clone. Geometry stays shared with the cached GLB; only
  // the standard materials are cloned so every instance can be disposed cleanly.
  const relief = modelRoot.clone(true);
  relief.position.set(0, 0, 0);
  relief.rotation.set(0, 0, 0);
  relief.scale.set(1, 1, 1);
  relief.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    const source = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((material) => {
      const cloned = material.clone();
      ownedMaterials.push(cloned);
      return cloned;
    });
    mesh.material = source.length === 1 ? source[0] : source;
  });
  group.add(relief);

  // Optional holographic film on higher rarities / fancy flairs.
  const strength = TIER_HOLO[card.rarity] + (flair === 'standard' ? 0 : 0.45);
  let uniforms: {
    uTime: { value: number };
    uTilt: { value: THREE.Vector2 };
    uHoloStrength: { value: number };
    uFlairMode: { value: number };
    uPortal: { value: number };
  } | null = null;
  if (strength > 0.01) {
    uniforms = {
      uTime: { value: 0 },
      uTilt: { value: new THREE.Vector2(0, 0) },
      uHoloStrength: { value: strength },
      uFlairMode: { value: flairModeOf(flair) },
      uPortal: { value: card.rarity === 'mythic' ? 1 : 0 },
    };
    const overlayGeo = new THREE.PlaneGeometry(1.44, 2.04);
    const overlayMat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: HOLO_VERTEX,
      fragmentShader: HOLO_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    });
    const overlay = new THREE.Mesh(overlayGeo, overlayMat);
    overlay.position.set(0, 0, 0.15);
    overlay.renderOrder = 4;
    group.add(overlay);
    ownedGeometries.push(overlayGeo);
    ownedMaterials.push(overlayMat);
  }

  // Tier 4 Mythic: the Blender card frame has an open central portal window.
  // Fill it with the glowing room, pantheon shrine and floating emblem relic.
  let relic: THREE.Object3D | null = null;
  if (card.rarity === 'mythic') {
    const roomGeo = new THREE.BoxGeometry(0.9, 0.9, 0.5);
    const roomMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#160d08'),
      side: THREE.BackSide,
      emissive: new THREE.Color('#2a160c'),
      emissiveIntensity: 0.22,
      roughness: 0.9,
      metalness: 0,
    });
    const room = new THREE.Mesh(roomGeo, roomMat);
    room.position.set(0, 0.2, -0.2);
    group.add(room);
    ownedGeometries.push(roomGeo);
    ownedMaterials.push(roomMat);

    const shrineRoot = cachedModel('shrines')?.scene.getObjectByName(`shrine_${card.pantheon}`);
    if (shrineRoot) {
      const shrine = shrineRoot.clone(true);
      shrine.position.set(0, 0.16, -0.27);
      shrine.scale.setScalar(0.38);
      prepareModelMaterials(shrine);
      shrine.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        ownedMaterials.push(...mats);
      });
      group.add(shrine);
    }

    const relicRoot = cachedModel('relics')?.scene.getObjectByName(`relic_${card.emblemType}`);
    if (relicRoot) {
      relic = relicRoot.clone(true);
      relic.position.set(0, 0.2, 0.01);
      relic.scale.setScalar(0.27);
      prepareModelMaterials(relic);
      relic.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        ownedMaterials.push(...mats);
      });
    } else {
      relic = createProceduralRelicMesh(card.pantheon);
      relic.position.set(0, 0.2, -0.01);
      relic.scale.setScalar(0.34);
      relic.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        ownedGeometries.push(mesh.geometry);
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        ownedMaterials.push(...mats);
      });
    }
    group.add(relic);
  }

  const tilt = createTiltDriver(group);

  return {
    group,
    setTilt(pitchDeg: number, rollDeg: number) {
      tilt.setTilt(pitchDeg, rollDeg);
    },
    update(dt: number, elapsed: number) {
      const { roll, pitch } = tilt.apply(dt);
      if (uniforms) {
        uniforms.uTime.value = elapsed;
        uniforms.uTilt.value.set(roll / 22, pitch / 22);
      }
      if (relic) {
        relic.rotation.y = elapsed * 1.1;
        relic.position.y = 0.2 + Math.sin(elapsed * 2.2) * 0.018;
      }
    },
    dispose() {
      ownedGeometries.forEach((geometry) => geometry.dispose());
      ownedMaterials.forEach((material) => material.dispose());
      ownedGeometries.length = 0;
      ownedMaterials.length = 0;
    },
  };
}

/* Procedural fallback used only while `cards.glb` is still loading or when a
   card model is missing: keeps the classic textured slab, with roughness also
   matched to rarity (matte bronze, glossier higher tiers). */
function createFallbackCard3D(card: CardDef, flair: CardFlair): Card3DInstance {
  const group = new THREE.Group();
  group.userData = { cardId: card.id, rarity: card.rarity, relief: false, source: 'fallback' };
  const pal = PANTHEONS[card.pantheon];
  const matte = card.rarity === 'bronze' && flair === 'standard';

  const slabGeo = new THREE.BoxGeometry(1.52, 2.12, 0.14);
  const slabMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pal.darkHex),
    metalness: matte ? 0 : 0.55,
    roughness: matte ? 0.94 : 0.3,
  });
  group.add(new THREE.Mesh(slabGeo, slabMat));

  const frontGeo = new THREE.PlaneGeometry(1.46, 2.04);
  const frontMat = new THREE.MeshStandardMaterial({
    map: getCardArtTexture(card),
    roughness: matte ? 0.92 : 0.34,
    metalness: matte ? 0 : 0.25,
  });
  const front = new THREE.Mesh(frontGeo, frontMat);
  front.position.z = 0.075;
  group.add(front);

  const tilt = createTiltDriver(group);
  return {
    group,
    setTilt(pitchDeg: number, rollDeg: number) {
      tilt.setTilt(pitchDeg, rollDeg);
    },
    update(dt: number) {
      tilt.apply(dt);
    },
    dispose() {
      slabGeo.dispose();
      frontGeo.dispose();
      slabMat.dispose();
      frontMat.dispose();
    },
  };
}

export function createCard3D(
  card: CardDef,
  flair: CardFlair = 'standard',
  onReady?: (instance: Card3DInstance) => void
): Card3DInstance {
  const modelName = cardsModelName(card.pantheon);
  const root = cachedModel(modelName)?.scene.getObjectByName(`card_${card.id}`) ?? null;
  if (root) return createReliefCard3D(card, flair, root);
  // Only the card's pantheon GLB is fetched, the first time one of its cards
  // is shown; the slab fallback upgrades in place when the model lands.
  void loadModel(modelName).then((gltf) => {
    if (!gltf) return;
    const loadedRoot = gltf.scene.getObjectByName(`card_${card.id}`) ?? null;
    if (loadedRoot) onReady?.(createReliefCard3D(card, flair, loadedRoot));
  });
  return createFallbackCard3D(card, flair);
}
