import * as THREE from 'three';
import { MountainTerrain } from '../engine/terrain';
import { CameraMode, GraphicsPreset, LightingPreset, RiderSnapshot } from '../types';
import { createAlpineSnowMaterial, SnowShaderUniforms } from './snowShader';

interface LightingConfig {
  skyTop: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunDir: THREE.Vector3;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sparkle: number;
  rockHex: number;
  shadowTintHex: number;
}

const LIGHTING_PRESETS: Record<LightingPreset, LightingConfig> = {
  noon: {
    skyTop: 0x4da6ff,
    fogColor: 0xbce3ff,
    fogDensity: 0.0044,
    sunColor: 0xfff8eb,
    sunIntensity: 1.95,
    sunDir: new THREE.Vector3(0.55, 0.8, 0.35).normalize(),
    hemiSky: 0x99d6ff,
    hemiGround: 0x45698f,
    hemiIntensity: 0.85,
    sparkle: 0.78,
    rockHex: 0x3b4858,
    shadowTintHex: 0xb5daf6
  },
  sunset: {
    skyTop: 0x2f244d,
    fogColor: 0xf0a070,
    fogDensity: 0.0052,
    sunColor: 0xffa654,
    sunIntensity: 2.1,
    sunDir: new THREE.Vector3(-0.72, 0.36, -0.58).normalize(),
    hemiSky: 0xffb38a,
    hemiGround: 0x383c6b,
    hemiIntensity: 0.8,
    sparkle: 0.92,
    rockHex: 0x362d3d,
    shadowTintHex: 0xc2a8d8
  },
  night: {
    skyTop: 0x050e1e,
    fogColor: 0x0c1e38,
    fogDensity: 0.0064,
    sunColor: 0x7acbff,
    sunIntensity: 1.05,
    sunDir: new THREE.Vector3(0.3, 0.88, -0.35).normalize(),
    hemiSky: 0x2a548c,
    hemiGround: 0x0d1b30,
    hemiIntensity: 0.72,
    sparkle: 0.55,
    rockHex: 0x1a2433,
    shadowTintHex: 0x47709e
  }
};

