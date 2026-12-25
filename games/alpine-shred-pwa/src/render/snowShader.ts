import * as THREE from 'three';

export interface SnowShaderUniforms {
  uSparkleIntensity: { value: number };
  uRockColor: { value: THREE.Color };
  uSnowShadowTint: { value: THREE.Color };
  uSunDir: { value: THREE.Vector3 };
}

/**
 * Lightweight stylized Alpine Snow Material using MeshStandardMaterial + onBeforeCompile.
 * Features:
 *  - Slope-based blending (bright groomed snow on pistes vs exposed dark alpine rock on steep cliffs)
 *  - Subtle view-dependent specular snow-sparkle glitter
 *  - Subtle groomed piste corduroy & cool-blue alpine shadows
 *  - Native Three.js exponential distance fog & single directional sun light support
 */
export function createAlpineSnowMaterial(): {
  material: THREE.MeshStandardMaterial;
  uniforms: SnowShaderUniforms;
} {
  const uniforms: SnowShaderUniforms = {
    uSparkleIntensity: { value: 0.72 },
    uRockColor: { value: new THREE.Color(0x374352) },
    uSnowShadowTint: { value: new THREE.Color(0xb8dcf5) },
    uSunDir: { value: new THREE.Vector3(0.55, 0.78, 0.3).normalize() }
  };

  const material = new THREE.MeshStandardMaterial({
    color: 0xf4faff,
    roughness: 0.84,
    metalness: 0.02,
    vertexColors: true,
    flatShading: false
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSparkleIntensity = uniforms.uSparkleIntensity;
    shader.uniforms.uRockColor = uniforms.uRockColor;
    shader.uniforms.uSnowShadowTint = uniforms.uSnowShadowTint;
    shader.uniforms.uSunDir = uniforms.uSunDir;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vAlpineWorldPos;
        varying vec3 vAlpineWorldNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 wpAlpine = modelMatrix * vec4(transformed, 1.0);
        vAlpineWorldPos = wpAlpine.xyz;
        vAlpineWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSparkleIntensity;
        uniform vec3 uRockColor;
        uniform vec3 uSnowShadowTint;
        uniform vec3 uSunDir;
        varying vec3 vAlpineWorldPos;
        varying vec3 vAlpineWorldNormal;

        float snowHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Slope-based snow vs exposed alpine cliff rock blending (only steep cliffs)
        float slopeUp = clamp(vAlpineWorldNormal.y, 0.0, 1.0);
        float rockMask = smoothstep(0.58, 0.40, slopeUp);

        // Subtle corduroy grooming lines in snow
        float corduroy = sin(vAlpineWorldPos.x * 3.5) * 0.018;
        vec3 snowCol = diffuseColor.rgb + vec3(corduroy);

        // Cool-blue tint on steeper snow slopes
        float coolShadow = smoothstep(0.95, 0.72, slopeUp) * 0.25;
        snowCol = mix(snowCol, uSnowShadowTint, coolShadow);

        // Blend dark alpine rock onto sheer cliffs
        diffuseColor.rgb = mix(snowCol, uRockColor, rockMask);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Subtle sunlit snow-sparkle glints (tiny diamond dots, never flat tiles)
        float isSnow = smoothstep(0.62, 0.80, vAlpineWorldNormal.y);
        vec3 viewDirW = normalize(cameraPosition - vAlpineWorldPos);
        vec2 sparkCoord = vAlpineWorldPos.xz * 2.6 + viewDirW.xz * 1.1;
        vec2 sparkCell = floor(sparkCoord);
        float h = snowHash(sparkCell);
        float sparkDot = smoothstep(0.16, 0.01, length(fract(sparkCoord) - 0.5));
        float glint = step(0.972, h) * sparkDot * max(0.0, dot(normalize(vAlpineWorldNormal), normalize(uSunDir + viewDirW)));
        totalEmissiveRadiance += vec3(0.85, 0.95, 1.0) * glint * uSparkleIntensity * isSnow * 0.85;`
      );
  };

  material.customProgramCacheKey = () => 'alpine-snow-v2';

  return { material, uniforms };
}
