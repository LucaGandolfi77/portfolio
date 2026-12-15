import * as THREE from 'three';
import { BlenderActor } from '../characters/BlenderActor';
import { mulberry32 } from '../utils/math';
import {
  createCrescentMoon,
  createDust,
  createGlowSprite,
  createSkyDome,
  createStarfield,
  updateStarfield,
} from '../vfx/effects';
import { OblivionSea } from '../vfx/OblivionSea';
import { BaseEnvironment } from './BaseEnvironment';
import { addDiorama, addModel, addStageLights, pulse } from './stage';

interface Swimmer {
  object: THREE.Group;
  cx: number;
  cz: number;
  r: number;
  speed: number;
  phase: number;
  y: number;
}

export class Shore extends BaseEnvironment {
  private readonly sea: OblivionSea;
  private readonly stars: THREE.Points;
  private readonly dust: ReturnType<typeof createDust>;
  private readonly boat: THREE.Group | null;
  private readonly swimmers: Swimmer[] = [];
  private readonly moths: { object: THREE.Group; phase: number; x: number; z: number; y: number }[] = [];
  private readonly beamPivot = new THREE.Group();
  private readonly lampGlow: THREE.Sprite;
  private readonly glows: THREE.Sprite[] = [];
  private readonly mistSprites: { sprite: THREE.Sprite; baseX: number; phase: number; drift: number }[] = [];

  constructor(id: string) {
    super(id, 'shore');
    this.fog = { color: 0x070b1a, near: 24, far: 105 };
    this.menuCamera = {
      position: new THREE.Vector3(13, 7.5, 17),
      target: new THREE.Vector3(-2, 4.2, -6),
      fov: 44,
    };

    this.group.add(
      createSkyDome('#04061a', '#16214c', '#050812', 230, {
        nebula: ['#2b4dff', '#33c7d8'],
        nebulaStrength: 0.3,
      }),
    );
    this.stars = createStarfield({ count: 800, radius: 170, seed: 53, size: 2.2 });
    this.group.add(this.stars);
    const moon = createCrescentMoon('#f4e9c8', 17);
    moon.position.set(-42, 37, -118);
    this.group.add(moon);
    const moonHalo = createGlowSprite('#cfe0ff', 34, 0.16);
    moonHalo.position.copy(moon.position);
    this.group.add(moonHalo);

    addStageLights(this.group, {
      ambientColor: 0x1d2646,
      ambientIntensity: 0.46,
      skyColor: 0x6b7fd0,
      groundColor: 0x121626,
      hemiIntensity: 0.7,
      keyColor: 0xb9c8ff,
      keyIntensity: 1.25,
      keyPosition: [12, 24, 14],
      shadowRadius: 20,
      fillColor: 0x4c66b8,
      fillIntensity: 0.38,
      fillPosition: [-10, 8, 10],
      rimColor: 0xffbe5c,
      rimIntensity: 0.55,
      rimPosition: [-12, 10, -8],
    });

    addDiorama(this.group, 'scene_shore');

    this.sea = new OblivionSea({ size: 380, segments: 64 });
    this.sea.mesh.position.set(0, 0.03, -40);
    this.group.add(this.sea.mesh);

    // Lighthouse lamp glow + rotating beams
    const lx = -12;
    const ly = 10.9;
    const lz = -8;
    const lampLight = new THREE.PointLight(0xffbe5c, 38, 48, 2);
    lampLight.position.set(lx, ly, lz);
    this.group.add(lampLight);
    this.lampGlow = createGlowSprite('#ffcf8a', 6.5, 0.5);
    this.lampGlow.position.set(lx, ly, lz);
    this.group.add(this.lampGlow);
    this.beamPivot.position.set(lx, ly, lz);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffcf8a,
      transparent: true,
      opacity: 0.028,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const beamGeo = new THREE.ConeGeometry(2.4, 27, 14, 1, true);
    beamGeo.translate(0, -13.5, 0);
    for (let i = 0; i < 2; i += 1) {
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.rotation.z = Math.PI / 2;
      beam.rotation.y = i * Math.PI;
      this.beamPivot.add(beam);
    }
    this.group.add(this.beamPivot);

    // The shelf-boat moored at the end of the dock
    this.boat = addModel(this.group, 'barca', [0.2, 0.05, -3.4], 0.06, 1.0);
    if (this.boat) {
      const glow = createGlowSprite('#ffbe5c', 1.7, 0.42);
      glow.position.set(0, 2.48, 1.86);
      this.boat.add(glow);
      const light = new THREE.PointLight(0xffb460, 7, 16, 2);
      light.position.set(0, 2.6, 1.8);
      this.boat.add(light);
    }
    const mooringGlow = createGlowSprite('#ffbe5c', 1.1, 0.45);
    mooringGlow.position.set(-2.2, 1.55, -2.6);
    this.group.add(mooringGlow);
    this.glows.push(mooringGlow);

    // Low drifting sea mist
    for (const [x, y, z, scale, opacity, colour] of [
      [-12, 1.9, -15, 18, 0.075, '#9fbfe8'],
      [8, 1.6, -22, 22, 0.065, '#88a8e0'],
      [-2, 2.3, -12, 14, 0.055, '#a9c7ff'],
      [18, 2.0, -9, 15, 0.05, '#9fbfe8'],
    ] as const) {
      const sprite = createGlowSprite(colour, scale, opacity);
      sprite.position.set(x, y, z);
      sprite.scale.set(scale * 1.7, scale * 0.6, 1);
      this.group.add(sprite);
      this.mistSprites.push({ sprite, baseX: x, phase: x * 0.37, drift: 5 + Math.abs(x) * 0.12 });
    }

    // Glowing lantern fish
    const random = mulberry32(505);
    for (let i = 0; i < 10; i += 1) {
      const fish = addModel(this.group, 'pesce_luna', [0, 0, 0], 0, 0.9 + random() * 0.7);
      if (!fish) continue;
      const halo = createGlowSprite('#7fe8ff', 1.0, 0.42);
      fish.add(halo);
      this.swimmers.push({
        object: fish,
        cx: -4 + random() * 12,
        cz: -9 - random() * 15,
        r: 1.2 + random() * 2.4,
        speed: 0.25 + random() * 0.3,
        phase: random() * Math.PI * 2,
        y: 0.3 + random() * 0.5,
      });
    }
    for (let i = 0; i < 6; i += 1) {
      const moth = addModel(this.group, 'falena', [0, 0, 0], 0, 0.9 + random() * 0.5);
      if (!moth) continue;
      this.moths.push({
        object: moth,
        phase: random() * Math.PI * 2,
        x: -10 + random() * 16,
        z: -4 - random() * 10,
        y: 2 + random() * 4.5,
      });
    }

    this.dust = createDust({
      count: 150,
      area: [34, 6, 26],
      center: [0, 2.5, -6],
      color: '#bfe0ff',
      size: 0.38,
      seed: 57,
      opacity: 0.42,
    });
    this.group.add(this.dust.points);

    // Marks
    this.mark('shore_astolfo', 0.2, 0.15, 4.0);
    this.mark('shore_giovanni', -2.8, 0.15, 2.4);
    this.mark('shore_indice', 2.4, 1.05, 1.5);
    this.mark('shore_boat', 0.2, 0.05, -3.4);
    this.mark('shore_boat_seat', 0.2, 0.56, -3.4);

    const astolfo = new BlenderActor('astolfo', { model: 'astolfo', kind: 'human', headHeight: 1.65, phase: 0.2 });
    this.addActor(astolfo, 'shore_astolfo', -0.7, true);
    const giovanni = new BlenderActor('giovanni', { model: 'giovanni', kind: 'human', headHeight: 1.75, phase: 1.6 });
    this.addActor(giovanni, 'shore_giovanni', 0.75, true);
    const indice = new BlenderActor('indice', {
      model: 'indice',
      kind: 'human',
      headHeight: 1.85,
      hover: 0.1,
      phase: 2.4,
    });
    this.addActor(indice, 'shore_indice', -1.0, false);
  }

