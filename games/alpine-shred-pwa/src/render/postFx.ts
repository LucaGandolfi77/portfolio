import * as THREE from 'three';

export interface PostFxOptions {
  samples: number;
  ao: boolean;
  bloom: boolean;
}

const QUAD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4( position.xy, 0.0, 1.0 );
  }
`;

/** Contact shadows from depth only: no second geometry pass. */
const AO_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tDepth;
  uniform mat4 uInvProj;
  uniform vec2 uTexel;
  uniform float uProjScale;

  vec3 viewPos( vec2 uv ) {
    float d = textureLod( tDepth, uv, 0.0 ).x;
    vec4 p = uInvProj * vec4( uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0 );
    return p.xyz / p.w;
  }

  void main() {
    vec3 p = viewPos( vUv );
    if ( -p.z > 90.0 ) { gl_FragColor = vec4( 1.0 ); return; }
    // Normal from the nearest neighbours: keeps silhouettes clean
    vec3 r = viewPos( vUv + vec2( uTexel.x, 0.0 ) ) - p;
    vec3 l = p - viewPos( vUv - vec2( uTexel.x, 0.0 ) );
    vec3 u = viewPos( vUv + vec2( 0.0, uTexel.y ) ) - p;
    vec3 b = p - viewPos( vUv - vec2( 0.0, uTexel.y ) );
    vec3 n = normalize( cross( abs( r.z ) < abs( l.z ) ? r : l, abs( u.z ) < abs( b.z ) ? u : b ) );

    const float RADIUS = 0.85;
    float rPix = clamp( RADIUS * uProjScale / -p.z, 3.0, 64.0 );
    float noise = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
    float occ = 0.0;
    for ( int i = 0; i < 10; i++ ) {
      float fi = ( float( i ) + 0.5 ) / 10.0;
      float a = fi * 15.08 + noise * 6.2832;
      vec3 q = viewPos( vUv + vec2( cos( a ), sin( a ) ) * sqrt( fi ) * rPix * uTexel ) - p;
      float d2 = dot( q, q );
      float fall = max( 0.0, 1.0 - d2 / ( RADIUS * RADIUS ) );
      occ += fall * max( 0.0, dot( q, n ) / sqrt( d2 + 0.0004 ) - 0.13 );
    }
    float ao = max( 0.0, 1.0 - occ / 10.0 * 3.4 );
    gl_FragColor = vec4( mix( ao, 1.0, smoothstep( 45.0, 90.0, -p.z ) ), clamp( -p.z / 90.0, 0.0, 1.0 ), 0.0, 1.0 );
  }
`;

const AO_BLUR_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tAO;
  uniform vec2 uTexel;
  void main() {
    vec2 c = texture2D( tAO, vUv ).xy;
    float sum = 0.0, w = 0.0;
    for ( int y = -2; y < 2; y++ ) for ( int x = -2; x < 2; x++ ) {
      vec2 s = texture2D( tAO, vUv + ( vec2( float( x ), float( y ) ) + 0.5 ) * uTexel ).xy;
      float k = max( 0.02, 1.0 - abs( s.y - c.y ) * 90.0 );
      sum += s.x * k; w += k;
    }
    gl_FragColor = vec4( sum / w, c.y, 0.0, 1.0 );
  }
`;

const DOWN_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tSrc;
  uniform vec2 uTexel;
  uniform float uThreshold;
  vec3 tap( vec2 o ) { return min( texture2D( tSrc, vUv + o * uTexel ).rgb, vec3( 12.0 ) ); }
  void main() {
    vec3 c = tap( vec2( -1.0 ) ) + tap( vec2( 1.0, -1.0 ) ) + tap( vec2( -1.0, 1.0 ) ) + tap( vec2( 1.0 ) );
    c *= 0.25;
    if ( uThreshold > 0.0 ) {
      // Only real light sources pass: sun, lamps, neon paint, sparks and crystals, not plain snow
      float l = max( c.r, max( c.g, c.b ) );
      c *= smoothstep( uThreshold, uThreshold * 1.6, l );
    }
    gl_FragColor = vec4( c, 1.0 );
  }
`;

