import * as THREE from 'three';
import { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { LightingConfig } from './lightingPresets';
import { TextureLibrary } from './textureLibrary';

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = ( modelMatrix * vec4( position, 0.0 ) ).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
  }
`;

const SKY_FRAG = /* glsl */ `
  varying vec3 vDir;
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uBottom;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uSunGlow;
  uniform vec3 uCloudLit;
  uniform vec3 uCloudShade;
  uniform float uCloud;
  uniform float uTime;
  uniform vec3 uGround;
  uniform vec3 uFill;

  float hash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
  float vnoise( vec2 p ) {
    vec2 i = floor( p ), f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( hash( i ), hash( i + vec2( 1, 0 ) ), f.x ), mix( hash( i + vec2( 0, 1 ) ), hash( i + vec2( 1, 1 ) ), f.x ), f.y );
  }
  float fbm( vec2 p ) {
    float a = 0.5, s = 0.0;
    for ( int i = 0; i < 4; i++ ) { s += a * vnoise( p ); p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p; a *= 0.5; }
    return s;
  }

  void main() {
    vec3 d = normalize( vDir );
    float up = clamp( d.y, 0.0, 1.0 );
    vec3 col = mix( uHorizon, uTop, pow( up, 0.52 ) );
    col = mix( uBottom, col, smoothstep( -0.16, 0.035, d.y ) );
    float sd = max( dot( d, uSunDir ), 0.0 );
    float halo = pow( sd, 900.0 ) * 3.0 + pow( sd, 160.0 ) * 0.9 + pow( sd, 18.0 ) * 0.34 + pow( sd, 3.0 ) * 0.14;
    #ifdef CLOUDS
      if ( d.y > 0.02 && uCloud > 0.0 ) {
        // Long wind-drawn streaks on a flat layer
        vec2 p = d.xz / ( d.y + 0.16 ) * vec2( 1.1, 2.6 ) + vec2( uTime * 0.006, 0.0 );
        float n = fbm( p + fbm( p * 0.5 + 7.3 ) * 1.3 );
        float cover = smoothstep( 1.0 - uCloud, 1.34 - uCloud, n + 0.20 ) * smoothstep( 0.02, 0.16, d.y );
        cover *= 1.0 - 0.9 * smoothstep( 0.90, 0.99, sd );
        float thick = smoothstep( 0.45, 0.85, fbm( p * 1.7 + 3.1 ) );
        vec3 cc = mix( uCloudLit, uCloudShade, thick * 0.75 );
        cc += uSunColor * ( pow( sd, 7.0 ) * 0.26 + pow( sd, 40.0 ) * 0.3 ) * uSunGlow * ( 1.0 - thick * 0.7 );
        col = mix( col, cc, cover * 0.85 );
        halo *= 1.0 - cover * 0.55;
      }
    #endif
    col += uSunColor * halo * uSunGlow;
    #ifdef ENVIRONMENT
      // Softer, cooler fill than the visible sky, so shade keeps its own hue on white snow
      col = mix( col, uFill * ( 0.35 + 0.65 * dot( col, vec3( 0.333 ) ) / 0.5 ), 0.55 );
      // Light bounced by the snowfield
      col = mix( col, uGround, smoothstep( 0.02, -0.10, d.y ) );
    #endif
    gl_FragColor = vec4( col, 1.0 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const MOUNTAIN_VERT = /* glsl */ `
  #define MOUNTAIN_NEAR 150.0
  varying vec2 vUv;
  varying vec3 vPos;
  varying float vAO;
  void main() {
    vUv = uv;
    vPos = position;
    vAO = color.r;
    gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
    // Own depth slice at the far end, always behind the piste. Near ranges must still hide
    // far ones, so the slice is spread over the distances the mountains really span:
    // squeezing the camera's own depth in here left ~10 distinct values and they flickered.
    float w = max( gl_Position.w, 1.0 );
    float z01 = 0.99999 - 0.00007 * min( MOUNTAIN_NEAR / w, 1.0 );
    gl_Position.z = ( z01 * 2.0 - 1.0 ) * gl_Position.w;
  }
`;

const MOUNTAIN_FRAG = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vPos;
  varying float vAO;
  uniform sampler2D tRelief;
  uniform vec3 uLightDir;
  uniform vec3 uLight;
  uniform vec3 uShade;
  uniform vec3 uGlow;
  uniform vec3 uHazeFar;
  uniform vec3 uHazeLow;
  uniform vec3 uForest;
  uniform vec3 uRock;
  uniform float uHaze;
  void main() {
    vec3 t = texture2D( tRelief, vUv ).xyz;
    vec3 n = vec3( t.x * 2.0 - 1.0, 0.0, t.y * 2.0 - 1.0 );
    n.y = sqrt( max( 0.02, 1.0 - dot( n.xz, n.xz ) ) );
    float sun = smoothstep( -0.05, 0.85, dot( n, uLightDir ) );
    vec3 albedo = mix( uForest, uRock, smoothstep( 0.05, 0.5, t.z ) );
    albedo = mix( albedo, vec3( 0.93, 0.96, 1.0 ), smoothstep( 0.42, 0.70, t.z ) );
    float ao = mix( 0.45, 1.0, vAO );
    vec3 c = albedo * ( uShade * ao * ( 0.72 + 0.28 * n.y ) + uLight * sun * mix( 0.7, 1.0, vAO ) );
    // Alpenglow: the last light only reaches the high crests
    c += albedo * uGlow * smoothstep( 10.0, 105.0, vPos.y ) * ( 0.35 + 0.65 * sun );
    // Aerial perspective: thicker with distance, pooling in the valley
    float r = length( vPos.xz );
    float far = smoothstep( 205.0, 440.0, r );
    float low = smoothstep( 18.0, -150.0, vPos.y );
    c = mix( c, uHazeFar, far * uHaze );
    c = mix( c, uHazeLow, low * 0.8 );
    gl_FragColor = vec4( c, 1.0 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Sky dome, baked mountain range and the image-based light derived from them. */
export class SkyEnvironment {
  public readonly dome: THREE.Mesh;
  public mountains: THREE.Mesh | null = null;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly envMat: THREE.ShaderMaterial;
  private readonly mountainMat: THREE.ShaderMaterial;
  private readonly envScene = new THREE.Scene();
  private readonly envCache = new Map<string, THREE.Texture>();
  private pmrem: THREE.PMREMGenerator | null = null;

  constructor() {
    const uniforms = {
      uTop: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uBottom: { value: new THREE.Color() },
      uSunColor: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunGlow: { value: 1 },
      uCloudLit: { value: new THREE.Color() },
      uCloudShade: { value: new THREE.Color() },
      uCloud: { value: 0.4 },
      uTime: { value: 0 },
      uGround: { value: new THREE.Color() },
      uFill: { value: new THREE.Color() }
    };
    const base = { vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false };
    this.skyMat = new THREE.ShaderMaterial({ ...base, uniforms, defines: { CLOUDS: '' } });
    this.envMat = new THREE.ShaderMaterial({ ...base, uniforms, defines: { CLOUDS: '', ENVIRONMENT: '' }, toneMapped: false });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(460, 32, 18), this.skyMat);
    this.dome.renderOrder = -30;
    this.dome.frustumCulled = false;
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 18), this.envMat));

    this.mountainMat = new THREE.ShaderMaterial({
      vertexShader: MOUNTAIN_VERT,
      fragmentShader: MOUNTAIN_FRAG,
      vertexColors: true,
      fog: false,
      side: THREE.DoubleSide,
      uniforms: {
        tRelief: { value: null },
        uLightDir: { value: new THREE.Vector3(0, 1, 0) },
        uLight: { value: new THREE.Color() },
        uShade: { value: new THREE.Color() },
        uGlow: { value: new THREE.Color() },
        uHazeFar: { value: new THREE.Color() },
        uHazeLow: { value: new THREE.Color() },
        uForest: { value: new THREE.Color() },
        uRock: { value: new THREE.Color() },
        uHaze: { value: 0.5 }
      }
    });
  }

  /** Swap the flat fallback ridges for the baked range. Returns false if assets are missing. */
  public async loadMountains(gltf: Promise<GLTF>, lib: TextureLibrary): Promise<boolean> {
    try {
      const [model, relief] = await Promise.all([gltf, lib.load('mountain_relief')]);
      relief.wrapT = THREE.ClampToEdgeWrapping;
      let found: THREE.Mesh | null = null;
      model.scene.traverse((o) => {
        if (!found && o instanceof THREE.Mesh) found = o;
      });
      if (!found) return false;
      const src = found as THREE.Mesh;
      this.mountainMat.uniforms.tRelief!.value = relief;
      this.mountains = new THREE.Mesh(src.geometry, this.mountainMat);
      this.mountains.frustumCulled = false;
      this.mountains.renderOrder = -20;
      return true;
    } catch {
      return false;
    }
  }

  public setClouds(on: boolean): void {
    const has = 'CLOUDS' in this.skyMat.defines;
    if (has === on) return;
    if (on) this.skyMat.defines.CLOUDS = '';
    else delete this.skyMat.defines.CLOUDS;
    this.skyMat.needsUpdate = true;
  }

  public apply(cfg: LightingConfig): void {
    const u = this.skyMat.uniforms;
    u.uTop!.value.setHex(cfg.skyTop);
    u.uHorizon!.value.setHex(cfg.skyHorizon);
    u.uBottom!.value.setHex(cfg.skyBottom);
    u.uSunColor!.value.setHex(cfg.sunGlowColor);
    u.uSunDir!.value.copy(cfg.sunDir);
    u.uSunGlow!.value = cfg.sunGlow;
    u.uCloudLit!.value.setHex(cfg.cloudLit);
    u.uCloudShade!.value.setHex(cfg.cloudShade);
    u.uCloud!.value = cfg.cloudCover;
    u.uGround!.value.setHex(cfg.groundBounce).multiplyScalar(cfg.groundBounceGain);

    u.uFill!.value.setHex(cfg.hemiSky);

    const m = this.mountainMat.uniforms;
    m.uLightDir!.value.copy(cfg.ridgeLightDir);
    m.uLight!.value.setHex(cfg.ridgeLight).multiplyScalar(cfg.ridgeLightGain);
    m.uShade!.value.setHex(cfg.ridgeShade);
    m.uGlow!.value.setHex(cfg.ridgeGlow).multiplyScalar(cfg.ridgeGlowGain);
    m.uHazeFar!.value.setHex(cfg.ridgeFar);
    m.uHazeLow!.value.setHex(cfg.ridgeLow);
    m.uForest!.value.setHex(cfg.ridgeForest);
    m.uRock!.value.setHex(cfg.ridgeRock);
    m.uHaze!.value = cfg.ridgeHaze;
  }

  /** Prefiltered environment of the current sky, built once per preset. */
  public environment(renderer: THREE.WebGLRenderer, key: string): THREE.Texture {
    let tex = this.envCache.get(key);
    if (!tex) {
      this.pmrem ??= new THREE.PMREMGenerator(renderer);
      tex = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 50).texture;
      this.envCache.set(key, tex);
    }
    return tex;
  }

  public update(time: number): void {
    this.skyMat.uniforms.uTime!.value = time;
  }
}
