// Shared look: painted surfaces, wind, night glow, see-through in front of the player.
import * as THREE from '../../vendor/three.js';

export const U = {
  time: { value: 0 }, wind: { value: 1 }, glow: { value: 0 }, water: { value: 0 }, wet: { value: 0 },
  peek: { value: new THREE.Vector4(0, 0, 0, 0) }, // player in clip space: x, y, view distance, radius
  aspect: { value: 1 }, grass: { value: new THREE.Color(1, 1, 1) }, snow: { value: 0 }, caustic: { value: 1 }
};
const HEAD = 'uniform float uTime,uWind,uGlow,uAspect,uSnow;uniform vec4 uPeek;varying vec4 vClip;varying float vUp;\n';

function patch(mat, { wind = true, peek = true, ghost = false, snow = false } = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: U.time, uWind: U.wind, uGlow: U.glow, uPeek: U.peek, uAspect: U.aspect, uSnow: U.snow });
    if (ghost) s.uniforms.uTint = mat.userData.tint;
    s.vertexShader = HEAD + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      ${wind ? `if (color.a > .6 && color.a < .9) {
        vec4 wp = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        wp = modelMatrix * wp;
        float b = min(transformed.y * transformed.y * .05 + transformed.y * .035, .1 + transformed.y * .022);
        float g = sin(uTime * 1.3 + wp.x * .35 + wp.z * .22) + .5 * sin(uTime * 3.1 + wp.x * 1.7 + wp.z * 1.1);
        transformed.x += b * uWind * (g + .6); transformed.z += b * uWind * .4 * g;
      }` : ''}`).replace('#include <project_vertex>', '#include <project_vertex>\n vec3 upN = objectNormal;\n#ifdef USE_INSTANCING\n upN = mat3(instanceMatrix) * upN;\n#endif\n vUp = normalize(mat3(modelMatrix) * upN).y;\n vClip = vec4(gl_Position.xyw, -mvPosition.z);');
    s.fragmentShader = HEAD + (ghost ? 'uniform vec3 uTint;\n' : '') + s.fragmentShader.replace('#include <color_fragment>', `
      float flagA = vColor.a; diffuseColor.rgb *= vColor.rgb;
      ${snow ? 'if (uSnow > 0. && (flagA < .4 || flagA > .6)) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9, .93, .97), uSnow * smoothstep(.35, .75, vUp) * .92);' : ''}
      ${peek ? `if (uPeek.w > 0. && vClip.w < uPeek.z - 1.3) {
        vec2 q = vClip.xy / vClip.z - uPeek.xy; q.x *= uAspect;
        float r = length(q) / uPeek.w; ivec2 ip = ivec2(gl_FragCoord.xy) & 3;
        float th = float((ip.x * 2 + ip.y * 7 + (ip.x ^ ip.y) * 5) & 15) / 16.;
        if (r < 1. && th > r * r * 1.1 - .12) discard;
      }` : ''}`).replace('#include <emissivemap_fragment>', `
      if (flagA > .4 && flagA < .6) totalEmissiveRadiance += vColor.rgb * (.22 + uGlow * 1.15);
      ${ghost ? 'totalEmissiveRadiance += uTint;' : ''}`);
  };
  mat.customProgramCacheKey = () => `lag${+wind}${+peek}${+ghost}${+snow}`;
  return mat;
}
export const solid = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { snow: true });
export const leaf = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { snow: true });
export const body = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { wind: false, peek: false });
export const plain = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { peek: false });
export const ghost = (() => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false }); m.userData.tint = { value: new THREE.Color(0, 0, 0) }; return patch(m, { peek: false, ghost: true }); })();

/** Soft additive glow used for lamps at night. */
export function haloTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.42)'); r.addColorStop(0.6, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