const UP_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tSrc;
  uniform vec2 uTexel;
  uniform float uGain;
  void main() {
    vec3 c = texture2D( tSrc, vUv ).rgb * 4.0;
    c += ( texture2D( tSrc, vUv + vec2( uTexel.x, 0.0 ) ).rgb + texture2D( tSrc, vUv - vec2( uTexel.x, 0.0 ) ).rgb
         + texture2D( tSrc, vUv + vec2( 0.0, uTexel.y ) ).rgb + texture2D( tSrc, vUv - vec2( 0.0, uTexel.y ) ).rgb ) * 2.0;
    c += texture2D( tSrc, vUv + uTexel ).rgb + texture2D( tSrc, vUv - uTexel ).rgb
       + texture2D( tSrc, vUv + vec2( uTexel.x, -uTexel.y ) ).rgb + texture2D( tSrc, vUv + vec2( -uTexel.x, uTexel.y ) ).rgb;
    gl_FragColor = vec4( c / 16.0 * uGain, 1.0 );
  }
`;

const COMPOSITE_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tScene;
  uniform sampler2D tBloom;
  uniform sampler2D tAO;
  uniform float uBloom;
  uniform float uAO;
  uniform vec3 uAOTint;
  void main() {
    vec3 c = texture2D( tScene, vUv ).rgb;
    #ifdef USE_AO
      float ao = mix( 1.0, texture2D( tAO, vUv ).x, uAO );
      c *= mix( uAOTint, vec3( 1.0 ), ao );
    #endif
    #ifdef USE_BLOOM
      c += texture2D( tBloom, vUv ).rgb * uBloom;
    #endif
    vec2 q = vUv - 0.5;
    c *= 1.0 - dot( q, q ) * 0.22;
    gl_FragColor = vec4( c, 1.0 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // Half a code value of noise: no banding across the sky
    gl_FragColor.rgb += ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5 ) / 255.0;
  }
`;

const BLOOM_LEVELS = 5;

/**
 * Small purpose-built pipeline: MSAA scene -> half-res AO -> bloom pyramid -> one
 * composite with tone mapping. Cheaper on phones than a stack of full-screen passes.
 */
