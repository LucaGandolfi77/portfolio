import * as THREE from 'three';
import { RiderSkin } from '../types';
import { TextureLibrary } from './textureLibrary';

/** Night Park glow, shared by every painted surface (0 by day). */
export const parkGlow = { value: 0 };

/** Maps exported for glTF UVs (v down): the green channel flips, as GLTFLoader does. */
const GLTF_NORMAL_SCALE = new THREE.Vector2(1, -1);

/** Painted metal, polymer, wood, textiles and banners: one trim sheet, one material. */
export async function createTrimMaterial(lib: TextureLibrary): Promise<THREE.MeshStandardMaterial> {
  const t = await lib.loadAll(['trim_albedo', 'trim_normal', 'trim_orm'] as const);
  const mat = new THREE.MeshStandardMaterial({
    name: 'TRIM',
    map: t.trim_albedo,
    normalMap: t.trim_normal,
    normalScale: GLTF_NORMAL_SCALE.clone(),
    aoMap: t.trim_orm,
    roughnessMap: t.trim_orm,
    metalnessMap: t.trim_orm,
    roughness: 1,
    metalness: 1,
    vertexColors: true,
    side: THREE.DoubleSide
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uParkGlow = parkGlow;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uParkGlow;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Saturated paint is fluorescent: it lights up the park at night
        float paintLow = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
        float paintHigh = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
        totalEmissiveRadiance += diffuseColor.rgb * smoothstep(0.35, 0.8, (paintHigh - paintLow) / max(paintHigh, 0.02)) * uParkGlow;`
      );
  };
  mat.customProgramCacheKey = () => 'alpine-trim-v1';
  return mat;
}

export async function createRockMaterial(lib: TextureLibrary): Promise<THREE.MeshStandardMaterial> {
  const t = await lib.loadAll(['rock_albedo', 'rock_normal', 'rock_orm'] as const);
  return new THREE.MeshStandardMaterial({
    name: 'ROCK',
    map: t.rock_albedo,
    normalMap: t.rock_normal,
    normalScale: GLTF_NORMAL_SCALE.clone(),
    aoMap: t.rock_orm,
    roughnessMap: t.rock_orm,
    metalness: 0,
    roughness: 1
  });
}

/**
 * Conifer branches: baked needles and snow on light cards. Normals describe the crown
 * volume, so both faces of a card share the same lighting and undersides go darker.
 */
export async function createPineMaterial(lib: TextureLibrary): Promise<THREE.MeshStandardMaterial> {
  const t = await lib.loadAll(['pine_albedo', 'pine_relief'] as const);
  const mat = new THREE.MeshStandardMaterial({
    name: 'PINE',
    map: t.pine_albedo,
    normalMap: t.pine_relief,
    normalScale: new THREE.Vector2(0.8, -0.8),
    roughness: 0.8,
    metalness: 0,
    vertexColors: true,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    shadowSide: THREE.DoubleSide
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <normal_fragment_begin>',
        THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 relief = texture2D( normalMap, vNormalMapUv ).xyz;
        vec2 reliefXY = ( relief.xy * 2.0 - 1.0 ) * normalScale;
        normal = normalize( tbn * vec3( reliefXY, sqrt( max( 0.05, 1.0 - dot( reliefXY, reliefXY ) ) ) ) );`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb *= gl_FrontFacing ? 1.0 : 0.42;`
      )
      .replace(
        '#include <aomap_fragment>',
        `float branchAO = mix( 0.45, 1.0, relief.z );
        reflectedLight.indirectDiffuse *= branchAO;
        reflectedLight.directDiffuse *= mix( 0.75, 1.0, relief.z );
        reflectedLight.indirectSpecular *= branchAO * 0.4;`
      );
  };
  mat.customProgramCacheKey = () => 'alpine-pine-v1';
  return mat;
}

export interface KitMaterial {
  material: THREE.MeshStandardMaterial;
  applySkin: (skin: RiderSkin) => void;
}

/**
 * Rider cloth and gear. Baked albedo is neutral where the kit decides the colour:
 * mask R/G/B = jacket / accent / pants on the body, board / accent on the gear.
 */
export async function createKitMaterial(lib: TextureLibrary, kind: 'body' | 'gear'): Promise<KitMaterial> {
  const t = await lib.loadAll(['rider_albedo', 'rider_normal', 'rider_orm', 'rider_mask'] as const);
  const colors = [new THREE.Color(), new THREE.Color(), new THREE.Color()];
  const material = new THREE.MeshStandardMaterial({
    name: kind === 'body' ? 'RIDER' : 'GEAR',
    map: t.rider_albedo,
    normalMap: t.rider_normal,
    normalScale: GLTF_NORMAL_SCALE.clone(),
    aoMap: t.rider_orm,
    roughnessMap: t.rider_orm,
    metalnessMap: t.rider_orm,
    roughness: 1,
    metalness: 1,
    envMapIntensity: 1.15
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uKitMask = { value: t.rider_mask };
    shader.uniforms.uKit = { value: colors };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uKitMask;
        uniform vec3 uKit[3];`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 kitMask = texture2D( uKitMask, vMapUv ).rgb;
        float kitRest = max( 0.0, 1.0 - kitMask.r - kitMask.g - kitMask.b );
        diffuseColor.rgb *= kitMask.r * uKit[0] + kitMask.g * uKit[1] + kitMask.b * uKit[2] + vec3( kitRest );`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Soft rim keeps the silhouette readable against snow and night sky
        float rim = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 );
        totalEmissiveRadiance += diffuseColor.rgb * ( 0.05 + rim * 0.22 );`
      );
  };
  material.customProgramCacheKey = () => 'alpine-kit-v1';
  return {
    material,
    applySkin: (skin) => {
      colors[0]!.setHex(kind === 'body' ? skin.jacketHex : skin.boardHex);
      colors[1]!.setHex(skin.accentHex);
      colors[2]!.setHex(skin.pantsHex);
    }
  };
}
