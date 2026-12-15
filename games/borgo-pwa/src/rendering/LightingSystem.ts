import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SKY_SUN_DIRECTION } from '../world/sky';
import { renderProfile, type RenderQuality } from './RenderProfiles';

const FOG_GOLDEN = new THREE.Color(0xedd0a8);
const FOG_DUSK = new THREE.Color(0x6d4f5a);
const SUN_GOLDEN = new THREE.Color(0xffd6a4);
const SUN_DUSK = new THREE.Color(0xff965d);
const HEMI_SKY_GOLDEN = new THREE.Color(0xffe4bc);
const HEMI_SKY_DUSK = new THREE.Color(0x7c8ec2);
const HEMI_GROUND_GOLDEN = new THREE.Color(0x725e46);
const HEMI_GROUND_DUSK = new THREE.Color(0x3a3242);

export interface LightingRig {
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  ambient: THREE.AmbientLight;
  lanterns: THREE.PointLight[];
  setDusk(t: number, night?: number, cloud?: number): void;
  setShadowCenter(x: number, z: number): void;
  setupEnvironment(renderer: THREE.WebGLRenderer): void;
  setQuality(quality:RenderQuality,mobile:boolean):void;
}

export function createLighting(scene: THREE.Scene, mobile: boolean): LightingRig {
  scene.fog = new THREE.Fog(FOG_GOLDEN.getHex(), 115, 760);

  const hemi = new THREE.HemisphereLight(HEMI_SKY_GOLDEN, HEMI_GROUND_GOLDEN, 1.38);
  scene.add(hemi);

  const ambient = new THREE.AmbientLight(0xfff1d8, 0.2);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(SUN_GOLDEN, 3.0);
  sun.target.position.set(-160, 0, 100);
  sun.position.copy(SKY_SUN_DIRECTION).multiplyScalar(300).add(sun.target.position);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 2048 : 4096, mobile ? 2048 : 4096);
  sun.shadow.camera.left = -360;
  sun.shadow.camera.right = 360;
  sun.shadow.camera.top = 340;
  sun.shadow.camera.bottom = -340;
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 760;
  sun.shadow.bias = -0.0007;
  sun.shadow.normalBias = 0.055;
  scene.add(sun);
  scene.add(sun.target);

  const setShadowCenter = (x: number, z: number): void => {
    sun.target.position.set(x, 0, z);
    sun.position.copy(SKY_SUN_DIRECTION).multiplyScalar(300).add(sun.target.position);
    sun.shadow.camera.updateProjectionMatrix();
  };
  setShadowCenter(-160, 100);

  /* Warm dusk light pools in Piazza Duomo, Porta San Donnino, Via Cavour,
     Piazza Garibaldi (Obelisk & Palazzo Comunale), Piazza Verdi (Teatro Magnani),
     and Piazza della Repubblica (Stazione). */
  const lanternSpots: ReadonlyArray<readonly [number, number]> = mobile
    ? [
        [-297, -2],
        [-15, 32],
        [-68, 88],
        [173, -110]
      ]
    : [
        [-297, -2],
        [-305, -48],
        [-105, -24],
        [-15, 32],
        [-68, 88],
        [173, -110]
      ];
  const lanterns: THREE.PointLight[] = [];
  for (const [x, z] of lanternSpots) {
    const light = new THREE.PointLight(0xffb46e, 0, 52, 2);
    light.position.set(x, 5.2, z);
    scene.add(light);
    lanterns.push(light);
  }

  let envReady = false;
  const setupEnvironment = (renderer: THREE.WebGLRenderer): void => {
    if (envReady) return;
    envReady = true;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const env = new RoomEnvironment();
      const rt = pmrem.fromScene(env, 0.04);
      scene.environment = rt.texture;
      scene.environmentIntensity = 0.36;
      env.dispose();
      pmrem.dispose();
    } catch {
      /* Ignore headless/test WebGL contexts where PMREM is unavailable. */
    }
  };

  const moon = new THREE.Color(0x9db9fb);
  const clouds = new THREE.Color(0xabbccc);
  const nightFog = new THREE.Color(0x202c49);
  const setDusk = (t: number, night = 0, cloud = 0): void => {
    const amount = THREE.MathUtils.clamp(t, 0, 1);
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color
        .copy(FOG_GOLDEN)
        .lerp(FOG_DUSK, amount)
        .lerp(clouds, cloud * 0.65)
        .lerp(nightFog, night);
    }
    sun.color.copy(SUN_GOLDEN).lerp(SUN_DUSK, amount).lerp(clouds, cloud).lerp(moon, night);
    sun.intensity = THREE.MathUtils.lerp(3.0, 0.92, amount) * (1 - night * 0.76) * (1 - cloud * 0.62);
    hemi.color.copy(HEMI_SKY_GOLDEN).lerp(HEMI_SKY_DUSK, amount).lerp(moon, night);
    hemi.groundColor.copy(HEMI_GROUND_GOLDEN).lerp(HEMI_GROUND_DUSK, amount);
    hemi.intensity = THREE.MathUtils.lerp(1.38, 0.82, amount) * (1 - night * 0.43);
    ambient.intensity = THREE.MathUtils.lerp(0.2, 0.32, amount) * (1 - night * 0.67);
    if (envReady) {
      scene.environmentIntensity = THREE.MathUtils.lerp(0.36, 0.16, amount) * (1 - night * 0.62);
    }
    for (const light of lanterns) light.intensity = 34 * amount;
  };

  const setQuality=(quality:RenderQuality,touch:boolean)=>{
    const profile=renderProfile(quality,touch), size=profile.shadowSize || 512;
    if(sun.shadow.mapSize.x!==size){
      sun.shadow.map?.dispose();sun.shadow.map=null;
      sun.shadow.mapSize.set(size,size);
    }
    const r=profile.shadowReach;
    if(sun.shadow.camera.right!==r){
      sun.shadow.camera.left=-r;sun.shadow.camera.right=r;
      sun.shadow.camera.top=r;sun.shadow.camera.bottom=-r;
      sun.shadow.camera.updateProjectionMatrix();
    }
  };
  return { sun, hemi, ambient, lanterns, setDusk, setShadowCenter, setupEnvironment,setQuality };
}