export class PostFx {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly opts: PostFxOptions;
  private readonly sceneRT: THREE.WebGLRenderTarget;
  private readonly aoRT: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] | null = null;
  private readonly mips: THREE.WebGLRenderTarget[] = [];
  private readonly quad: THREE.Mesh;
  private readonly quadScene = new THREE.Scene();
  private readonly quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly aoMat: THREE.ShaderMaterial;
  private readonly aoBlurMat: THREE.ShaderMaterial;
  private readonly downMat: THREE.ShaderMaterial;
  private readonly upMat: THREE.ShaderMaterial;
  private readonly outMat: THREE.ShaderMaterial;
  public aoEnabled = true;
  public bloomStrength = 0.5;
  public bloomThreshold = 1.25;

  public static isSupported(renderer: THREE.WebGLRenderer): boolean {
    return renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  }

  constructor(renderer: THREE.WebGLRenderer, opts: PostFxOptions) {
    this.renderer = renderer;
    this.opts = opts;
    const half = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false };
    this.sceneRT = new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      samples: opts.samples,
      generateMipmaps: false
    });
    if (opts.ao) {
      this.sceneRT.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
      const rg = { depthBuffer: false, generateMipmaps: false };
      this.aoRT = [new THREE.WebGLRenderTarget(4, 4, rg), new THREE.WebGLRenderTarget(4, 4, rg)];
    }
    if (opts.bloom) {
      for (let i = 0; i < BLOOM_LEVELS; i++) this.mips.push(new THREE.WebGLRenderTarget(4, 4, half));
    }

    const make = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, additive = false) =>
      new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader,
        uniforms,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        transparent: additive,
        blending: additive ? THREE.AdditiveBlending : THREE.NoBlending
      });
    this.aoMat = make(AO_FRAG, {
      tDepth: { value: this.sceneRT.depthTexture },
      uInvProj: { value: new THREE.Matrix4() },
      uTexel: { value: new THREE.Vector2() },
      uProjScale: { value: 1 }
    });
    this.aoBlurMat = make(AO_BLUR_FRAG, { tAO: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.downMat = make(DOWN_FRAG, {
      tSrc: { value: null },
      uTexel: { value: new THREE.Vector2() },
      uThreshold: { value: 0 }
    });
    this.upMat = make(UP_FRAG, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uGain: { value: 1 } }, true);
    this.outMat = make(COMPOSITE_FRAG, {
      tScene: { value: this.sceneRT.texture },
      tBloom: { value: this.mips[0]?.texture ?? null },
      tAO: { value: this.aoRT?.[1].texture ?? null },
      uBloom: { value: 0.5 },
      uAO: { value: 1 },
      uAOTint: { value: new THREE.Color(0.1, 0.16, 0.3) }
    });
    this.outMat.toneMapped = true;
    if (opts.ao) this.outMat.defines.USE_AO = '';
    if (opts.bloom) this.outMat.defines.USE_BLOOM = '';

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.outMat);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  public setOcclusionTint(hex: number): void {
    this.outMat.uniforms.uAOTint!.value.setHex(hex);
  }

  /** Size in device pixels. */
  public setSize(w: number, h: number): void {
    this.sceneRT.setSize(w, h);
    this.aoRT?.forEach((rt) => rt.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)));
    this.mips.forEach((rt, i) => rt.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
  }

  private pass(mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null): void {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCam);
  }

  public render(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    const r = this.renderer;
    r.setRenderTarget(this.sceneRT);
    r.render(scene, camera);

    const autoClear = r.autoClear;
    const shadowAuto = r.shadowMap.autoUpdate;
    r.autoClear = false;
    r.shadowMap.autoUpdate = false;

    if (this.aoRT) {
      if (this.aoEnabled) {
        const [raw, smooth] = this.aoRT;
        const u = this.aoMat.uniforms;
        u.uInvProj!.value.copy(camera.projectionMatrixInverse);
        u.uTexel!.value.set(1 / raw.width, 1 / raw.height);
        u.uProjScale!.value = (raw.height * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        this.pass(this.aoMat, raw);
        this.aoBlurMat.uniforms.tAO!.value = raw.texture;
        this.aoBlurMat.uniforms.uTexel!.value.set(1 / raw.width, 1 / raw.height);
        this.pass(this.aoBlurMat, smooth);
      }
      this.outMat.uniforms.uAO!.value = this.aoEnabled ? 1 : 0;
    }

    if (this.opts.bloom) {
      let src: THREE.WebGLRenderTarget = this.sceneRT;
      for (let i = 0; i < this.mips.length; i++) {
        const u = this.downMat.uniforms;
        u.tSrc!.value = src.texture;
        u.uTexel!.value.set(1 / src.width, 1 / src.height);
        u.uThreshold!.value = i === 0 ? this.bloomThreshold : 0;
        this.pass(this.downMat, this.mips[i]!);
        src = this.mips[i]!;
      }
      for (let i = this.mips.length - 1; i > 0; i--) {
        const s = this.mips[i]!;
        this.upMat.uniforms.tSrc!.value = s.texture;
        this.upMat.uniforms.uTexel!.value.set(1 / s.width, 1 / s.height);
        this.pass(this.upMat, this.mips[i - 1]!);
      }
      this.outMat.uniforms.uBloom!.value = this.bloomStrength;
    }
    this.pass(this.outMat, null);
    r.autoClear = autoClear;
    r.shadowMap.autoUpdate = shadowAuto;
  }

  public dispose(): void {
    this.sceneRT.depthTexture?.dispose();
    this.sceneRT.dispose();
    this.aoRT?.forEach((rt) => rt.dispose());
    this.mips.forEach((rt) => rt.dispose());
    for (const m of [this.aoMat, this.aoBlurMat, this.downMat, this.upMat, this.outMat]) m.dispose();
    this.quad.geometry.dispose();
  }
}