  override update(time: number): void {
    const t = time;
    this.sea.update(t);
    this.dust.update(t);
    this.stars.rotation.y = t * 0.004;
    updateStarfield(this.stars, t);
    this.beamPivot.rotation.y = t * 0.35;
    this.lampGlow.material.opacity = 0.4 + pulse(t, 1.6) * 0.1;
    for (let i = 0; i < this.mistSprites.length; i += 1) {
      const mist = this.mistSprites[i];
      mist.sprite.position.x = mist.baseX + Math.sin(t * 0.07 + mist.phase) * mist.drift;
      const baseOpacity =
        mist.sprite.userData.baseOpacity ??
        (mist.sprite.userData.baseOpacity = mist.sprite.material.opacity);
      mist.sprite.material.opacity = baseOpacity * (0.8 + pulse(t, 0.21, i * 1.7) * 0.3);
    }
    for (const glow of this.glows) {
      const base = glow.userData.baseScale ?? (glow.userData.baseScale = glow.scale.x);
      glow.scale.setScalar(base * (0.9 + pulse(t, 2.1, 1.4) * 0.2));
    }
    if (this.boat) {
      this.boat.position.y = 0.05 + Math.sin(t * 1.35) * 0.045;
      this.boat.rotation.z = Math.sin(t * 1.1) * 0.025;
      this.boat.rotation.x = Math.sin(t * 0.9 + 0.5) * 0.018;
    }
    for (const s of this.swimmers) {
      const a = s.phase + t * s.speed;
      s.object.position.set(s.cx + Math.cos(a) * s.r, s.y + Math.sin(t * 1.3 + s.phase) * 0.12, s.cz + Math.sin(a) * s.r);
      s.object.rotation.y = -a + Math.PI / 2;
    }
    for (const m of this.moths) {
      m.object.position.set(
        m.x + Math.sin(t * 0.5 + m.phase) * 2.4,
        m.y + Math.sin(t * 0.9 + m.phase) * 0.6,
        m.z + Math.cos(t * 0.4 + m.phase) * 2.0,
      );
      m.object.rotation.set(Math.sin(t * 4 + m.phase) * 0.3, t * 0.25 + m.phase, Math.cos(t * 3.3 + m.phase) * 0.22);
    }
  }

  override applyQuality(low: boolean): void {
    (this.dust.points.material as THREE.PointsMaterial).size = low ? 0.3 : 0.38;
  }
}
