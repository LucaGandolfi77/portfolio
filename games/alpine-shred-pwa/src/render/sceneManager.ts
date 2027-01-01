import * as THREE from 'three';
import { MountainTerrain } from '../engine/terrain';
import { CameraMode, GraphicsPreset, LightingPreset, RiderSnapshot } from '../types';
import { AssetManager } from './assetManager';
import { LIGHTING_PRESETS, LightingConfig } from './lightingPresets';
import { PostFx } from './postFx';
import { SkyEnvironment } from './skyEnvironment';
import { createAlpineSnowMaterial, SnowShaderUniforms } from './snowShader';

/** Real-time effects per graphics preset. Low draws straight to the canvas. */
interface QualityTier {
  maxDpr: number;
  msaa: number;
  ao: boolean;
  post: boolean;
  shadowMap: number;
  environment: boolean;
}

const QUALITY: Record<GraphicsPreset, QualityTier> = {
  low: { maxDpr: 1.0, msaa: 0, ao: false, post: false, shadowMap: 0, environment: false },
  medium: { maxDpr: 1.25, msaa: 2, ao: false, post: true, shadowMap: 1024, environment: true },
  high: { maxDpr: 1.75, msaa: 4, ao: true, post: true, shadowMap: 2048, environment: true }
};

/** True when the browser draws WebGL on the CPU (no usable GPU or driver). */
function isSoftwareRenderer(renderer: THREE.WebGLRenderer): boolean {
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(name);
}

/** Steps taken, one at a time, when a device cannot hold the frame rate. */
const RELIEF_STEPS = [
  { scale: 1, ao: true, shadowEvery: 1 },
  { scale: 0.86, ao: true, shadowEvery: 1 },
  { scale: 0.86, ao: false, shadowEvery: 2 },
  { scale: 0.72, ao: false, shadowEvery: 2 },
  { scale: 0.6, ao: false, shadowEvery: 3 }
] as const;

const AURORA_VERT = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.y += sin(uv.x * 5.0 + uTime * 0.28) * 11.0 + cos(uv.x * 11.0 - uTime * 0.18) * 5.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    gl_Position.z = gl_Position.w * 0.999999; // behind the mountains
  }
`;

const AURORA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;
  void main() {
    float band = smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.42, vUv.y);
    float rays = 0.55 + 0.45 * sin(vUv.x * 58.0 + sin(vUv.x * 9.0 + uTime * 0.35) * 2.2);
    rays *= 0.7 + 0.3 * sin(vUv.x * 17.0 - uTime * 0.22);
    vec3 col = mix(uColorA, uColorB, vUv.x);
    gl_FragColor = vec4(col * rays * band * uOpacity * 0.55, 1.0);
  }
`;

function ridgeNoise(t: number, seed: number): number {
  const base =
    0.5 +
    0.27 * Math.sin(t * Math.PI * 2 * 3 + seed) +
    0.16 * Math.sin(t * Math.PI * 2 * 7 + seed * 2.3) +
    0.09 * Math.sin(t * Math.PI * 2 * 13 + seed * 4.1) +
    0.06 * Math.sin(t * Math.PI * 2 * 23 + seed * 5.7);
  return Math.max(0.16, base);
}

