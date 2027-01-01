/* One picture, two ways to develop it. In Low quality every material is tone mapped on its own, straight
 * to the screen. In Medium and High the scene is first drawn in linear light, then bloom, contact shadows
 * and the film curve are applied to the whole frame (post.js). Skies, ridges and fog are mixed in display
 * colours, so here they are carried back through the film curve to come out exactly as they were painted.
 */
import * as T from '../../vendor/three.js';

export const film = { uLinear: { value: 0 }, uExposure: { value: 1 } };

/** GLSL: `toScene(displayLinear)`, for shaders that paint in display colours. */
export const FILM_GLSL = /* glsl */`
  uniform float uLinear;
  uniform float uExposure;
  vec3 toScene(vec3 c) {
    if (uLinear < 0.5) return c;
    const mat3 outInv = mat3(0.643038, 0.059269, 0.005962, 0.311187, 0.931436, 0.063929, 0.045775, 0.009295, 0.930118);
    const mat3 inInv = mat3(1.764741, -0.147028, -0.036337, -0.675778, 1.160252, -0.162436, -0.088963, -0.013224, 1.198773);
    vec3 y = clamp(outInv * c, 0.0, 0.985);
    vec3 a = 1.0 - 0.983729 * y;
    vec3 b = 0.0245786 - 0.4329510 * y;
    vec3 v = (-b + sqrt(b * b + 4.0 * a * (0.000090537 + 0.238081 * y))) / (2.0 * a);
    return max(inInv * v, 0.0) * 0.6 / uExposure;
  }
`;

const OUT_INV = new T.Matrix3().set(0.643038, 0.311187, 0.045775, 0.059269, 0.931436, 0.009295, 0.005962, 0.063929, 0.930118);
const IN_INV = new T.Matrix3().set(1.764741, -0.675778, -0.088963, -0.147028, 1.160252, -0.013224, -0.036337, -0.162436, 1.198773);
const v = new T.Vector3();
const undo = y => {
  const c = Math.min(0.985, Math.max(0, y));
  const a = 1 - 0.983729 * c, b = 0.0245786 - 0.4329510 * c;
  return (-b + Math.sqrt(b * b + 4 * a * (0.000090537 + 0.238081 * c))) / (2 * a);
};

/** The same journey for a colour held in JavaScript (fog, background). */
export function toScene(color) {
  if (film.uLinear.value < 0.5) return color;
  v.set(color.r, color.g, color.b).applyMatrix3(OUT_INV);
  v.set(undo(v.x), undo(v.y), undo(v.z)).applyMatrix3(IN_INV).multiplyScalar(0.6 / film.uExposure.value);
  return color.setRGB(Math.max(0, v.x), Math.max(0, v.y), Math.max(0, v.z));
}
