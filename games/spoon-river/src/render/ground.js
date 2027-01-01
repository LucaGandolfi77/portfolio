/* The hilltop: two baked materials, turf and gravel, blended by the height of their own blades and pebbles
 * so that the paths crumble into the grass instead of fading. A small map drawn from the paths and the
 * graves says where the gravel lies (red) and where the soil is shaded and worn by a stone (green).
 */
import * as T from '../../vendor/three.js';
import { register } from './assets.js';
import { weatherize } from './surface.js';
import { texture } from './textures.js';

const TILE = 2; // metres
const MAP = 384;

const ramp = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

function groundMap({ size, offsetZ, gravelAt, feet }) {
  const data = new Uint8Array(MAP * MAP * 4);
  const shade = new Float32Array(MAP * MAP).fill(1);
  const step = size / MAP;
  for (const f of feet) {
    const reach = f.r * 1.5 + 0.35;
    const ci = (f.x + size / 2) / step, cj = (f.z - offsetZ + size / 2) / step, n = Math.ceil(reach / step);
    for (let j = Math.max(0, Math.floor(cj - n)); j <= Math.min(MAP - 1, cj + n); j++) {
      for (let i = Math.max(0, Math.floor(ci - n)); i <= Math.min(MAP - 1, ci + n); i++) {
        const d = Math.hypot(i + 0.5 - ci, j + 0.5 - cj) * step;
        shade[j * MAP + i] *= 1 - 0.55 * (1 - ramp(f.r * 0.45, reach, d));
      }
    }
  }
  for (let j = 0; j < MAP; j++) {
    for (let i = 0; i < MAP; i++) {
      const k = (j * MAP + i) * 4;
      data[k] = 255 * gravelAt((i + 0.5) * step - size / 2, (j + 0.5) * step - size / 2 + offsetZ);
      data[k + 1] = 255 * shade[j * MAP + i];
      data[k + 3] = 255;
    }
  }
  const tex = new T.DataTexture(data, MAP, MAP, T.RGBAFormat);
  tex.minFilter = tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** layout: { size, offsetZ, gravelAt(x, z) 0..1, feet: [{x, z, r}] } */
export function createGroundMaterial(layout) {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, envMapIntensity: 0.45 });
  weatherize(mat, { snow: 0.92 });
  const weather = mat.onBeforeCompile;
  const uWhere = { value: groundMap(layout) };
  mat.onBeforeCompile = (shader, renderer) => {
    weather(shader, renderer);
    const opts = { repeat: true, aniso: 8 };
    shader.uniforms.uWhere = uWhere;
    shader.uniforms.uTurf = { value: texture('turf_color', { ...opts, srgb: true }) };
    shader.uniforms.uGravel = { value: texture('gravel_color', { ...opts, srgb: true }) };
    shader.uniforms.uTurfN = { value: texture('turf_normal', opts) };
    shader.uniforms.uGravelN = { value: texture('gravel_normal', opts) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGround = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uTurf, uGravel, uTurfN, uGravelN, uWhere;
        varying vec2 vGround;
        vec3 groundTilt;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 uv = vGround / ${TILE.toFixed(1)};
          vec2 wide = mat2(0.80, 0.60, -0.60, 0.80) * uv * 0.31;
          vec4 turfN = texture2D(uTurfN, uv), gravelN = texture2D(uGravelN, uv);
          // a second, larger and turned copy hides the repetition of the tile
          float blotch = smoothstep(0.3, 0.7, 0.5 + 0.25 * (sin(vGround.x * 0.61 + 1.7 * sin(vGround.y * 0.23)) + cos(vGround.y * 0.53 + 1.3 * sin(vGround.x * 0.31))));
          vec3 turf = mix(texture2D(uTurf, uv).rgb, texture2D(uTurf, wide).rgb, blotch * 0.65);
          vec3 stones = mix(texture2D(uGravel, uv).rgb, texture2D(uGravel, wide * 1.7).rgb, blotch * 0.4);
          vec2 where = texture2D(uWhere, vec2(vGround.x, vGround.y - ${layout.offsetZ.toFixed(1)}) / ${layout.size.toFixed(1)} + 0.5).rg;
          float path = smoothstep(0.32, 0.68, where.r + (gravelN.z - turfN.z) * 0.5 * (1.0 - abs(where.r * 2.0 - 1.0)));
          diffuseColor.rgb *= mix(turf, stones, path) * where.g;
          vec2 tilt = mix(turfN.xy, gravelN.xy, path) * 2.0 - 1.0;
          groundTilt = vec3(tilt.x, 0.0, -tilt.y)${mat.userData.plain ? ' * 0.0' : ''};
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + (viewMatrix * vec4(groundTilt, 0.0)).xyz * exp(-length(vViewPosition) * 0.03));`);
  };
  mat.customProgramCacheKey = () => `spoon-ground-${mat.userData.plain ? 1 : 0}`;
  return register(mat);
}
