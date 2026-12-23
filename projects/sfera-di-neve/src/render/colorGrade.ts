import * as THREE from 'three';
import { clamp, lerp } from '../core/rng';

export type GradePresetId = 'naturale' | 'cinema' | 'polare' | 'caldo';

export interface GradePreset {
  id: GradePresetId;
  label: string;
  description: string;
  exposure: number;
  temperature: number;
  tint: number;
  contrast: number;
  saturation: number;
  lift: [number, number, number];
  gamma: [number, number, number];
  gain: [number, number, number];
  vignette: number;
  grain: number;
  aberration: number;
}

export const GRADE_PRESETS: Record<GradePresetId, GradePreset> = {
  naturale: {
    id: 'naturale',
    label: 'Naturale',
    description: 'Bianco neve pulito, ombre appena blu, grana leggera.',
    exposure: 1.0,
    temperature: 0.0,
    tint: 0.0,
    contrast: 1.04,
    saturation: 1.04,
    lift: [0.0, 0.0, 0.0],
    gamma: [1.0, 1.0, 1.0],
    gain: [1.02, 1.0, 0.98],
    vignette: 0.34,
    grain: 0.045,
    aberration: 0.0012,
  },
  cinema: {
    id: 'cinema',
    label: 'Cinema',
    description: 'Ombre petrolio, luci calde, contrasto deciso e grana 35 mm.',
    exposure: 1.02,
    temperature: 0.05,
    tint: -0.02,
    contrast: 1.16,
    saturation: 0.94,
    lift: [-0.012, 0.004, 0.022],
    gamma: [1.02, 1.0, 0.97],
    gain: [1.07, 1.01, 0.93],
    vignette: 0.52,
    grain: 0.075,
    aberration: 0.0022,
  },
  polare: {
    id: 'polare',
    label: 'Polare',
    description: 'Azzurri profondi, bianchi freddi e bagliore cristallino.',
    exposure: 1.04,
    temperature: -0.12,
    tint: 0.02,
    contrast: 1.08,
    saturation: 0.98,
    lift: [-0.018, 0.006, 0.036],
    gamma: [1.0, 1.02, 1.06],
    gain: [0.94, 1.02, 1.1],
    vignette: 0.44,
    grain: 0.05,
    aberration: 0.0018,
  },
  caldo: {
    id: 'caldo',
    label: 'Caldo',
    description: 'Luci ambrate da camino, verdi morbidi e pelle dorata.',
    exposure: 1.06,
    temperature: 0.14,
    tint: 0.015,
    contrast: 1.02,
    saturation: 1.12,
    lift: [0.014, 0.004, -0.008],
    gamma: [1.04, 1.0, 0.95],
    gain: [1.1, 1.0, 0.88],
    vignette: 0.38,
    grain: 0.05,
    aberration: 0.0014,
  },
};

export const GRADE_IDS = Object.keys(GRADE_PRESETS) as GradePresetId[];

export interface GradeUniformValues {
  uExposure: number;
  uTemperature: number;
  uTint: number;
  uContrast: number;
  uSaturation: number;
  uLift: THREE.Vector3;
  uGamma: THREE.Vector3;
  uGain: THREE.Vector3;
  uVignette: number;
  uGrain: number;
  uAberration: number;
}

export function gradeUniforms(id: GradePresetId): GradeUniformValues {
  const p = GRADE_PRESETS[id] ?? GRADE_PRESETS.naturale;
  return {
    uExposure: p.exposure,
    uTemperature: p.temperature,
    uTint: p.tint,
    uContrast: p.contrast,
    uSaturation: p.saturation,
    uLift: new THREE.Vector3(...p.lift),
    uGamma: new THREE.Vector3(...p.gamma),
    uGain: new THREE.Vector3(...p.gain),
    uVignette: p.vignette,
    uGrain: p.grain,
    uAberration: p.aberration,
  };
}

/** Interpola i valori correnti verso il preset scelto (transizione morbida). */
export function lerpGradeUniforms(
  current: GradeUniformValues,
  target: GradeUniformValues,
  t: number,
): void {
  const k = clamp(t, 0, 1);
  for (const key of [
    'uExposure',
    'uTemperature',
    'uTint',
    'uContrast',
    'uSaturation',
    'uVignette',
    'uGrain',
    'uAberration',
  ] as const) {
    current[key] = lerp(current[key], target[key], k);
  }
  for (const key of ['uLift', 'uGamma', 'uGain'] as const) {
    current[key].set(
      lerp(current[key].x, target[key].x, k),
      lerp(current[key].y, target[key].y, k),
      lerp(current[key].z, target[key].z, k),
    );
  }
}

export const ColorGradeShader = {
  name: 'SferaColorGrade',
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uExposure: { value: 1 },
    uTemperature: { value: 0 },
    uTint: { value: 0 },
    uContrast: { value: 1.04 },
    uSaturation: { value: 1.04 },
    uLift: { value: new THREE.Vector3(0, 0, 0) },
    uGamma: { value: new THREE.Vector3(1, 1, 1) },
    uGain: { value: new THREE.Vector3(1, 1, 1) },
    uVignette: { value: 0.34 },
    uGrain: { value: 0.045 },
    uAberration: { value: 0.0012 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uExposure;
    uniform float uTemperature;
    uniform float uTint;
    uniform float uContrast;
    uniform float uSaturation;
    uniform vec3 uLift;
    uniform vec3 uGamma;
    uniform vec3 uGain;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uAberration;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec2 uv = vUv;
      vec2 centered = uv - 0.5;
      float r2 = dot(centered, centered);
      vec2 off = centered * (uAberration * (0.35 + r2 * 4.5));
      vec3 col;
      col.r = texture2D(tDiffuse, uv + off).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - off).b;

      col *= uExposure;
      // Bilanciamento bianco: temperatura (caldo/freddo) e tinta (magenta/verde).
      col.r *= 1.0 + uTemperature * 0.16 - uTint * 0.04;
      col.g *= 1.0 + uTint * 0.08;
      col.b *= 1.0 - uTemperature * 0.16 - uTint * 0.04;

      // Lift / Gamma / Gain in stile color grading cinematografico.
      col = col * uGain + uLift * (1.0 - col);
      col = pow(max(col, vec3(0.0)), 1.0 / max(uGamma, vec3(0.001)));

      col = (col - 0.5) * uContrast + 0.5;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      // Vignettatura morbida e grana animata.
      float vig = smoothstep(0.86, 0.24, length(centered * vec2(1.03, 1.0)));
      col *= mix(1.0, vig, uVignette);
      float grain = hash(uv * vec2(1920.0, 1080.0) + fract(uTime * 0.37) * 113.7) - 0.5;
      col += grain * uGrain * (0.4 + 0.6 * (1.0 - luma));

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};
