import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import type { QualityProfile } from '../core/quality';
import {
  ColorGradeShader,
  GRADE_PRESETS,
  gradeUniforms,
  lerpGradeUniforms,
  type GradePresetId,
  type GradeUniformValues,
} from './colorGrade';

export interface PostFXState {
  bloom: boolean;
  dof: boolean;
  grade: GradePresetId;
  bloomStrength: number;
  dofMaxBlur: number;
}

/**
 * Post-processing chain:
 *   RenderPass → BokehPass (depth of field) → UnrealBloomPass (emissive glow)
 *   → OutputPass (ACES tone mapping + sRGB) → ColorGradePass (LGG, white
 *   balance, contrast, saturation, vignette, grain, chromatic aberration).
 */
export class PostFX {
  readonly composer: EffectComposer;
  readonly renderPass: RenderPass;
  readonly bokehPass: BokehPass;
  readonly bloomPass: UnrealBloomPass;
  readonly outputPass: OutputPass;
  readonly gradePass: ShaderPass;

  private profile: QualityProfile;
  private wantBloom = true;
  private wantDof = true;
  private currentGrade: GradePresetId = 'naturale';
  private targetGrade: GradePresetId = 'naturale';
  private readonly currentUniforms: GradeUniformValues;
  private readonly targetUniforms: GradeUniformValues;
  private time = 0;
  private width = 1;
  private height = 1;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    profile: QualityProfile,
    width: number,
    height: number,
  ) {
    this.profile = profile;
    this.width = width;
    this.height = height;
    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.bokehPass = new BokehPass(scene, camera, {
      focus: 8.6,
      aperture: 0.00046,
      maxblur: profile.dofMaxBlur,
    });
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      profile.bloomStrength,
      0.55,
      0.9,
    );
    this.outputPass = new OutputPass();
    this.gradePass = new ShaderPass(
      new THREE.ShaderMaterial({
        name: ColorGradeShader.name,
        uniforms: THREE.UniformsUtils.clone(ColorGradeShader.uniforms),
        vertexShader: ColorGradeShader.vertexShader,
        fragmentShader: ColorGradeShader.fragmentShader,
      }),
    );
    this.currentUniforms = gradeUniforms('naturale');
    this.targetUniforms = gradeUniforms('naturale');
    this.applyUniforms(this.currentUniforms);
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bokehPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);
    this.composer.addPass(this.gradePass);
    this.applyProfile(profile);
  }

  private applyUniforms(values: GradeUniformValues): void {
    const u = this.gradePass.uniforms;
    u.uExposure!.value = values.uExposure;
    u.uTemperature!.value = values.uTemperature;
    u.uTint!.value = values.uTint;
    u.uContrast!.value = values.uContrast;
    u.uSaturation!.value = values.uSaturation;
    (u.uLift!.value as THREE.Vector3).copy(values.uLift);
    (u.uGamma!.value as THREE.Vector3).copy(values.uGamma);
    (u.uGain!.value as THREE.Vector3).copy(values.uGain);
    u.uVignette!.value = values.uVignette;
    u.uGrain!.value = values.uGrain;
    u.uAberration!.value = values.uAberration;
  }

  private copyUniformValues(src: GradeUniformValues, dst: GradeUniformValues): void {
    dst.uExposure = src.uExposure;
    dst.uTemperature = src.uTemperature;
    dst.uTint = src.uTint;
    dst.uContrast = src.uContrast;
    dst.uSaturation = src.uSaturation;
    dst.uVignette = src.uVignette;
    dst.uGrain = src.uGrain;
    dst.uAberration = src.uAberration;
    dst.uLift.copy(src.uLift);
    dst.uGamma.copy(src.uGamma);
    dst.uGain.copy(src.uGain);
  }

  setSize(width: number, height: number, dpr: number): void {
    this.width = width;
    this.height = height;
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);
  }

  private get bokehU(): Record<string, { value: number }> {
    return this.bokehPass.uniforms as Record<string, { value: number }>;
  }

  /** Applica il preset qualità: forza/limita bloom e DOF e aggiorna i parametri. */
  applyProfile(profile: QualityProfile): void {
    this.profile = profile;
    this.bloomPass.strength = profile.bloomStrength;
    this.bokehU['maxblur']!.value = profile.dofMaxBlur;
    this.bokehPass.enabled = this.wantDof && profile.dof;
    this.bloomPass.enabled = this.wantBloom && profile.bloom;
  }

  setBloom(on: boolean): void {
    this.wantBloom = on;
    this.bloomPass.enabled = on && this.profile.bloom;
  }

  setDof(on: boolean): void {
    this.wantDof = on;
    this.bokehPass.enabled = on && this.profile.dof;
  }

  setGrade(id: GradePresetId, instant = false): void {
    if (!GRADE_PRESETS[id]) return;
    this.targetGrade = id;
    const values = gradeUniforms(id);
    this.copyUniformValues(values, this.targetUniforms);
    if (instant) {
      this.currentGrade = id;
      this.copyUniformValues(values, this.currentUniforms);
      this.applyUniforms(this.currentUniforms);
    }
  }

  setFocus(distance: number, aperture = 0.00046): void {
    this.bokehU['focus']!.value = distance;
    this.bokehU['aperture']!.value = aperture;
  }

  update(dt: number, time: number, focusDistance: number): void {
    this.time = time;
    this.setFocus(focusDistance);
    this.gradePass.uniforms.uTime!.value = time;
    if (this.currentGrade !== this.targetGrade) {
      const k = 1 - Math.exp(-4.2 * Math.min(0.05, dt));
      lerpGradeUniforms(this.currentUniforms, this.targetUniforms, k);
      this.applyUniforms(this.currentUniforms);
      const done = Math.abs(this.currentUniforms.uExposure - this.targetUniforms.uExposure) < 0.0005;
      if (done) {
        this.currentGrade = this.targetGrade;
        this.copyUniformValues(this.targetUniforms, this.currentUniforms);
        this.applyUniforms(this.currentUniforms);
      }
    }
  }

  render(): void {
    this.composer.render();
  }

  get state(): PostFXState {
    return {
      bloom: this.bloomPass.enabled,
      dof: this.bokehPass.enabled,
      grade: this.targetGrade,
      bloomStrength: this.bloomPass.strength,
      dofMaxBlur: this.bokehU['maxblur']!.value,
    };
  }

  get size(): [number, number] {
    return [this.width, this.height];
  }

  dispose(): void {
    this.composer.dispose();
    this.bokehPass.dispose();
    this.bloomPass.dispose();
    this.outputPass.dispose();
    this.gradePass.dispose();
  }
}
