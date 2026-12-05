import * as THREE from 'three';
import type { CardDef } from '../data/cards.ts';
import type { CardFlair } from '../core/pack-sim.ts';
import { PANTHEONS } from '../data/pantheons.ts';
import { getCardArtTexture } from './card-art-gen.ts';
import { createProceduralRelicMesh } from './fallback-meshes.ts';
import { cachedModel, prepareModelMaterials } from './assets.ts';

const HOLO_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
void main() {
  vUv = uv;
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const HOLO_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform float uTime;
uniform vec2 uTilt;
uniform float uHoloStrength;
uniform float uFlairMode; // 0=standard, 1=prismatic, 2=solar, 3=void
uniform float uPortal;
varying vec2 vUv;
varying vec3 vNormalView;

vec3 spectral(float x) {
  return 0.5 + 0.5 * cos(6.28318 * (x + vec3(0.0, 0.33, 0.67)));
}

void main() {
  if (uPortal > 0.5) {
    vec2 p = abs(vUv - vec2(0.5, 0.61));
    vec2 q = max(p - vec2(0.31, 0.2), 0.0);
    if (length(q) < 0.055) discard;
  }
  vec4 base = texture2D(uMap, vUv);
  float angle = dot(vUv - 0.5, vec2(1.0, 0.65)) * 4.5 + uTilt.x * 2.2 + uTilt.y * 1.6;
  float band = smoothstep(0.15, 0.85, sin(angle + uTime * 0.9) * 0.5 + 0.5);

  vec3 holo = spectral(angle * 0.45 + uTime * 0.12);
  if (uFlairMode > 1.5 && uFlairMode < 2.5) {
    holo = mix(holo, vec3(1.0, 0.82, 0.32), 0.65);
  } else if (uFlairMode >= 2.5) {
    holo = mix(vec3(0.45, 0.12, 0.85), vec3(0.1, 0.9, 0.95), band);
  }

  float fresnel = pow(1.0 - max(0.0, vNormalView.z), 2.2);
  float mask = smoothstep(0.2, 0.9, max(base.r, max(base.g, base.b)));
  vec3 finalCol = base.rgb + holo * band * uHoloStrength * (0.35 + 0.65 * mask) + fresnel * uHoloStrength * 0.25;
  gl_FragColor = vec4(finalCol, base.a);
}
`;

export interface Card3DInstance {
  group: THREE.Group;
  setTilt(pitchDeg: number, rollDeg: number): void;
  update(dt: number, elapsed: number): void;
  dispose(): void;
}

export function createCard3D(card: CardDef, flair: CardFlair = 'standard'): Card3DInstance {
  const group = new THREE.Group();
  const pal = PANTHEONS[card.pantheon];
  const tex = getCardArtTexture(card);

  const tierHolo: Record<CardDef['rarity'], number> = {
    bronze: 0.08,
    silver: 0.26,
    gold: 0.48,
    mythic: 0.58,
  };
  const flairBonus = flair === 'standard' ? 0 : 0.22;
  const flairMode =
    flair === 'prismatic' ? 1 : flair === 'solar' ? 2 : flair === 'void' ? 3 : 0;

  const uniforms = {
    uMap: { value: tex },
    uTime: { value: 0 },
    uTilt: { value: new THREE.Vector2(0, 0) },
    uHoloStrength: { value: tierHolo[card.rarity] + flairBonus },
    uFlairMode: { value: flairMode },
    uPortal: { value: card.rarity === 'mythic' ? 1 : 0 },
  };

  // Card backing: a frame around the mythic window, or a solid slab.
  const slabMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pal.darkHex),
    metalness: 0.85,
    roughness: 0.22,
  });
  if (card.rarity === 'mythic') {
    const bars: [number, number, number, number, number, number][] = [
      // width, height, x, y, z, depth
      [0.21, 2.12, -0.655, 0, 0, 0.05],
      [0.21, 2.12, 0.655, 0, 0, 0.05],
      [1.1, 0.315, 0, 0.9025, 0, 0.05],
      [1.1, 0.755, 0, -0.6825, 0, 0.05],
    ];
    for (const [w, h, x, y, z, d] of bars) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), slabMat);
      bar.position.set(x, y, z);
      group.add(bar);
    }
  } else {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.52, 2.12, 0.05), slabMat);
    group.add(slab);
  }

  // Front holo shader plane
  const frontGeo = new THREE.PlaneGeometry(1.46, 2.04);
  const frontMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: HOLO_VERTEX,
    fragmentShader: HOLO_FRAGMENT,
  });
  const front = new THREE.Mesh(frontGeo, frontMat);
  front.position.z = 0.028;
  group.add(front);

  // Tier 4 Mythic Stencil-Portal 3D Diorama interior
  let relic: THREE.Object3D | null = null;
  if (card.rarity === 'mythic') {
    const portalMaskGeo = new THREE.PlaneGeometry(1.1, 1.05);
    const portalMaskMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.AlwaysStencilFunc,
      stencilZPass: THREE.ReplaceStencilOp,
    });
    const portalMask = new THREE.Mesh(portalMaskGeo, portalMaskMat);
    portalMask.position.set(0, 0.22, 0.032);
    portalMask.renderOrder = 1;
    group.add(portalMask);

    // Deep room box inside portal
    const roomGeo = new THREE.BoxGeometry(1.16, 1.12, 0.9);
    const roomMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#160d08'),
      side: THREE.BackSide,
      emissive: new THREE.Color('#2a160c'),
      emissiveIntensity: 0.18,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.EqualStencilFunc,
    });
    const room = new THREE.Mesh(roomGeo, roomMat);
    room.position.set(0, 0.22, -0.42);
    room.renderOrder = 2;
    group.add(room);

    // Floating 3D Relic centerpiece inside stencil portal
    const shrineRoot = cachedModel('shrines')?.scene.getObjectByName(`shrine_${card.pantheon}`);
    if (shrineRoot) {
      const shrine = shrineRoot.clone(true);
      shrine.position.set(0, 0.18, -0.38);
      shrine.scale.setScalar(0.5);
      prepareModelMaterials(shrine, { stencilRef: 1 });
      shrine.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) child.renderOrder = 3;
      });
      group.add(shrine);
    }

    const relicRoot = cachedModel('relics')?.scene.getObjectByName(`relic_${card.emblemType}`);
    if (relicRoot) {
      relic = relicRoot.clone(true);
      relic.position.set(0, 0.16, -0.12);
      relic.scale.setScalar(0.38);
      prepareModelMaterials(relic, { stencilRef: 1 });
    } else {
      relic = createProceduralRelicMesh(card.pantheon);
      relic.position.set(0, 0.16, -0.18);
      relic.scale.setScalar(0.62);
      relic.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.renderOrder = 3;
        const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
        mat.stencilWrite = true;
        mat.stencilRef = 1;
        mat.stencilFunc = THREE.EqualStencilFunc;
        mesh.material = mat;
      });
    }
    relic.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) child.renderOrder = 3;
    });
    group.add(relic);
  }

  let targetPitch = 0;
  let targetRoll = 0;
  let curPitch = 0;
  let curRoll = 0;

  return {
    group,
    setTilt(pitchDeg: number, rollDeg: number) {
      targetPitch = Math.max(-22, Math.min(22, pitchDeg));
      targetRoll = Math.max(-22, Math.min(22, rollDeg));
    },
    update(dt: number, elapsed: number) {
      const lerp = 1 - Math.exp(-10 * dt);
      curPitch += (targetPitch - curPitch) * lerp;
      curRoll += (targetRoll - curRoll) * lerp;
      group.rotation.x = THREE.MathUtils.degToRad(curPitch);
      group.rotation.y = THREE.MathUtils.degToRad(curRoll);

      uniforms.uTime.value = elapsed;
      uniforms.uTilt.value.set(curRoll / 22, curPitch / 22);

      if (relic) {
        relic.rotation.y = elapsed * 1.1;
        relic.position.y = 0.16 + Math.sin(elapsed * 2.2) * 0.02;
      }
    },
    dispose() {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      });
    },
  };
}