function createRidgeGeometry(radius: number, baseHeight: number, amp: number, seed: number, segments = 96): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = t * Math.PI * 2;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    const top = baseHeight + ridgeNoise(t, seed) * amp;
    positions.push(x, top, z, x, -260, z);
    if (i < segments) {
      const a0 = i * 2;
      indices.push(a0, a0 + 1, a0 + 2, a0 + 2, a0 + 1, a0 + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return geo;
}

function createSoftDiscTexture(inner: string, outer: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, inner);
  g.addColorStop(0.45, outer);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface Snowflake {
  x: number;
  y: number;
  z: number;
  speed: number;
  phase: number;
}

const SNOWFLAKE_COUNT = 280;

/**
 * Core WebGL Scene, Mobile 60 FPS Renderer, Dynamic Chase Camera, and the
 * "Alpenglow Edition" sky: gradient dome, sun/moon, stars, aurora, layered
 * low-poly mountain ranges and live snowfall around the rider.
 */
export class SceneManager {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly snowMaterial: THREE.MeshStandardMaterial;
  private readonly snowUniforms: SnowShaderUniforms;

  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly riderFloodLight: THREE.PointLight;
  private readonly fog: THREE.FogExp2;

  private readonly skyGroup = new THREE.Group();
  private readonly sky = new SkyEnvironment();
  private readonly ridges: THREE.Mesh[] = [];
  private post: PostFx | null = null;
  private frameMs = 16;
  private slowFrames = 0;
  private settleFrames = 90;
  private reliefStep = 0;
  private frameIndex = 0;
  private lastFrameAt = 0;
  /** Tier actually drawn: the player's choice, or Low when the device cannot cope. */
  private tier: GraphicsPreset = 'medium';
  private readonly softwareRendered: boolean;
  private readonly strain = { ms: 0, frames: 0, windows: 0 };
  private readonly lightFocus = new THREE.Vector3();
  private readonly lightMat = new THREE.Matrix4();
  private readonly sunGroup = new THREE.Group();
  private readonly sunDiscMat: THREE.MeshBasicMaterial;
  private readonly sunGlowMat: THREE.SpriteMaterial;
  private readonly starMat: THREE.PointsMaterial;
  private readonly ridgeMats: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial, THREE.MeshBasicMaterial];
  private readonly auroraMats: [THREE.ShaderMaterial, THREE.ShaderMaterial];
  private readonly auroraGroup = new THREE.Group();

  private readonly snowPoints: THREE.Points;
  private readonly snowMat: THREE.PointsMaterial;
  private readonly flakes: Snowflake[] = [];

  private readonly contactShadow: THREE.Mesh;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly terrain: MountainTerrain;

  private cameraMode: CameraMode = 'chase';
  private camPos = new THREE.Vector3(0, 6, 12);
  private camLook = new THREE.Vector3(0, 1, -12);
  private camRoll = 0;
  private shakeAmp = 0;
  private currentPreset: LightingPreset = 'noon';
  private currentCfg: LightingConfig = LIGHTING_PRESETS.noon;
  private readonly prefersReducedMotion =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private envTime = 0;

  private readonly tmpNormal = new THREE.Vector3();
  private readonly zero = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3(0, 1, 0);
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly desiredCamPos = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, terrain: MountainTerrain, graphics: GraphicsPreset = 'medium') {
    this.terrain = terrain;
    this.tier = graphics;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      // With post-processing the scene target carries its own MSAA
      antialias: !QUALITY[graphics].post,
      powerPreference: 'high-performance',
      alpha: false
    });
    this.softwareRendered = isSoftwareRenderer(this.renderer);
    if (this.softwareRendered) this.tier = 'low';
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    // Neutral keeps the Alpenglow palette as authored and only rolls off the highlights
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    // One frame is several passes: counters are reset once per frame in render()
    this.renderer.info.autoReset = false;

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xd3e9fb, 0.0034);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(66, window.innerWidth / Math.max(1, window.innerHeight), 0.3, 560);

    // Single lightweight Directional Sun + hemisphere fill
    this.sunLight = new THREE.DirectionalLight(0xfff4e2, 2.05);
    this.sunLight.position.set(45, 75, 25);
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.06;
    const sc = this.sunLight.shadow.camera;
    sc.left = sc.bottom = -44;
    sc.right = sc.top = 44;
    sc.near = 1;
    sc.far = 260;
    this.scene.add(this.sunLight, this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight(0xc2e6ff, 0x5b7a9c, 0.72);
    this.scene.add(this.hemiLight);

    this.riderFloodLight = new THREE.PointLight(0xcfe6ff, 0, 40, 1.4);
    this.scene.add(this.riderFloodLight);

    /* ── Sky dome, stars, mountains and aurora ── */
    this.skyGroup.add(this.sky.dome);

    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(340 * 3);
    for (let i = 0; i < 340; i++) {
      // Hashed: an even golden-angle spiral reads as dotted lines across the sky
      const az = (Math.abs(Math.sin(i * 127.1 + 3.7) * 43758.5453) % 1) * Math.PI * 2;
      const el = 0.12 + Math.pow(Math.abs(Math.sin(i * 311.7 + 1.3) * 24634.6345) % 1, 1.3) * 1.25;
      const r = 436;
      starPos[i * 3] = Math.cos(az) * Math.cos(el) * r;
      starPos[i * 3 + 1] = Math.sin(el) * r;
      starPos[i * 3 + 2] = Math.sin(az) * Math.cos(el) * r;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xeaf4ff,
      size: 2.2,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
      toneMapped: false
    });
    // Behind the mountains' depth slice
    this.starMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n  gl_Position.z = gl_Position.w * 0.999999;'
      );
    };
    const stars = new THREE.Points(starGeo, this.starMat);
    stars.renderOrder = -28;
    stars.frustumCulled = false;
    this.skyGroup.add(stars);

    const ridgeLayerDefs: Array<[number, number, number, number]> = [
      [402, 46, 92, 1.7],
      [390, 30, 62, 4.2],
      [376, 14, 40, 8.9]
    ];
    const ridgeMats: THREE.MeshBasicMaterial[] = [];
    ridgeLayerDefs.forEach(([radius, base, amp, seed], idx) => {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xb3d1e8,
        side: THREE.DoubleSide,
        toneMapped: false,
        fog: false,
        depthWrite: true
      });
      const ridge = new THREE.Mesh(createRidgeGeometry(radius, base, amp, seed), mat);
      ridge.renderOrder = -22 - idx;
      ridge.frustumCulled = false;
      this.skyGroup.add(ridge);
      this.ridges.push(ridge);
      ridgeMats.push(mat);
    });
    this.ridgeMats = ridgeMats as [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial, THREE.MeshBasicMaterial];

    const auroraA = new THREE.ShaderMaterial({
      vertexShader: AURORA_VERT,
      fragmentShader: AURORA_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uColorA: { value: new THREE.Color(0x35f0b0) },
        uColorB: { value: new THREE.Color(0x5f7dff) }
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false
    });
    const auroraB = auroraA.clone();
    auroraB.uniforms = THREE.UniformsUtils.clone(auroraA.uniforms);
    auroraB.uniforms.uColorA = { value: new THREE.Color(0x5be8ff) };
    auroraB.uniforms.uColorB = { value: new THREE.Color(0xb06bff) };
    this.auroraMats = [auroraA, auroraB];
    const auroraMeshA = new THREE.Mesh(new THREE.PlaneGeometry(430, 54, 36, 4), auroraA);
    auroraMeshA.position.set(-40, 175, -320);
    const auroraMeshB = new THREE.Mesh(new THREE.PlaneGeometry(460, 48, 36, 4), auroraB);
    auroraMeshB.position.set(90, 215, -350);
    auroraMeshB.rotation.y = 0.28;
    auroraMeshA.frustumCulled = false;
    auroraMeshB.frustumCulled = false;
    this.auroraGroup.add(auroraMeshA, auroraMeshB);
    this.skyGroup.add(this.auroraGroup);
    this.scene.add(this.skyGroup);

    /* Sun / moon billboard in world space, following the camera each frame */
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(1, 36),
      new THREE.MeshBasicMaterial({ color: 0xfff6de, side: THREE.DoubleSide, toneMapped: false, fog: false, depthWrite: false })
    );
    this.sunDiscMat = sunDisc.material as THREE.MeshBasicMaterial;
    this.sunDiscMat.transparent = true;
    this.sunDiscMat.opacity = 0.96;
    this.sunDiscMat.depthTest = false;
    sunDisc.renderOrder = -27;
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createSoftDiscTexture('rgba(255,255,255,0.95)', 'rgba(255,255,255,0.35)'),
        color: 0xfff0c8,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        toneMapped: false,
        fog: false
      })
    );
    this.sunGlowMat = glow.material as THREE.SpriteMaterial;
    this.sunGroup.add(sunDisc, glow);
    this.scene.add(this.sunGroup);

    /* Live snowfall around the rider */
    const snowGeo = new THREE.BufferGeometry();
    const snowPos = new Float32Array(SNOWFLAKE_COUNT * 3);
    for (let i = 0; i < SNOWFLAKE_COUNT; i++) {
      const f: Snowflake = {
        x: (Math.random() - 0.5) * 62,
        y: -8 + Math.random() * 34,
        z: -40 + Math.random() * 56,
        speed: 1.6 + Math.random() * 2.8,
        phase: Math.random() * Math.PI * 2
      };
      this.flakes.push(f);
      snowPos[i * 3] = f.x;
      snowPos[i * 3 + 1] = f.y;
      snowPos[i * 3 + 2] = f.z;
    }
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    this.snowMat = new THREE.PointsMaterial({
      map: createSoftDiscTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.55)'),
      color: 0xffffff,
      size: 0.34,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      toneMapped: false,
      fog: false
    });
    this.snowPoints = new THREE.Points(snowGeo, this.snowMat);
    this.snowPoints.frustumCulled = false;
    this.scene.add(this.snowPoints);

    const snow = createAlpineSnowMaterial();
    this.snowMaterial = snow.material;
    this.snowUniforms = snow.uniforms;

    // Crisp ground-projected contact / blob shadow under rider
    const shadowTex = this.createRadialShadowTexture();
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3
    });
    const shadowGeo = new THREE.PlaneGeometry(2.1, 2.5);
    shadowGeo.rotateX(-Math.PI * 0.5);
    this.contactShadow = new THREE.Mesh(shadowGeo, this.shadowMat);
    this.contactShadow.renderOrder = 3;
    this.scene.add(this.contactShadow);

    this.setLighting('noon');
    window.addEventListener('resize', this.handleResize);
  }

  private createRadialShadowTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(10, 26, 52, 0.82)');
    grad.addColorStop(0.55, 'rgba(14, 34, 68, 0.36)');
    grad.addColorStop(1, 'rgba(14, 34, 68, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  public handleResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.post?.setSize(this.renderer.domElement.width, this.renderer.domElement.height);
  };

  /** Baked surfaces: snow relief, rock and the mountain range. Falls back silently. */
  public async loadEnvironment(assets: AssetManager): Promise<void> {
    await Promise.allSettled([
      assets.textures.load('snow_detail').then((t) => {
        this.snowUniforms.uSnowMap.value = t;
      }),
      assets.textures.load('rock_detail').then((t) => {
        this.snowUniforms.uRockMap.value = t;
      }),
      this.sky.loadMountains(assets.loadModel('mountains.glb'), assets.textures).then((ok) => {
        if (!ok || !this.sky.mountains) return;
        this.skyGroup.add(this.sky.mountains);
        for (const ridge of this.ridges) ridge.visible = false;
      })
    ]);
  }

  private applyPixelRatio(): void {
    const q = QUALITY[this.tier];
    const scale = RELIEF_STEPS[this.reliefStep]!.scale;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.maxDpr) * scale);
    this.handleResize();
  }

  /**
   * Keeps phones near 60 FPS: after a sustained slow spell, lower resolution first, then
   * drop ambient occlusion and shadow rate. Resets when the player picks a preset.
   */
  private watchFrameRate(): void {
    const now = performance.now();
    const ms = now - this.lastFrameAt;
    this.lastFrameAt = now;
    if (this.isStruggling(ms)) {
      this.applyTier('low');
      return;
    }
    if (ms > 250 || this.settleFrames > 0) {
      this.settleFrames--;
      return;
    }
    this.frameMs += (ms - this.frameMs) * 0.06;
    this.slowFrames = this.frameMs > 20.5 ? this.slowFrames + 1 : 0;
    if (this.slowFrames > 50 && this.reliefStep < RELIEF_STEPS.length - 1) {
      this.reliefStep++;
      this.slowFrames = 0;
      this.frameMs = 16;
      this.settleFrames = 30;
      this.applyPixelRatio();
    }
  }

  /**
   * True after two straight windows under about 9 FPS: a machine drawing in software or a
   * very old GPU, where small steps are not enough. One-off hitches (shader compilation,
   * a resumed tab) never fill two windows.
   */
  private isStruggling(ms: number): boolean {
    const s = this.strain;
    if (this.tier === 'low' || ms > 5000) {
      s.ms = s.frames = s.windows = 0;
      return false;
    }
    s.ms += ms;
    s.frames++;
    if (s.ms < 1000 || s.frames < 4) return false;
    s.windows = s.ms / s.frames > 110 ? s.windows + 1 : 0;
    s.ms = s.frames = 0;
    return s.windows >= 2;
  }

  public setGraphicsPreset(preset: GraphicsPreset): void {
    // Without a GPU even the first frames of the full pipeline take seconds
    this.applyTier(this.softwareRendered ? 'low' : preset);
  }

  private applyTier(preset: GraphicsPreset): void {
    this.tier = preset;
    this.strain.ms = this.strain.frames = this.strain.windows = 0;
    const q = QUALITY[preset];
    this.reliefStep = 0;
    this.settleFrames = 90;
    this.post?.dispose();
    this.post =
      q.post && PostFx.isSupported(this.renderer)
        ? new PostFx(this.renderer, { samples: q.msaa, ao: q.ao, bloom: true })
        : null;

    this.sunLight.castShadow = q.shadowMap > 0;
    if (q.shadowMap > 0 && this.sunLight.shadow.mapSize.x !== q.shadowMap) {
      this.sunLight.shadow.mapSize.set(q.shadowMap, q.shadowMap);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    this.sky.setClouds(preset !== 'low');
    this.snowUniforms.uDetail.value = preset === 'low' ? 0.8 : 1;
    this.applyLightBalance();
    this.snowUniforms.uSparkleIntensity.value =
      preset === 'low' ? 0.0 : this.currentCfg.sparkle;
    this.applyEnvironmentVisibility();
    this.applyPixelRatio();
  }

  /** Image-based light from the preset's own sky, or a plain hemisphere on Low. */
  private applyLightBalance(): void {
    const cfg = this.currentCfg;
    const ibl = QUALITY[this.tier].environment;
    this.scene.environment = ibl ? this.sky.environment(this.renderer, this.currentPreset) : null;
    this.scene.environmentIntensity = cfg.envIntensity;
    this.hemiLight.intensity = ibl ? cfg.hemiIntensity * 0.34 : cfg.hemiIntensity * 1.25;
    if (this.post) {
      this.post.bloomStrength = cfg.bloom;
      this.post.bloomThreshold = cfg.bloomThreshold;
      this.post.setOcclusionTint(cfg.aoTint);
    }
  }

  public setLighting(preset: LightingPreset): void {
    this.currentPreset = preset;
    const cfg = LIGHTING_PRESETS[preset];
    this.currentCfg = cfg;
    this.scene.background = new THREE.Color(cfg.skyHorizon);
    this.fog.color.setHex(cfg.fogColor);
    this.fog.density = cfg.fogDensity;
    this.renderer.toneMappingExposure = cfg.exposure;

    this.sunLight.color.setHex(cfg.sunLightColor);
    this.sunLight.intensity = cfg.sunLightIntensity;
    this.sunLight.position.copy(cfg.sunDir).multiplyScalar(90);
    this.sunLight.target.position.set(0, 0, 0);

    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);

    this.riderFloodLight.intensity = cfg.nightFlood ? 3.2 : 0;

    this.snowMaterial.color.setHex(cfg.snowTint);
    this.snowUniforms.uSunDir.value.copy(cfg.sunDir);
    this.snowUniforms.uSparkleIntensity.value = this.tier === 'low' ? 0 : cfg.sparkle;
    this.snowUniforms.uRockColor.value.setHex(cfg.rockHex);
    this.snowUniforms.uSnowShadowTint.value.setHex(cfg.shadowTintHex);

    this.snowUniforms.uDyeColor.value.setHex(cfg.dyeColor);
    this.sky.apply(cfg);
    this.applyLightBalance();

    this.sunDiscMat.color.setHex(cfg.sunColor).multiplyScalar(cfg.sunBoost);
    this.sunGlowMat.color.setHex(cfg.sunGlowColor);
    this.starMat.opacity = cfg.starOpacity;

    this.ridgeMats[0].color.setHex(cfg.ridgeFar);
    this.ridgeMats[1].color.setHex(cfg.ridgeMid);
    this.ridgeMats[2].color.setHex(cfg.ridgeNear);

    for (const mat of this.auroraMats) mat.uniforms.uOpacity!.value = cfg.auroraOpacity;
    this.snowMat.opacity = cfg.snowfall;
    this.applyEnvironmentVisibility();
  }

  private applyEnvironmentVisibility(): void {
    const low = this.tier === 'low';
    this.auroraGroup.visible = !low && this.currentCfg.auroraOpacity > 0.02;
    this.snowPoints.visible = this.currentCfg.snowfall > 0.02;
    if (low) this.snowMat.opacity = Math.min(this.snowMat.opacity, 0.45);
  }

  public toggleCameraMode(): CameraMode {
    this.cameraMode = this.cameraMode === 'chase' ? 'close' : 'chase';
    return this.cameraMode;
  }

  public triggerCameraPunch(amount: number): void {
    if (this.prefersReducedMotion) return;
    this.shakeAmp = Math.max(this.shakeAmp, amount);
  }

  public snapCameraToRider(snap: RiderSnapshot): void {
    const back = this.cameraMode === 'chase' ? 9.4 : 6.4;
    const up = this.cameraMode === 'chase' ? 4.25 : 2.9;
    this.camPos.set(
      snap.x - Math.sin(snap.heading) * back,
      snap.y + up,
      snap.z + Math.cos(snap.heading) * back
    );
    this.camLook.set(snap.x + Math.sin(snap.heading) * 11, snap.y + 0.9, snap.z - Math.cos(snap.heading) * 12);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.camera.fov = this.cameraMode === 'chase' ? 66 : 60;
    this.camera.updateProjectionMatrix();
    this.camRoll = 0;
    this.shakeAmp = 0;
    this.aimShadow(snap.x, snap.y, snap.z, snap.heading);
  }

  public update(snap: RiderSnapshot, dt: number): void {
    const groundY = this.terrain.getHeight(snap.x, snap.z);
    this.terrain.getNormal(snap.x, snap.z, this.tmpNormal);
    this.contactShadow.position.set(snap.x, groundY + 0.06, snap.z);
    this.tmpQuat.setFromUnitVectors(this.tmpUp, this.tmpNormal);
    this.contactShadow.quaternion.copy(this.tmpQuat);

    this.aimShadow(snap.x, groundY, snap.z, snap.heading);

    const h = snap.heightAboveSnow;
    const shadowScale = 1.0 + Math.min(1.6, h * 0.14);
    this.contactShadow.scale.set(shadowScale, 1, shadowScale);
    // With a real sun shadow the blob only adds contact depth
    this.shadowMat.opacity = Math.max(0.16, 0.65 - h * 0.042) * (this.sunLight.castShadow ? 0.6 : 1);

    if (this.riderFloodLight.intensity > 0) {
      this.riderFloodLight.position.set(snap.x, snap.y + 6.5, snap.z + 5.0);
    }

    // Dynamic Chase Camera: widens FOV with speed/boost, pulls back in big air
    const isClose = this.cameraMode === 'close';
    const airPullback = Math.min(5.2, h * 0.42);
    const speedFactor = Math.max(0, Math.min(1, (snap.speed - 14) / 28));
    const targetFov = (isClose ? 60 : 66) + speedFactor * 4.5 + (snap.boosting ? 4.5 : 0) + Math.min(2, h * 0.16);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 4.5);
    this.camera.updateProjectionMatrix();

    const distBack = (isClose ? 6.3 : 9.4) + airPullback + (snap.boosting ? 1.3 : 0);
    const heightUp = (isClose ? 2.85 : 4.25) + airPullback * 0.52;

    const fwdX = Math.sin(snap.heading);
    const fwdZ = -Math.cos(snap.heading);
    const rightX = Math.cos(snap.heading);
    const rightZ = Math.sin(snap.heading);
    const leanOffset = snap.carveLean * (isClose ? 0.55 : 1.05);

    this.desiredCamPos.set(
      snap.x - fwdX * distBack + rightX * leanOffset,
      snap.y + heightUp,
      snap.z - fwdZ * distBack + rightZ * leanOffset
    );

    const camGround = this.terrain.getHeight(this.desiredCamPos.x, this.desiredCamPos.z);
    if (this.desiredCamPos.y < camGround + 1.65) {
      this.desiredCamPos.y = camGround + 1.65;
    }

    this.desiredLook.set(
      snap.x + fwdX * 12.0 + rightX * snap.carveLean * 0.8,
      snap.y + 0.8 - Math.min(3.5, h * 0.32),
      snap.z + fwdZ * 12.0
    );

    const posLerp = 1 - Math.exp(-dt * 8.5);
    const lookLerp = 1 - Math.exp(-dt * 11.5);
    this.camPos.lerp(this.desiredCamPos, posLerp);
    this.camLook.lerp(this.desiredLook, lookLerp);

    this.shakeAmp = Math.max(0, this.shakeAmp - dt * 2.6);
    const shake = this.prefersReducedMotion ? 0 : this.shakeAmp;
    const jx = (Math.random() - 0.5) * shake * 0.55;
    const jy = (Math.random() - 0.5) * shake * 0.55;
    const targetRoll = this.prefersReducedMotion
      ? 0
      : snap.carveLean * 0.05 + (snap.state === 'airborne' ? snap.airSpinYaw * 0.004 : 0);
    this.camRoll += (targetRoll - this.camRoll) * Math.min(1, dt * 6);

    this.camera.position.copy(this.camPos);
    this.camera.position.x += jx;
    this.camera.position.y += jy;
    this.camera.lookAt(this.camLook);
    this.camera.rotation.z += this.camRoll + (Math.random() - 0.5) * shake * 0.04;
  }

  private updateWeather(dt: number): void {
    if (!this.snowPoints.visible) return;
    const attr = this.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const t = this.envTime;
    for (let i = 0; i < SNOWFLAKE_COUNT; i++) {
      const f = this.flakes[i]!;
      f.y -= f.speed * dt;
      f.x += Math.sin(t * 0.5 + f.phase) * dt * 1.1;
      if (f.y < -10) {
        f.y = 24 + Math.random() * 4;
        f.x = (Math.random() - 0.5) * 62;
        f.z = -40 + Math.random() * 56;
      }
      arr[i * 3] = f.x;
      arr[i * 3 + 1] = f.y;
      arr[i * 3 + 2] = f.z;
    }
    attr.needsUpdate = true;
    this.snowPoints.position.set(this.camera.position.x, this.camera.position.y, this.camera.position.z);
  }

  /** Call every rendered frame: updates sky, sunlight, weather and draws the scene. */
  public render(dt = 0.016): void {
    this.envTime += dt;
    const cam = this.camera.position;

    this.skyGroup.position.copy(cam);
    this.sky.update(this.envTime);
    for (const mat of this.auroraMats) mat.uniforms.uTime!.value = this.envTime;

    // Sun / moon billboard along the preset direction, always facing the camera
    this.sunGroup.position.copy(cam).addScaledVector(this.currentCfg.sunDir, 414);
    this.sunGroup.quaternion.copy(this.camera.quaternion);
    const discScale = this.currentCfg.sunSize;
    this.sunGroup.children[0]!.scale.setScalar(discScale);
    this.sunGroup.children[1]!.scale.setScalar(discScale * 8.5);

    this.updateWeather(dt);
    this.watchFrameRate();
    this.renderer.info.reset();
    const relief = RELIEF_STEPS[this.reliefStep]!;
    if (this.sunLight.castShadow && this.frameIndex++ % relief.shadowEvery === 0) {
      this.renderer.shadowMap.needsUpdate = true;
    }
    if (this.post) {
      this.post.aoEnabled = relief.ao;
      this.post.render(this.scene, this.camera);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  /** Aim the sun's shadow box just ahead of the rider, snapped to texels so edges never crawl. */
  private aimShadow(x: number, y: number, z: number, heading: number): void {
    if (!this.sunLight.castShadow) return;
    const ahead = 27;
    this.lightFocus.set(x + Math.sin(heading) * ahead, y - ahead * 0.36, z - Math.cos(heading) * ahead);
    this.lightMat.lookAt(this.currentCfg.sunDir, this.zero, this.tmpUp);
    const texel = 88 / this.sunLight.shadow.mapSize.x;
    const inv = this.lightMat.clone().invert();
    this.lightFocus.applyMatrix4(inv);
    this.lightFocus.x = Math.round(this.lightFocus.x / texel) * texel;
    this.lightFocus.y = Math.round(this.lightFocus.y / texel) * texel;
    this.lightFocus.applyMatrix4(this.lightMat);
    this.sunLight.target.position.copy(this.lightFocus);
    this.sunLight.position.copy(this.lightFocus).addScaledVector(this.currentCfg.sunDir, 120);
  }

  /** Light values shared with the trail and the powder spray. */
  public get lighting(): LightingConfig {
    return this.currentCfg;
  }

  /** Graphics tier actually drawn; can be lower than the saved choice. */
  public get drawnTier(): GraphicsPreset {
    return this.tier;
  }

  /** Lighting preset currently active (used by callers/tests). */
  public get activePreset(): LightingPreset {
    return this.currentPreset;
  }
}
