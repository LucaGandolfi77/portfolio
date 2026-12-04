import * as THREE from 'three';
import type { CardDef } from '../data/cards.ts';
import type { CardFlair } from '../core/pack-sim.ts';
import { PANTHEONS } from '../data/pantheons.ts';
import { getCardArtTexture } from './card-art-gen.ts';
import { createProceduralRelicMesh } from './fallback-meshes.ts';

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
varying vec2 vUv;
varying vec3 vNormalView;

vec3 spectral(float x) {
  return 0.5 + 0.5 * cos(6.28318 * (x + vec3(0.0, 0.33, 0.67)));
}

void main() {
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
  };

  // Card backing slab
  const slabGeo = new THREE.BoxGeometry(1.52, 2.12, 0.05);
  const slabMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pal.darkHex),
    metalness: 0.85,
    roughness: 0.22,
  });
  const slab = new THREE.Mesh(slabGeo, slabMat);
  group.add(slab);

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
  let relic: THREE.Group | null = null;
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
      color: new THREE.Color(pal.darkHex),
      side: THREE.BackSide,
      emissive: new THREE.Color(pal.primaryHex),
      emissiveIntensity: 0.35,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.EqualStencilFunc,
    });
    const room = new THREE.Mesh(roomGeo, roomMat);
    room.position.set(0, 0.22, -0.42);
    room.renderOrder = 2;
    group.add(room);

    // Floating 3D Relic centerpiece inside stencil portal
    relic = createProceduralRelicMesh(card.pantheon);
    relic.position.set(0, 0.22, -0.25);
    relic.scale.setScalar(0.92);
    relic.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.renderOrder = 3;
        const mat = (m.material as THREE.MeshStandardMaterial).clone();
        mat.stencilWrite = true;
        mat.stencilRef = 1;
        mat.stencilFunc = THREE.EqualStencilFunc;
        m.material = mat;
      }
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
        relic.position.y = 0.22 + Math.sin(elapsed * 2.2) * 0.03;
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
