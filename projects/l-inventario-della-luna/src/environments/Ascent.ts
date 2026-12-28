import * as THREE from 'three';
import { BlenderActor } from '../characters/BlenderActor';
import type { CompiledFilm } from '../data/types';
import { clamp01, mulberry32 } from '../utils/math';
import { makeStarTexture } from '../utils/textures';
import { LostRiver } from '../vfx/LostRiver';
import {
  createDust,
  createGlowSprite,
  createSkyDome,
  createStarfield,
  updateStarfield,
} from '../vfx/effects';
import { BaseEnvironment } from './BaseEnvironment';
import {
  addDiorama,
  addModel,
  addStageLights,
  createEarth,
  createMoonDisc,
  findNode,
  localToWorld,
  pulse,
} from './stage';

export class Ascent extends BaseEnvironment {
  private readonly rig: THREE.Group;
  private readonly wheels: THREE.Object3D[] = [];
  private readonly horses: { model: THREE.Group; phase: number }[] = [];
  private readonly glows: THREE.Sprite[] = [];
  private readonly river: LostRiver;
  private readonly stars: THREE.Points;
  private readonly dust: ReturnType<typeof createDust>;
  private readonly moonGlow: THREE.Sprite;
  private readonly curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-18, 5.6, 12),
    new THREE.Vector3(-11, 6.2, 7.5),
    new THREE.Vector3(-3, 7.0, 2.5),
    new THREE.Vector3(5, 7.8, -3.5),
    new THREE.Vector3(14, 8.6, -11),
    new THREE.Vector3(23, 9.8, -20),
  ]);
  private readonly astolfoActor: BlenderActor;
  private readonly giovanniActor: BlenderActor;
  private readonly ippogrifoActor: BlenderActor;
  private actStart = 1e9;
  private actEnd = 1e9;
  private readonly earth: THREE.Group;
  private readonly trail: THREE.Points;
  private readonly trailSeeds: { x: number; y: number; speed: number; phase: number; amp: number }[] = [];
  private readonly mistGlows: THREE.Sprite[] = [];

  constructor(id: string) {
    super(id, 'ascent');
    this.fog = { color: 0x080c26, near: 28, far: 135 };
    this.menuCamera = {
      position: new THREE.Vector3(-25, 11.5, 27),
      target: new THREE.Vector3(0, 8, -6),
      fov: 44,
    };

    this.group.add(
      createSkyDome('#04061c', '#1d2a6a', '#070a20', 230, {
        nebula: ['#2a50ff', '#c04cff'],
        nebulaStrength: 0.36,
      }),
    );
    this.stars = createStarfield({ count: 950, radius: 170, seed: 23, size: 2.4, color: 0xe8ecff });
    this.group.add(this.stars);

    for (const [x, y, z, color, scale, opacity] of [
      [-86, 48, -128, '#6a4dff', 108, 0.11],
      [74, 26, -136, '#3fd0e8', 90, 0.085],
      [-18, 82, -148, '#d24cff', 86, 0.075],
      [40, -8, -140, '#ff6a9a', 76, 0.065],
    ] as const) {
      const nebulaGlow = createGlowSprite(color, scale, opacity);
      nebulaGlow.position.set(x, y, z);
      this.group.add(nebulaGlow);
      this.mistGlows.push(nebulaGlow);
    }

    const moonDisc = createMoonDisc(7.0);
    moonDisc.position.set(33, 20, -52);
    this.group.add(moonDisc);
    this.moonGlow = createGlowSprite('#ffe9c0', 22, 0.34);
    this.moonGlow.position.copy(moonDisc.position);
    this.group.add(this.moonGlow);
    const gateAura = createGlowSprite('#ffe6b0', 13, 0.26);
    gateAura.position.set(30, 11.5, -25.2);
    this.group.add(gateAura);
    const gateAuraCyan = createGlowSprite('#7fe8ff', 20, 0.13);
    gateAuraCyan.position.set(30, 11.5, -25.8);
    this.group.add(gateAuraCyan);

    this.earth = createEarth(5.4);
    this.earth.position.set(-52, 34, -86);
    this.earth.rotation.set(0.4, 0.8, 0.2);
    this.group.add(this.earth);

    addStageLights(this.group, {
      ambientColor: 0x28325f,
      ambientIntensity: 0.55,
      skyColor: 0x6f82ff,
      groundColor: 0x161a38,
      hemiIntensity: 0.85,
      keyColor: 0xd2dcff,
      keyIntensity: 1.6,
      keyPosition: [16, 30, 16],
      shadowRadius: 20,
      fillColor: 0x5668d8,
      fillIntensity: 0.55,
      fillPosition: [-18, 10, 8],
      rimColor: 0xff9a52,
      rimIntensity: 0.75,
      rimPosition: [4, 6, -18],
    });

    addDiorama(this.group, 'scene_ascent');

    this.river = new LostRiver({ count: 46, seed: 73 });
    this.group.add(this.river.group);

    this.dust = createDust({
      count: 180,
      area: [44, 16, 40],
      center: [0, 8, -4],
      color: '#ffd9a8',
      size: 0.5,
      seed: 31,
      opacity: 0.5,
    });
    this.group.add(this.dust.points);

    // Chariot rig
    this.rig = new THREE.Group();
    this.rig.name = 'ascent-rig';
    this.group.add(this.rig);
    const carro = addModel(this.rig, 'carro_elio', [0, 0, 0], 0, 1);
    if (carro) {
      const wl = findNode(carro, /Carro_WheelL$/);
      const wr = findNode(carro, /Carro_WheelR$/);
      if (wl) this.wheels.push(wl);
      if (wr) this.wheels.push(wr);
    }
    const horsePositions: [number, number, number][] = [
      [-0.55, 0.2, 5.2],
      [0.55, 0.2, 5.2],
      [-0.55, 0.2, 6.9],
      [0.55, 0.2, 6.9],
    ];
    horsePositions.forEach((pos, index) => {
      const horse = addModel(this.rig, 'cavallo_cometa', pos, 0, 1.18);
      if (horse) this.horses.push({ model: horse, phase: index * 1.4 });
    });
    for (const [lx, ly, lz, colour, scale] of [
      [0, 3.9, -1.5, '#ffbe5c', 2.4],
      [-0.82, 3.2, 1.55, '#ffbe5c', 0.8],
      [0.82, 3.2, 1.55, '#ffbe5c', 0.8],
      [0, 3.4, 4.2, '#ffcf7a', 2.3],
    ] as const) {
      // lantern halos stay small: the close coverage sits right beside them
      const glow = createGlowSprite(colour, scale, 0.18);
      glow.position.set(lx, ly, lz);
      this.rig.add(glow);
      this.glows.push(glow);
    }
    const rigLight = new THREE.PointLight(0xffa24a, 4.5, 26, 2);
    rigLight.position.set(0, 3.4, 1.2);
    this.rig.add(rigLight);

    // Ember trail streaming behind the comet chariot
    const trailRandom = mulberry32(4242);
    const trailCount = 72;
    const trailPositions = new Float32Array(trailCount * 3);
    for (let i = 0; i < trailCount; i += 1) {
      this.trailSeeds.push({
        x: (trailRandom() - 0.5) * 2.6,
        y: 0.5 + trailRandom() * 2.6,
        speed: 0.45 + trailRandom() * 0.75,
        phase: trailRandom(),
        amp: 0.25 + trailRandom() * 0.5,
      });
    }
    const trailGeometry = new THREE.BufferGeometry();
    trailGeometry.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    const trailMaterial = new THREE.PointsMaterial({
      map: makeStarTexture(),
      size: 0.6,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: new THREE.Color('#ffc46a'),
      fog: false,
    });
    this.trail = new THREE.Points(trailGeometry, trailMaterial);
    this.trail.frustumCulled = false;
    this.rig.add(this.trail);

    // Marks (used for initial actor placement; env.update drives the rig)
    this.mark('ascent_start_astolfo', -16.5, 6.9, 12.2);
    this.mark('ascent_start_giovanni', -18.6, 6.9, 11.3);
    this.mark('ascent_start_hippo', -22, 6.2, 8);

    this.astolfoActor = new BlenderActor('astolfo', {
      model: 'astolfo',
      kind: 'human',
      headHeight: 1.65,
      phase: 0.7,
    });
    this.giovanniActor = new BlenderActor('giovanni', {
      model: 'giovanni',
      kind: 'human',
      headHeight: 1.75,
      phase: 1.9,
    });
    this.ippogrifoActor = new BlenderActor('ippogrifo', {
      model: 'ippogrifo',
      kind: 'mount',
      headHeight: 1.6,
      phase: 0.3,
    });
    this.addActor(this.astolfoActor, 'ascent_start_astolfo', 0.1, true);
    this.addActor(this.giovanniActor, 'ascent_start_giovanni', 0.4, true);
    this.addActor(this.ippogrifoActor, 'ascent_start_hippo', 0.3, true);
  }

  override applyTimeline(film: CompiledFilm): void {
    const act = film.acts.find((a) => a.id === 'atto2');
    if (act) {
      this.actStart = act.start;
      this.actEnd = act.end;
    }
  }

  private rigTransform(t: number): { position: THREE.Vector3; yaw: number } {
    const u = clamp01((t - this.actStart) / Math.max(1, this.actEnd - this.actStart));
    const pathU = clamp01(0.04 + u * 0.86);
    const position = this.curve.getPointAt(pathU);
    position.y += Math.sin(t * 0.8) * 0.12;
    const yaw = 0.55 + Math.sin(pathU * 3.2) * 0.08;
    return { position, yaw };
  }

  override update(time: number): void {
    const t = time;
    this.river.update(t);
    this.dust.update(t);
    this.stars.rotation.y = t * 0.006;
    updateStarfield(this.stars, t);
    this.earth.rotation.y = 0.8 + t * 0.01;
    this.moonGlow.material.opacity = 0.3 + pulse(t, 0.7) * 0.08;
    for (let i = 0; i < this.mistGlows.length; i += 1) {
      const glow = this.mistGlows[i];
      const base = glow.userData.baseScale ?? (glow.userData.baseScale = glow.scale.x);
      glow.material.opacity = (glow.userData.baseOpacity ?? (glow.userData.baseOpacity = glow.material.opacity)) *
        (0.86 + pulse(t, 0.24, i * 1.8) * 0.22);
      glow.scale.setScalar(base * (1 + Math.sin(t * 0.13 + i) * 0.06));
    }

    // Comet trail drifts backwards relative to the rig
    const trailAttr = this.trail.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < this.trailSeeds.length; i += 1) {
      const seed = this.trailSeeds[i];
      const u = (seed.phase + t * seed.speed * 0.16) % 1;
      const z = 0.4 - u * 15.5;
      const x = seed.x + Math.sin(t * 1.3 + seed.phase * 9) * seed.amp * (0.4 + u);
      const y = seed.y + u * 2.6 + Math.sin(t * 1.7 + seed.phase * 14) * 0.22;
      trailAttr.setXYZ(i, x, y, z);
    }
    trailAttr.needsUpdate = true;

    const { position, yaw } = this.rigTransform(t);
    this.rig.position.copy(position);
    this.rig.rotation.set(0.03 + Math.sin(t * 0.7) * 0.02, yaw, Math.sin(t * 0.9) * 0.025);

    for (const wheel of this.wheels) wheel.rotation.x = -t * 3.0;
    for (const horse of this.horses) {
      horse.model.position.y = 0.2 + Math.sin(t * 5.2 + horse.phase) * 0.16;
      horse.model.rotation.x = Math.sin(t * 5.2 + horse.phase + 0.5) * 0.06;
    }
    for (let i = 0; i < this.glows.length; i += 1) {
      const g = this.glows[i];
      const base = g.userData.baseScale ?? (g.userData.baseScale = g.scale.x);
      g.scale.setScalar(base * (0.9 + pulse(t, 3.0, i) * 0.22));
    }

    // Rider positions ride the deck; yaw them slightly toward each other
    const astolfoPos = localToWorld(position, yaw, 0.42, 1.16, 0.35);
    const giovanniPos = localToWorld(position, yaw, -0.46, 1.16, 0.35);
    this.astolfoActor.root.position.copy(astolfoPos);
    this.astolfoActor.root.rotation.y = yaw + 0.12;
    this.giovanniActor.root.position.copy(giovanniPos);
    this.giovanniActor.root.rotation.y = yaw - 0.3;
    this.astolfoActor.root.visible = true;
    this.giovanniActor.root.visible = true;

    // The hippogriff stubbornly follows, framed off the chariot's rear quarter
    const hippo = localToWorld(position, yaw, -3.8, 0.95 + Math.sin(t * 1.7) * 0.4, -2.6);
    this.ippogrifoActor.root.position.copy(hippo);
    this.ippogrifoActor.root.rotation.y = yaw - 0.15 + Math.sin(t * 0.8) * 0.1;
    this.ippogrifoActor.root.visible = true;
  }

  override applyQuality(low: boolean): void {
    (this.dust.points.material as THREE.PointsMaterial).size = low ? 0.35 : 0.5;
    this.trail.geometry.setDrawRange(0, low ? 32 : this.trailSeeds.length);
  }
}
