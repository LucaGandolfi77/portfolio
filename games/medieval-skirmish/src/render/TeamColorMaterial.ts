import * as THREE from 'three';

/**
 * Minimal structural type for the object Three hands to `onBeforeCompile`.
 * Keeping it local avoids depending on a type that is not re-exported by every
 * Three.js release, while remaining compatible with the real shader object.
 */
export interface ShaderLike {
  uniforms: Record<string, { value: unknown }>;
  vertexShader: string;
  fragmentShader: string;
}

/**
 * Lambert material with team recolouring driven by the instanced `aTeamMask`
 * attribute. Team-owned parts (banners, shields, tunics, roofs) are tinted
 * toward the team colour; everything else keeps its authored vertex colour.
 *
 * When used on an InstancedMesh, Three supplies `vColor` from `instanceColor`
 * (set to TEAM_COLOR by GameRenderer) and that value wins over the uniform.
 * Non-instanced meshes (e.g. the placement ghost) use `uTeamColor` instead.
 */
export class TeamColorMaterial extends THREE.MeshLambertMaterial {
  private readonly teamTint = new THREE.Color(0xffffff);

  constructor(params: THREE.MeshLambertMaterialParameters = {}) {
    super({ vertexColors: true, ...params });
  }

  get colorValue(): THREE.Color {
    return this.teamTint;
  }

  /** Update both the cached uniform value and a live compiled shader. */
  setTeamColor(hex: number): void {
    this.teamTint.setHex(hex);
    const shader = this.userData.shader as ShaderLike | undefined;
    if (shader && shader.uniforms.uTeamColor) {
      shader.uniforms.uTeamColor.value = this.teamTint;
    }
  }

  override onBeforeCompile(shader: unknown): void {
    // Three passes a richer object; the narrow local interface is all we touch.
    const sh = shader as ShaderLike;
    sh.uniforms.uTeamColor = { value: this.teamTint };

    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aTeamMask;\nvarying float vTeamMask;',
      )
      .replace(
        '#include <color_vertex>',
        '#include <color_vertex>\nvTeamMask = aTeamMask;',
      );

    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uTeamColor;\nvarying float vTeamMask;',
      )
      .replace(
        '#include <color_fragment>',
        [
          '#include <color_fragment>',
          'vec3 msTeamColor = uTeamColor;',
          '#ifdef USE_INSTANCING_COLOR',
          '  msTeamColor = vColor.rgb;',
          '#endif',
          'diffuseColor.rgb = mix(diffuseColor.rgb, msTeamColor, clamp(vTeamMask, 0.0, 1.0) * 0.85);',
        ].join('\n'),
      );

    this.userData.shader = sh;
  }

  override customProgramCacheKey(): string {
    return 'medieval-skirmish-teamcolor-v1';
  }
}
