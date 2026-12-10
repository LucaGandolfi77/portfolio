// Four simplified Gerstner waves, shared by the water shader and by the code that floats the hulls.
import { TAU } from '../sim/math.ts';

export interface Wave { dx: number; dz: number; length: number; amp: number; speed: number }

function wave(angle: number, length: number, amp: number): Wave {
  return { dx: Math.sin(angle), dz: Math.cos(angle), length, amp, speed: Math.sqrt((9.8 * length) / TAU) };
}

export const WAVES: Wave[] = [wave(0.35, 96, 0.55), wave(1.25, 57, 0.32), wave(-0.7, 31, 0.17), wave(2.4, 17, 0.08)];

export function waveHeight(x: number, z: number, time: number): number {
  let y = 0;
  for (const w of WAVES) y += w.amp * Math.sin((TAU / w.length) * (w.dx * x + w.dz * z - w.speed * time));
  return y;
}

const f = (n: number) => n.toFixed(5);

/** GLSL: `vec3 gerstner(vec2 p, float t, float fade, out vec3 normal)` returns the displacement. */
export const GERSTNER_GLSL = /* glsl */ `
vec3 gerstner(vec2 p, float t, float fade, out vec3 normal) {
  vec3 d = vec3(0.0);
  vec3 n = vec3(0.0, 1.0, 0.0);
${WAVES.map((w) => `  {
    vec2 dir = vec2(${f(w.dx)}, ${f(w.dz)});
    float k = ${f(TAU / w.length)};
    float a = ${f(w.amp)} * fade;
    float ph = k * (dot(dir, p) - ${f(w.speed)} * t);
    float c = cos(ph), s = sin(ph);
    d.xz += dir * (0.55 * a * c);
    d.y += a * s;
    n.xz -= dir * (k * a * c);
    n.y -= 0.55 * k * a * s;
  }`).join('\n')}
  normal = normalize(n);
  return d;
}
`;