/**
 * Core WebGL Scene, Mobile 60 FPS Renderer, Dynamic Chase Camera,
 * Contact Blob Shadow, and Alpine Lighting Controller.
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

  private readonly contactShadow: THREE.Mesh;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly terrain: MountainTerrain;

  private cameraMode: CameraMode = 'chase';
  private camPos = new THREE.Vector3(0, 6, 12);
  private camLook = new THREE.Vector3(0, 1, -12);
  private camRoll = 0;
  private shakeAmp = 0;
  private currentPreset: LightingPreset = 'noon';

  private readonly tmpNormal = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3(0, 1, 0);
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly desiredCamPos = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, terrain: MountainTerrain) {
    this.terrain = terrain;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false
    });
    // Mandatory mobile 60 FPS DPR clamp <= 1.5
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = false; // Contact blob shadow keeps frame budget ultra-fast

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xbce3ff, 0.0044);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0x88c8ff);

    this.camera = new THREE.PerspectiveCamera(66, window.innerWidth / window.innerHeight, 0.3, 460);

    // Single lightweight Directional Sun + cool blue Alpine Hemisphere fill
    this.sunLight = new THREE.DirectionalLight(0xfff8eb, 1.95);
    this.sunLight.position.set(45, 75, 25);
    this.scene.add(this.sunLight);

    this.hemiLight = new THREE.HemisphereLight(0x99d6ff, 0x45698f, 0.85);
    this.scene.add(this.hemiLight);

    // Subtle Night Park floodlight following the rider when in Night Park mode
    this.riderFloodLight = new THREE.PointLight(0x66e3ff, 0, 48, 1.4);
    this.scene.add(this.riderFloodLight);

    const snow = createAlpineSnowMaterial();
    this.snowMaterial = snow.material;
    this.snowUniforms = snow.uniforms;

    // Crisp ground-projected contact / blob shadow under rider (critical for mobile big-air depth!)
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
  };

  public setGraphicsPreset(preset: GraphicsPreset): void {
    const maxDpr = preset === 'high' ? 1.5 : preset === 'medium' ? 1.25 : 1.0;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.snowUniforms.uSparkleIntensity.value =
      preset === 'low' ? 0.0 : LIGHTING_PRESETS[this.currentPreset].sparkle;
    this.handleResize();
  }

  public setLighting(preset: LightingPreset): void {
    this.currentPreset = preset;
    const cfg = LIGHTING_PRESETS[preset];
    this.scene.background = new THREE.Color(cfg.fogColor);
    this.fog.color.setHex(cfg.fogColor);
    this.fog.density = cfg.fogDensity;

    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunIntensity;
    this.sunLight.position.copy(cfg.sunDir).multiplyScalar(90);

    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;

    this.riderFloodLight.intensity = preset === 'night' ? 3.2 : 0.0;

    this.snowUniforms.uSunDir.value.copy(cfg.sunDir);
    this.snowUniforms.uSparkleIntensity.value = cfg.sparkle;
    this.snowUniforms.uRockColor.value.setHex(cfg.rockHex);
    this.snowUniforms.uSnowShadowTint.value.setHex(cfg.shadowTintHex);
  }

  public toggleCameraMode(): CameraMode {
    this.cameraMode = this.cameraMode === 'chase' ? 'close' : 'chase';
    return this.cameraMode;
  }

  public triggerCameraPunch(amount: number): void {
    this.shakeAmp = Math.max(this.shakeAmp, amount);
  }

  public snapCameraToRider(snap: RiderSnapshot): void {
    const back = this.cameraMode === 'chase' ? 9.5 : 6.4;
    const up = this.cameraMode === 'chase' ? 4.4 : 2.9;
    this.camPos.set(
      snap.x - Math.sin(snap.heading) * back,
      snap.y + up,
      snap.z + Math.cos(snap.heading) * back
    );
    this.camLook.set(snap.x, snap.y + 1.0, snap.z - 12);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  public update(snap: RiderSnapshot, dt: number): void {
    // 1. Project crisp contact/blob shadow straight onto snow beneath rider
    const groundY = this.terrain.getHeight(snap.x, snap.z);
    this.terrain.getNormal(snap.x, snap.z, this.tmpNormal);
    this.contactShadow.position.set(snap.x, groundY + 0.06, snap.z);
    this.tmpQuat.setFromUnitVectors(this.tmpUp, this.tmpNormal);
    this.contactShadow.quaternion.copy(this.tmpQuat);

    // Scale & fade contact shadow smoothly with air height so mobile players judge landing height instantly
    const h = snap.heightAboveSnow;
    const shadowScale = 1.0 + Math.min(1.6, h * 0.14);
    this.contactShadow.scale.set(shadowScale, 1, shadowScale);
    this.shadowMat.opacity = Math.max(0.16, 0.65 - h * 0.042);

    // Keep Night Park floodlight riding just above & ahead of rider
    if (this.riderFloodLight.intensity > 0) {
      this.riderFloodLight.position.set(snap.x, snap.y + 8.5, snap.z - 6.0);
    }

    // 2. Dynamic Chase Camera (widens FOV at speed/boost, widens framing in big air, banks on carves)
    const isClose = this.cameraMode === 'close';
    const airPullback = Math.min(5.2, h * 0.42);
    const speedFactor = Math.max(0, Math.min(1, (snap.speed - 14) / 28));

    const distBack = (isClose ? 6.2 : 9.4) + airPullback + (snap.boosting ? 1.2 : 0);
    const heightUp = (isClose ? 2.8 : 4.35) + airPullback * 0.55;

    const fwdX = Math.sin(snap.heading);
    const fwdZ = -Math.cos(snap.heading);

    this.desiredCamPos.set(
      snap.x - fwdX * distBack,
      snap.y + heightUp,
      snap.z - fwdZ * distBack
    );

    // Never clip below the mountain surface
    const camGround = this.terrain.getHeight(this.desiredCamPos.x, this.desiredCamPos.z);
    if (this.desiredCamPos.y < camGround + 1.65) {
      this.desiredCamPos.y = camGround + 1.65;
    }

    // In big air, look slightly downward toward landing zone so snow below stays clearly framed
    this.desiredLook.set(
      snap.x + fwdX * 11.5,
      snap.y + 0.85 - Math.min(3.5, h * 0.34),
      snap.z + fwdZ * 11.5
    );

    const posLerp = 1 - Math.exp(-dt * 8.5);
    const lookLerp = 1 - Math.exp(-dt * 11.5);
    this.camPos.lerp(this.desiredCamPos, posLerp);
    this.camLook.lerp(this.desiredLook, lookLerp);

    // Camera impact punch/shake
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeAmp > 0.005) {
      shakeX = (Math.random() - 0.5) * this.shakeAmp;
      shakeY = (Math.random() - 0.5) * this.shakeAmp;
      this.shakeAmp *= Math.max(0, 1 - dt * 11);
    }

    this.camera.position.set(this.camPos.x + shakeX, this.camPos.y + shakeY, this.camPos.z);
    this.camera.lookAt(this.camLook);

    // Subtle carve banking roll
    const targetRoll = -snap.carveLean * 0.085;
    this.camRoll += (targetRoll - this.camRoll) * Math.min(1, dt * 7);
    this.camera.rotateZ(this.camRoll);

    // Dynamic FOV widening with speed, boost & big air
    const targetFov = (isClose ? 70 : 65) + speedFactor * 10 + (snap.boosting ? 8 : 0) + Math.min(6, h * 0.45);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
    }
  }

  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }
}
