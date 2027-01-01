/* What every surface has in common: one pair of shared uniforms darkens and polishes stone in the rain and
 * lays snow on whatever faces the sky; fine stone grain and a breath of wind are added where asked.
 * Materials opt in through weatherize().
 */
import { texture } from './textures.js';

// uGrain is filled by the first surface that needs it. It is shared with the plain variants too: when a tier comes
// back, three.js reuses the compiled program together with the uniforms of whichever variant ran last.
export const surface = { uWet: { value: 0 }, uCover: { value: 0 }, uTime: { value: 0 }, uSway: { value: 0 }, uGrain: { value: null } };

/** Grain finer than the baked atlas can hold, laid on each face from its world position (no extra UVs). */
const GRAIN = /* glsl */`
  {
    vec3 axis = abs(vWorldNormal), px = dFdx(vWorldPos), py = dFdy(vWorldPos);
    vec2 q, qx, qy; vec3 tu, tv;
    if (axis.y > axis.x && axis.y > axis.z) { q = vWorldPos.xz; qx = px.xz; qy = py.xz; tu = vec3(1, 0, 0); tv = vec3(0, 0, 1); }
    else if (axis.x > axis.z) { q = vWorldPos.zy; qx = px.zy; qy = py.zy; tu = vec3(0, 0, 1); tv = vec3(0, 1, 0); }
    else { q = vWorldPos.xy; qx = px.xy; qy = py.xy; tu = vec3(1, 0, 0); tv = vec3(0, 1, 0); }
    vec3 grain = textureGrad(uGrain, q * 1.3, qx * 1.3, qy * 1.3).xyz;
    float keep = (1.0 - metalnessFactor) * smoothstep(0.25, 0.5, roughnessFactor);
    diffuseColor.rgb *= 1.0 + (grain.z * 2.0 - 1.0) * 0.9 * keep;
    vec2 tilt = (grain.xy * 2.0 - 1.0) * keep * 0.55;
    normal = normalize(normal + (viewMatrix * vec4(tu * tilt.x + tv * tilt.y, 0.0)).xyz);
  }`;

export function weatherize(material, { snow = 1, rim = 0, grain = false, lit = true, cavity = 0, sway = false, soft = sway } = {}) {
  material.userData.features = { snow, rim, grain, lit, cavity, sway, soft };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, surface);
    const f = material.userData.features;
    const withGrain = f.grain && !material.userData.plain;
    if (withGrain) surface.uGrain.value ??= texture('stone_detail', { repeat: true, aniso: 4 });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uWet;\nuniform float uCover;${withGrain ? '\nuniform sampler2D uGrain;\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNormal;' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${withGrain ? GRAIN : ''}
        ${f.cavity ? `#ifdef USE_AOMAP
          diffuseColor.rgb *= mix(1.0, texture2D(aoMap, vAoMapUv).r, ${f.cavity.toFixed(2)});
        #endif` : ''}
        float skyFacing = dot(normalize(normal), (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        diffuseColor.rgb *= 1.0 - uWet * 0.28;
        float snowLayer = uCover * smoothstep(0.35, 0.8, skyFacing) * ${f.snow.toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.83, 0.92), snowLayer);
        ${f.lit ? `roughnessFactor *= 1.0 - uWet * 0.5 * smoothstep(-0.2, 0.7, skyFacing);
        roughnessFactor = mix(roughnessFactor, 0.85, snowLayer);
        metalnessFactor *= 1.0 - snowLayer;` : ''}
        ${f.rim ? `// cool edge light, stronger from above: keeps a dark coat readable against the night
        float edge = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 3.0);
        totalEmissiveRadiance += (diffuseColor.rgb * 0.8 + vec3(0.05, 0.07, 0.11)) * edge * (0.5 + 0.5 * skyFacing) * ${f.rim.toFixed(2)};` : ''}`);
    if (withGrain) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNormal;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n  vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  vWorldNormal = mat3(modelMatrix) * objectNormal;');
    }
    if (f.sway) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uSway;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec3 at = (modelMatrix * vec4(position, 1.0)).xyz;
          float gust = sin(uTime * 1.3 + at.x * 0.35 + at.z * 0.27) + 0.5 * sin(uTime * 2.9 + at.x * 1.1 + at.y * 0.9);
          transformed.xz += vec2(0.022, 0.014) * gust * uSway;`);
    }
    if (f.soft) {
      // both sides of a leaf card are lit like the crown they belong to
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', `
        float faceDirection = 1.0;
        vec3 normal = normalize(vNormal);
        vec3 nonPerturbedNormal = normal;`);
    }
  };
  material.customProgramCacheKey = () => `spoon-${JSON.stringify(material.userData.features)}-${material.userData.plain ? 1 : 0}`;
  return material;
}
