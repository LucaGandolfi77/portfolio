import * as THREE from 'three';
import { WeatherId } from '../types/game';
import { WorldMap } from './WorldMap';

export interface WeatherPreset {
  id: WeatherId;
  name: string;
  desc: string;
  skyZenith: number;
  skyHorizon: number;
  fogColor: number;
  fogMultiplier: number;
  sunColor: number;
  sunIntensity: number;
  hemiIntensity: number;
  particles: 'none' | 'rain' | 'snow' | 'sand';
  particleColor: number;
  lockMultiplier: number;
  radarMultiplier: number;
}

export const WEATHER_LIST: WeatherPreset[] = [
  {
    id: 'clear', name: 'CLEAR', desc: 'Unlimited visibility, full IR lock',
    skyZenith: 0x083e7c, skyHorizon: 0x90d3f2, fogColor: 0x92cee8, fogMultiplier: 1,
    sunColor: 0xfff4dc, sunIntensity: 1.38, hemiIntensity: 0.98,
    particles: 'none', particleColor: 0xffffff, lockMultiplier: 1, radarMultiplier: 1
  },
  {
    id: 'sunset', name: 'SUNSET', desc: 'Warm haze, golden hour light',
    skyZenith: 0x2a1a4a, skyHorizon: 0xff9a5c, fogColor: 0xd98a6a, fogMultiplier: 0.9,
    sunColor: 0xffb27a, sunIntensity: 1.55, hemiIntensity: 0.76,
    particles: 'none', particleColor: 0xffc08a, lockMultiplier: 1, radarMultiplier: 1
  },
  {
    id: 'storm', name: 'STORM', desc: 'Rain, turbulence and degraded IR locks',
    skyZenith: 0x0a1322, skyHorizon: 0x40566e, fogColor: 0x4b5d70, fogMultiplier: 2.2,
    sunColor: 0x9fb4c9, sunIntensity: 0.55, hemiIntensity: 0.55,
    particles: 'rain', particleColor: 0xaed4ee, lockMultiplier: 0.55, radarMultiplier: 0.65
  },
  {
    id: 'sandstorm', name: 'SANDSTORM', desc: 'Abrasive dust, short radar range',
    skyZenith: 0x5a2e18, skyHorizon: 0xd08a4a, fogColor: 0xc07a3a, fogMultiplier: 3.4,
    sunColor: 0xffc27a, sunIntensity: 1.1, hemiIntensity: 0.7,
    particles: 'sand', particleColor: 0xe2b070, lockMultiplier: 0.6, radarMultiplier: 0.55
  },
  {
    id: 'snow', name: 'SNOW', desc: 'Low ceiling, whiteout and soft locks',
    skyZenith: 0x1c3550, skyHorizon: 0xcfe3f2, fogColor: 0xc8d9e8, fogMultiplier: 1.8,
    sunColor: 0xdfefff, sunIntensity: 0.9, hemiIntensity: 0.8,
    particles: 'snow', particleColor: 0xffffff, lockMultiplier: 0.7, radarMultiplier: 0.7
  },
  {
    id: 'fog', name: 'FOG', desc: 'Dense fog bank, visual range collapsed',
    skyZenith: 0x3a4c5c, skyHorizon: 0x9aabb5, fogColor: 0xa4b3bd, fogMultiplier: 4.5,
    sunColor: 0xcfd8dd, sunIntensity: 0.7, hemiIntensity: 0.7,
    particles: 'none', particleColor: 0xffffff, lockMultiplier: 0.65, radarMultiplier: 0.5
  }
];

export function getWeatherPreset(id: WeatherId): WeatherPreset {
  return WEATHER_LIST.find((w) => w.id === id) ?? WEATHER_LIST[0];
}

/**
 * Weather is a lightweight atmospheric layer: it recolours the sky dome and
 * fog, modulates the lights, and adds a bounded particle field around the
 * player. Gameplay hooks are exposed through `lockMultiplier`.
 */
export class WeatherSystem {
  public readonly group = new THREE.Group();
  private preset = getWeatherPreset('clear');
  private points: THREE.Points | null = null;
  private positions: Float32Array | null = null;
  private particleCount = 700;
  private readonly tmpFocus = new THREE.Vector3();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly hemi: THREE.HemisphereLight,
    private readonly sun: THREE.DirectionalLight
  ) {
    this.scene.add(this.group);
  }

  public get current(): WeatherPreset {
    return this.preset;
  }

  public get lockMultiplier(): number {
    return this.preset.lockMultiplier;
  }

  public get radarMultiplier(): number {
    return this.preset.radarMultiplier;
  }

  public apply(id: WeatherId, map: WorldMap): void {
    this.preset = getWeatherPreset(id);
    const p = this.preset;

    map.setSkyColors(p.skyZenith, p.skyHorizon);
    this.scene.fog = new THREE.FogExp2(p.fogColor, map.meta.fogDensity * p.fogMultiplier);
    this.hemi.intensity = p.hemiIntensity;
    this.sun.color.setHex(p.sunColor);
    this.sun.intensity = p.sunIntensity;

    this.buildParticles(p);
  }

  public update(dt: number, focus: THREE.Vector3): void {
    if (!this.points || !this.positions) return;
    const p = this.preset;
    if (p.particles === 'none') return;

    const speed = p.particles === 'snow' ? 38 : p.particles === 'sand' ? 55 : 190;
    const driftX = p.particles === 'sand' ? 110 : p.particles === 'snow' ? 14 : 22;
    const driftZ = p.particles === 'snow' ? 10 : 8;
    const box = 1100;
    const height = 480;

    this.tmpFocus.copy(focus);
    for (let i = 0; i < this.particleCount; i++) {
      const i3 = i * 3;
      this.positions[i3] += driftX * dt;
      this.positions[i3 + 1] -= speed * dt;
      this.positions[i3 + 2] += driftZ * dt;

      const dx = this.positions[i3] - this.tmpFocus.x;
      const dy = this.positions[i3 + 1] - this.tmpFocus.y;
      const dz = this.positions[i3 + 2] - this.tmpFocus.z;
      if (dy < -height * 0.5) this.positions[i3 + 1] = this.tmpFocus.y + height * 0.5;
      if (Math.abs(dx) > box) this.positions[i3] = this.tmpFocus.x - Math.sign(dx) * box;
      if (Math.abs(dz) > box) this.positions[i3 + 2] = this.tmpFocus.z - Math.sign(dz) * box;
    }
    (this.points.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  private buildParticles(p: WeatherPreset): void {
    if (this.points) {
      this.group.remove(this.points);
      this.points.geometry.dispose();
      (this.points.material as THREE.Material).dispose();
      this.points = null;
      this.positions = null;
    }
    if (p.particles === 'none') return;

    this.positions = new Float32Array(this.particleCount * 3);
    for (let i = 0; i < this.particleCount; i++) {
      const i3 = i * 3;
      this.positions[i3] = (Math.random() - 0.5) * 1100;
      this.positions[i3 + 1] = Math.random() * 480;
      this.positions[i3 + 2] = (Math.random() - 0.5) * 1100;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    const mat = new THREE.PointsMaterial({
      color: p.particleColor,
      size: p.particles === 'snow' ? 3.5 : p.particles === 'sand' ? 4.5 : 4.0,
      transparent: true,
      opacity: p.particles === 'sand' ? 0.34 : p.particles === 'snow' ? 0.78 : 0.52,
      depthWrite: false,
      sizeAttenuation: true
    });
    this.points = new THREE.Points(geom, mat);
    this.points.frustumCulled = false;
    this.group.add(this.points);
  }
}
