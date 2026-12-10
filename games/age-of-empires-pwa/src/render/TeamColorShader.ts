import * as THREE from 'three';

export interface TeamShaderUniforms {
  uTeamColor: { value: THREE.Color };
  uHitFlash: { value: number };
}

/**
 * Injects classic Age of Empires dynamic Team-Color masking into any
 * MeshStandardMaterial via `onBeforeCompile`.
 *
 * Mask source priority:
 *  1) Texture Alpha channel (BaseColor.a < 0.99 -> mask = 1.0 - alpha) for exported Blender .glb atlas assets
 *  2) Vertex attribute `aTeamMask` (float 0..1) for zero-texture procedural fallback meshes
 *
 * This lets identical `.glb` geometries and textures render in Player Blue, AI Red,
 * or Neutral without duplicating GPU vertex buffers or texture atlases.
 */
export function applyTeamColorShader(
  material: THREE.MeshStandardMaterial,
  teamHexColor: number,
  useVertexMask = true
): TeamShaderUniforms {
  const uniforms: TeamShaderUniforms = {
    uTeamColor: { value: new THREE.Color(teamHexColor) },
    uHitFlash: { value: 0 }
  };

  material.userData.teamUniforms = uniforms;
  material.customProgramCacheKey = () => `rts-team-mask-v1-${useVertexMask ? 'vtx' : 'tex'}`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTeamColor = uniforms.uTeamColor;
    shader.uniforms.uHitFlash = uniforms.uHitFlash;

    if (useVertexMask) {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute float aTeamMask;
          varying float vTeamMask;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vTeamMask = aTeamMask;`
        );
    }

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uTeamColor;
        uniform float uHitFlash;
        ${useVertexMask ? 'varying float vTeamMask;' : ''}`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float teamMaskVal = ${useVertexMask ? 'clamp(vTeamMask, 0.0, 1.0)' : '0.0'};
        #ifdef USE_MAP
          // Exported Blender PBR BaseColor stores team-color mask in inverse alpha (1.0 - alpha)
          float alphaMask = 1.0 - diffuseColor.a;
          teamMaskVal = max(teamMaskVal, smoothstep(0.05, 0.55, alphaMask));
          diffuseColor.a = 1.0;
        #endif
        // Preserve shading luminance while tinting banners, roofs, shields, and tunics
        float baseLuma = max(0.35, dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)));
        vec3 tinted = uTeamColor * (0.65 + baseLuma * 0.55);
        diffuseColor.rgb = mix(diffuseColor.rgb, tinted, teamMaskVal);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.92, 0.85), clamp(uHitFlash, 0.0, 1.0) * 0.65);`
      );
  };

  material.needsUpdate = true;
  return uniforms;
}

/**
 * Helper to tag a BufferGeometry with a uniform `aTeamMask` attribute (0 = natural material, 1 = full team color).
 */
export function setGeometryTeamMask(geometry: THREE.BufferGeometry, maskValue: number): THREE.BufferGeometry {
  const pos = geometry.getAttribute('position');
  const count = pos.count;
  const arr = new Float32Array(count);
  arr.fill(maskValue);
  geometry.setAttribute('aTeamMask', new THREE.BufferAttribute(arr, 1));
  return geometry;
}
