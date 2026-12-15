import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';

interface ActMood {
  tint: [number, number, number];
  bloom: number;
  vignette: number;
  aberration: number;
  saturation: number;
}

const MOODS: Record<string, ActMood> = {
  atto1: { tint: [1.04, 0.95, 1.0], bloom: 0.25, vignette: 0.42, aberration: 0.0018, saturation: 1.06 },
  atto2: { tint: [0.94, 1.0, 1.1], bloom: 0.26, vignette: 0.38, aberration: 0.0014, saturation: 1.07 },
  atto3: { tint: [0.97, 1.0, 1.06], bloom: 0.22, vignette: 0.38, aberration: 0.0012, saturation: 1.04 },
  atto4: { tint: [0.9, 1.0, 1.1], bloom: 0.32, vignette: 0.46, aberration: 0.0018, saturation: 1.05 },
  atto5: { tint: [1.06, 0.96, 1.03], bloom: 0.3, vignette: 0.36, aberration: 0.0016, saturation: 1.12 },
  atto6: { tint: [1.05, 1.0, 0.95], bloom: 0.24, vignette: 0.34, aberration: 0.001, saturation: 1.06 },
};

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uTint: { value: new THREE.Vector3(1, 1, 1) },
    uVignette: { value: 0.4 },
    uGrain: { value: 0.03 },
    uAberration: { value: 0.001 },
    uSaturation: { value: 1.02 },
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
    uniform vec3 uTint;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uAberration;
    uniform float uSaturation;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 center = vUv - 0.5;
      float dist = length(center);
      vec2 shift = center * dist * uAberration;
      float r = texture2D(tDiffuse, vUv + shift).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - shift).b;
      vec3 color = vec3(r, g, b);

      // gentle filmic contrast curve
      color = color / (color * 0.24 + 0.78);
      color = mix(vec3(dot(color, vec3(0.299, 0.587, 0.114))), color, uSaturation);
      color *= uTint;

      // vignette
      float vig = smoothstep(0.92, 0.28, dist);
      color *= mix(1.0 - uVignette, 1.0, vig);

      // animated film grain
      float grain = hash(vUv * vec2(1920.0, 1080.0) + fract(uTime * 7.13)) - 0.5;
      color += grain * uGrain * (1.0 - dist * 0.8);

      gl_FragColor = vec4(max(color, 0.0), 1.0);
    }
  `,
};

export class PostFX {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly grade: ShaderPass;
  private readonly fxaa: ShaderPass;
  private low = false;
  private width = 1;
  private height = 1;
  private pixelRatio = 1;
  private currentActId = 'atto3';

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    this.renderer = renderer;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.composer = new EffectComposer(renderer);
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.composer.setSize(this.width, this.height);

    const renderPass = new RenderPass(scene, camera);
    this.composer.addPass(renderPass);

    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      0.34,
      0.58,
      1.02,
    );
    this.composer.addPass(this.bloom);

    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);

    this.composer.addPass(new OutputPass());

    this.fxaa = new ShaderPass(FXAAShader);
    this.fxaa.material.uniforms.resolution.value.set(1 / this.width, 1 / this.height);
    this.composer.addPass(this.fxaa);
    this.applyMood();
  }

  setAct(actId: string): void {
    if (!MOODS[actId]) return;
    this.currentActId = actId;
    this.applyMood();
  }

  private applyMood(): void {
    const mood = MOODS[this.currentActId] ?? MOODS.atto3;
    const uniforms = this.grade.uniforms;
    (uniforms.uTint.value as THREE.Vector3).set(mood.tint[0], mood.tint[1], mood.tint[2]);
    uniforms.uVignette.value = mood.vignette;
    uniforms.uAberration.value = this.low ? 0 : mood.aberration * 0.7;
    uniforms.uSaturation.value = mood.saturation;
    this.bloom.strength = this.low ? 0 : mood.bloom;
    this.fxaa.enabled = !this.low;
  }

  setLow(low: boolean): void {
    this.low = low;
    this.applyMood();
  }

  setSize(width: number, height: number, pixelRatio: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.pixelRatio = pixelRatio;
    const effective = lowOrOne(this.low, pixelRatio);
    this.composer.setPixelRatio(effective);
    this.composer.setSize(this.width, this.height);
    this.bloom.setSize(this.width, this.height);
    const bufferWidth = Math.max(1, Math.floor(this.width * effective));
    const bufferHeight = Math.max(1, Math.floor(this.height * effective));
    this.fxaa.material.uniforms.resolution.value.set(1 / bufferWidth, 1 / bufferHeight);
  }

  render(time: number, actId?: string): void {
    if (actId && actId !== this.currentActId) {
      this.setAct(actId);
    }
    const uniforms = this.grade.uniforms;
    uniforms.uTime.value = time;
    uniforms.uGrain.value = this.low ? 0.016 : 0.026;
    const mood = MOODS[this.currentActId] ?? MOODS.atto3;
    this.bloom.strength = this.low ? 0 : mood.bloom;
    this.composer.render();
  }

  get isLow(): boolean {
    return this.low;
  }

  get bloomEnabled(): boolean {
    return !this.low;
  }
}

function lowOrOne(low: boolean, pixelRatio: number): number {
  return low ? 1 : Math.min(pixelRatio, 1.75);
}
