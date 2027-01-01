import * as THREE from 'three';
import { parkGlow } from './materials';

export interface SnowShaderUniforms {
  uSparkleIntensity: { value: number };
  uRockColor: { value: THREE.Color };
  uSnowShadowTint: { value: THREE.Color };
  uSunDir: { value: THREE.Vector3 };
  uDyeColor: { value: THREE.Color };
  uSnowMap: { value: THREE.Texture };
  uRockMap: { value: THREE.Texture };
  uDetail: { value: number };
}

/** 1x1 "flat normal, mid height" stand-in until (or unless) the baked tiles arrive. */
function flatTile(): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Alpine snow: MeshStandardMaterial plus world-space relief.
 *  - groomed piste: corduroy and groomer passes that follow the run
 *  - off-piste: wind ripples and soft lumps at three scales
 *  - exposed rock on sheer banks, dyed piste edges, view-dependent crystals
 * `aPiste` = (metres from the centre line, 1 on groomed snow).
 */
export function createAlpineSnowMaterial(): {
  material: THREE.MeshStandardMaterial;
  uniforms: SnowShaderUniforms;
} {
  const uniforms: SnowShaderUniforms = {
    uSparkleIntensity: { value: 0.72 },
    uRockColor: { value: new THREE.Color(0x374352) },
    uSnowShadowTint: { value: new THREE.Color(0xb8dcf5) },
    uSunDir: { value: new THREE.Vector3(0.55, 0.78, 0.3).normalize() },
    uDyeColor: { value: new THREE.Color(0xff7a2e) },
    uSnowMap: { value: flatTile() },
    uRockMap: { value: flatTile() },
    uDetail: { value: 1 }
  };

  const material = new THREE.MeshStandardMaterial({
    name: 'SNOW',
    color: 0xf4faff,
    roughness: 0.72,
    metalness: 0,
    vertexColors: true
  });

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uParkGlow: parkGlow });

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec2 aPiste;
        varying vec2 vPiste;
        varying vec3 vSnowPos;
        varying vec3 vSnowNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vPiste = aPiste;
        vSnowPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
        vSnowNormal = normalize( mat3( modelMatrix ) * objectNormal );`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSparkleIntensity;
        uniform vec3 uRockColor;
        uniform vec3 uSnowShadowTint;
        uniform vec3 uSunDir;
        uniform vec3 uDyeColor;
        uniform sampler2D uSnowMap;
        uniform sampler2D uRockMap;
        uniform float uDetail;
        uniform float uParkGlow;
        varying vec2 vPiste;
        varying vec3 vSnowPos;
        varying vec3 vSnowNormal;
        vec3 snowReliefN;
        float snowDye;

        vec3 snowHash3( vec2 p ) {
          vec3 q = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) );
          q += dot( q, q.yxz + 33.33 );
          return fract( ( q.xxy + q.yzz ) * q.zyx );
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 baseN = normalize( vSnowNormal );
        float camDist = distance( cameraPosition, vSnowPos );
        float groomed = smoothstep( 0.35, 0.9, vPiste.y );
        vec2 wp = vSnowPos.xz;

        // Three scales of wind-packed relief, turned to hide the tiling
        vec3 s1 = texture2D( uSnowMap, wp * 0.085 ).xyz;
        vec3 s2 = texture2D( uSnowMap, vec2( wp.y * 0.6 + wp.x * 0.8, wp.y * 0.8 - wp.x * 0.6 ) * 0.37 ).xyz;
        vec3 s3 = texture2D( uSnowMap, wp * 1.45 ).xyz;
        float nearK = 1.0 - smoothstep( 10.0, 42.0, camDist );
        vec2 slope = ( s1.xy - 0.5 ) * mix( 0.95, 0.26, groomed )
                   + ( s2.xy - 0.5 ) * mix( 0.75, 0.24, groomed )
                   + ( s3.xy - 0.5 ) * mix( 0.50, 0.40, groomed ) * nearK;

        // Corduroy: fine ridges along the run, faded before they alias
        float lane = vPiste.x;
        float cordPhase = lane * 24.0 + ( s1.z - 0.5 ) * 2.2;
        float cordFade = ( 1.0 - smoothstep( 0.55, 2.0, fwidth( cordPhase ) ) ) * groomed;
        float pass = abs( fract( lane / 4.6 + 0.5 ) - 0.5 ) * 4.6;
        float passSeam = ( 1.0 - smoothstep( 0.05, 0.05 + 0.10 + fwidth( lane ), pass ) ) * groomed;
        slope.x += cos( cordPhase ) * 0.20 * cordFade + passSeam * 0.18 * sign( fract( lane / 4.6 + 0.5 ) - 0.5 );
        slope *= uDetail;
        snowReliefN = normalize( baseN + vec3( slope.x, 0.0, slope.y ) );

        // Base colour carries no painted light: only density and depth of the snowpack
        float hollow = mix( s1.z, s2.z, 0.45 );
        vec3 snowCol = diffuseColor.rgb;
        snowCol *= mix( uSnowShadowTint, vec3( 1.0 ), mix( 0.52, 0.86, groomed ) + ( hollow - 0.5 ) * 0.9 );
        snowCol *= 1.0 - ( 0.5 - 0.5 * sin( cordPhase ) ) * 0.06 * cordFade - passSeam * 0.07;

        // Dyed piste edges: never thinner than ~2 px, so they stay readable at speed
        float edgeD = abs( abs( lane ) - 19.33 );
        float px = fwidth( lane );
        float halfW = max( 0.30, px * 1.15 );
        float isPiste = step( 0.001, abs( vPiste.x ) );
        float dyeLine = ( 1.0 - smoothstep( halfW, halfW + 0.05 + px, edgeD + ( s2.z - 0.5 ) * 0.12 ) ) * isPiste;
        snowCol = mix( snowCol, uDyeColor, dyeLine * 0.94 );
        float lowC = min( snowCol.r, min( snowCol.g, snowCol.b ) );
        float highC = max( snowCol.r, max( snowCol.g, snowCol.b ) );
        snowDye = smoothstep( 0.35, 0.75, ( highC - lowC ) / max( highC, 0.02 ) );

        // Bare rock where the banks get too steep to hold snow
        vec2 ruv = vec2( wp.y + wp.x * 0.35, vSnowPos.y * 1.25 ) * 0.115;
        vec3 r1 = texture2D( uRockMap, ruv ).xyz;
        float rockMask = smoothstep( 0.63, 0.50, baseN.y + ( r1.z - 0.6 ) * 0.22 + ( s1.z - 0.5 ) * 0.18 ) * ( 1.0 - groomed );
        vec3 rockCol = uRockColor * ( 0.45 + 1.05 * r1.z );
        snowReliefN = normalize( mix( snowReliefN, normalize( baseN + vec3( 0.0, r1.y - 0.5, r1.x - 0.5 ) * 1.5 * uDetail ), rockMask ) );
        diffuseColor.rgb = mix( snowCol, rockCol, rockMask );`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = roughness;
        roughnessFactor = mix( roughnessFactor + ( 0.5 - s2.z ) * 0.22 - groomed * 0.08, 0.88, rockMask );`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `normal = normalize( ( viewMatrix * vec4( snowReliefN, 0.0 ) ).xyz );`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * snowDye * ( 0.10 + uParkGlow );`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        // Snow crystals: random facets that flash when they mirror the sun. The cell size
        // follows distance, so a glint stays about one pixel wide.
        if ( uSparkleIntensity > 0.01 && camDist < 60.0 ) {
          float cellScale = 26.0 / exp2( floor( log2( max( camDist, 3.0 ) * 0.34 ) ) );
          vec2 cuv = wp * cellScale;
          vec3 rnd = snowHash3( floor( cuv ) );
          vec3 toCam = normalize( cameraPosition - vSnowPos );
          vec3 facet = normalize( snowReliefN + ( rnd - 0.5 ) * 1.5 );
          float flash = pow( max( dot( facet, normalize( toCam + uSunDir ) ), 0.0 ), 90.0 );
          float dotMask = smoothstep( 0.42, 0.10, length( fract( cuv ) - 0.5 ) );
          float lit = dot( reflectedLight.directDiffuse, vec3( 0.333 ) );
          reflectedLight.directSpecular += vec3( 0.92, 0.97, 1.0 ) * flash * dotMask * step( 0.55, rnd.z ) * lit * uSparkleIntensity * 7.0 * ( 1.0 - rockMask ) * ( 1.0 - smoothstep( 35.0, 60.0, camDist ) );
        }`
      );
  };

  material.customProgramCacheKey = () => 'alpine-snow-v3';
  return { material, uniforms };
}
