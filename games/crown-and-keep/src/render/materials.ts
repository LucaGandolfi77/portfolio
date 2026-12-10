import * as THREE from 'three';

const TEAM_VERTEX_PARS = `
attribute float teamMask;
attribute vec3 aTeamColor;
attribute vec3 aTint;
varying float vTeamMask;
varying vec3 vTeamColor;
varying vec3 vTint;
`;

const TEAM_FRAGMENT_PARS = `
varying float vTeamMask;
varying vec3 vTeamColor;
varying vec3 vTint;
`;

/**
 * One shared Lambert material renders every instanced asset. Team colouring
 * is entirely per-instance: `aTeamColor` plus the vertex `teamMask` channel
 * lets the same geometry render blue, red or neutral without duplicates.
 * `aTint` handles fog dimming and visual variants in the same draw call.
 */
export function createAssetMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    vertexColors: true,
    flatShading: true,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${TEAM_VERTEX_PARS}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vTeamMask = teamMask;
        vTeamColor = aTeamColor;
        vTint = aTint;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${TEAM_FRAGMENT_PARS}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 vertexBase = vec3(1.0);
        #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
          vertexBase = vColor.rgb;
        #endif
        diffuseColor.rgb = mix(diffuseColor.rgb, vTeamColor * vertexBase, clamp(vTeamMask, 0.0, 1.0));
        diffuseColor.rgb *= vTint;`,
      );
  };
  material.customProgramCacheKey = () => 'crown-keep-team-material-v1';
  return material;
}

export interface TerrainUniforms {
  uFogMap: { value: THREE.Texture };
  uMapHalf: { value: number };
  uMapSize: { value: number };
  uFogTexel: { value: number };
  uFogEnabled: { value: number };
}

export function createTerrainMaterial(fogTexture: THREE.Texture, mapSize: number): {
  material: THREE.MeshLambertMaterial;
  uniforms: TerrainUniforms;
} {
  const uniforms: TerrainUniforms = {
    uFogMap: { value: fogTexture },
    uMapHalf: { value: mapSize / 2 },
    uMapSize: { value: mapSize },
    uFogTexel: { value: 1 / mapSize },
    uFogEnabled: { value: 1 },
  };
  const material = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    vertexColors: true,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vWorldXZ;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vWorldXZ = (modelMatrix * vec4(transformed, 1.0)).xz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uFogMap;
        uniform float uMapHalf;
        uniform float uMapSize;
        uniform float uFogTexel;
        uniform float uFogEnabled;
        varying vec2 vWorldXZ;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 fogUv = (vWorldXZ + vec2(uMapHalf)) / uMapSize;
        float fogSample =
          texture2D(uFogMap, fogUv).r * 0.44 +
          texture2D(uFogMap, fogUv + vec2(uFogTexel, 0.0)).r * 0.14 +
          texture2D(uFogMap, fogUv - vec2(uFogTexel, 0.0)).r * 0.14 +
          texture2D(uFogMap, fogUv + vec2(0.0, uFogTexel)).r * 0.14 +
          texture2D(uFogMap, fogUv - vec2(0.0, uFogTexel)).r * 0.14;
        float fogVisible = smoothstep(0.6, 0.95, fogSample);
        float fogExplored = smoothstep(0.08, 0.4, fogSample);
        vec3 litGround = diffuseColor.rgb;
        vec3 shroud = mix(vec3(0.02, 0.028, 0.026), litGround * 0.4, 0.72);
        vec3 unseen = vec3(0.012, 0.016, 0.015);
        diffuseColor.rgb = mix(unseen, shroud, fogExplored);
        diffuseColor.rgb = mix(diffuseColor.rgb, litGround, fogVisible);
        diffuseColor.rgb = mix(diffuseColor.rgb, litGround, 1.0 - uFogEnabled);`,
      );
  };
  material.customProgramCacheKey = () => 'crown-keep-terrain-fog-v1';
  return { material, uniforms };
}

export function createBlobShadowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(0,0,0,0.55)');
    gradient.addColorStop(0.55, 'rgba(0,0,0,0.3)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

export function createFogTexture(mapSize: number): {
  texture: THREE.DataTexture;
  data: Uint8Array;
} {
  const data = new Uint8Array(mapSize * mapSize);
  const texture = new THREE.DataTexture(data, mapSize, mapSize, THREE.RedFormat, THREE.UnsignedByteType);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return { texture, data };
}

/** Colour of the instance highlight used for selection rings. */
export function selectionColor(owner: 0 | 1, hostile = false): THREE.Color {
  if (hostile) return new THREE.Color(0xff6557).convertSRGBToLinear();
  return new THREE.Color(owner === 0 ? 0x9fe9ff : 0xffa89b).convertSRGBToLinear();
}
