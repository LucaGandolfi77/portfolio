/* Weather on every surface: one pair of shared uniforms darkens and polishes stone in the rain and
 * lays snow on whatever faces the sky. Materials opt in through weatherize().
 */
export const surface = { uWet: { value: 0 }, uCover: { value: 0 } };

export function weatherize(material, { snow = 1, rim = 0 } = {}) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uWet = surface.uWet;
    shader.uniforms.uCover = surface.uCover;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWet;\nuniform float uCover;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float skyFacing = dot(normalize(normal), (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        diffuseColor.rgb *= 1.0 - uWet * 0.28;
        roughnessFactor *= 1.0 - uWet * 0.5 * smoothstep(-0.2, 0.7, skyFacing);
        float snowLayer = uCover * smoothstep(0.35, 0.8, skyFacing) * ${snow.toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.83, 0.92), snowLayer);
        roughnessFactor = mix(roughnessFactor, 0.85, snowLayer);
        ${rim ? `// cool edge light, stronger from above: keeps a dark coat readable against the night
        float edge = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 3.0);
        totalEmissiveRadiance += (diffuseColor.rgb * 0.8 + vec3(0.05, 0.07, 0.11)) * edge * (0.5 + 0.5 * skyFacing) * ${rim.toFixed(2)};` : ''}`);
  };
  material.customProgramCacheKey = () => `spoon-weather-${snow}-${rim}`;
  return material;
}
