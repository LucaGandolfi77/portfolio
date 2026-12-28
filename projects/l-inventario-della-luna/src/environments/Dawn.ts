import * as THREE from 'three';
import { BlenderActor } from '../characters/BlenderActor';
import type { CompiledFilm } from '../data/types';
import { clamp01, mulberry32, smoothstep } from '../utils/math';
import { LetterStorm } from '../vfx/LetterStorm';
import {
  createDust,
  createGlowSprite,
  createSkyDome,
  makeTextSprite,
} from '../vfx/effects';
import { BaseEnvironment } from './BaseEnvironment';
import {
  addDiorama,
  addModel,
  addStageLights,
  findNode,
  pulse,
} from './stage';

interface Bird {
  object: THREE.Group;
  wings: THREE.Object3D[];
  wingBase: number[];
  radius: number;
  height: number;
  phase: number;
  speed: number;
  scale: number;
}

export class Dawn extends BaseEnvironment {
  private readonly storm: LetterStorm;
  private readonly dust: ReturnType<typeof createDust>;
  private readonly sunGlow: THREE.Sprite;
  private readonly vial: THREE.Group | null;
  private readonly vialGlow: THREE.Sprite;
  private readonly sprout: THREE.Group;
  private readonly sproutGlow: THREE.Sprite;
  private readonly bloom: THREE.Group;
  private readonly birds: Bird[] = [];
  private readonly orlandoActor: BlenderActor;
  private readonly astolfoActor: BlenderActor;
  private readonly cloudSprites: { sprite: THREE.Sprite; baseX: number; phase: number; drift: number }[] = [];
  private readonly sunRays: THREE.Sprite[] = [];
  private readonly windmillBlades: THREE.Object3D | null;
  private bottigliaStart = 1e9;
  private risveglioStart = 1e9;
  private lettereStart = 1e9;
  private vasoStart = 1e9;

  constructor(id: string) {
    super(id, 'dawn');
    this.fog = { color: 0xd99a74, near: 38, far: 155 };
    this.menuCamera = {
      position: new THREE.Vector3(-11, 7.2, 20.5),
      target: new THREE.Vector3(2, 3.0, -5),
      fov: 43,
    };

    this.group.add(
      createSkyDome('#31548f', '#ffb27a', '#cf8f6c', 230, {
        nebula: ['#ff9c6a', '#ff6f9a'],
        nebulaStrength: 0.22,
        sunDir: [-0.51, 0.14, -0.85],
        sunColor: '#ffd9a0',
        sunStrength: 0.52,
      }),
    );

    // Rising sun
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xffd08a, fog: false }),
    );
    sun.position.set(-48, 13, -80);
    this.group.add(sun);
    this.sunGlow = createGlowSprite('#ffd9a0', 32, 0.48);
    this.sunGlow.position.copy(sun.position);
    this.group.add(this.sunGlow);
    // Anamorphic horizontal sun flare
    for (const [scaleX, scaleY, rotation, opacity] of [
      [48, 11, 0.02, 0.16],
      [66, 5, -0.04, 0.1],
    ] as const) {
      const ray = createGlowSprite('#ffcf9a', 1, opacity);
      ray.position.set(sun.position.x + 1, sun.position.y, sun.position.z + 0.6);
      ray.scale.set(scaleX, scaleY, 1);
      ray.material.rotation = rotation;
      this.group.add(ray);
      this.sunRays.push(ray);
    }

    // Painted dawn clouds drifting across the horizon
    for (const [x, y, z, sx, sy, opacity, color] of [
      [-34, 21, -76, 34, 8, 0.16, '#ffc7a4'],
      [16, 27, -92, 42, 9, 0.13, '#f2b4c0'],
      [58, 18, -78, 30, 7, 0.14, '#ffe0bc'],
      [-70, 15, -62, 26, 6, 0.11, '#ffb8a0'],
      [34, 13, -66, 24, 5.5, 0.1, '#ffdcc2'],
    ] as const) {
      const cloud = createGlowSprite(color, 1, opacity);
      cloud.position.set(x, y, z);
      cloud.scale.set(sx, sy, 1);
      this.group.add(cloud);
      this.cloudSprites.push({
        sprite: cloud,
        baseX: x,
        phase: x * 0.13,
        drift: 3 + Math.abs(y) * 0.14,
      });
    }

    addStageLights(this.group, {
      ambientColor: 0x6b5a58,
      ambientIntensity: 0.36,
      skyColor: 0xffd9b8,
      groundColor: 0x4f5a3a,
      hemiIntensity: 0.86,
      keyColor: 0xffd2a0,
      keyIntensity: 1.68,
      keyPosition: [-26, 16, -12],
      shadowRadius: 28,
      fillColor: 0x9ab8e0,
      fillIntensity: 0.4,
      fillPosition: [16, 10, 10],
      rimColor: 0xffe6c0,
      rimIntensity: 0.4,
      rimPosition: [8, 8, -22],
    });

    const dawnSet = addDiorama(this.group, 'scene_dawn');
    this.windmillBlades = dawnSet ? findNode(dawnSet, /Dawn_Windmill$/) : null;

    // Residual letters from Orlando's madness, slowly dissolving
    this.storm = new LetterStorm({
      center: [7.6, 3.9, -4.8],
      radius: 3.4,
      height: 4.2,
      count: 150,
      seed: 97,
      letters: 'ORLANDOANGELICASENNA',
      palette: ['#ecd9b4', '#e8bd78', '#a8c4e6', '#e4c9a8'],
      size: 0.3,
      opacity: 0.84,
    });
    this.group.add(this.storm.group);

    this.dust = createDust({
      count: 170,
      area: [36, 9, 30],
      center: [2, 3.2, -2],
      color: '#ffe3a8',
      size: 0.36,
      seed: 101,
      opacity: 0.5,
    });
    this.group.add(this.dust.points);

    // Vial and its sprout
    this.vial = addModel(this.group, 'ampolla', [0, 0, -20], 0, 1.1);
    if (this.vial) {
      this.vial.visible = false;
    }
    this.vialGlow = createGlowSprite('#ffe2a0', 1.5, 0.32);
    this.vialGlow.visible = false;
    this.group.add(this.vialGlow);

    this.sprout = new THREE.Group();
    this.sprout.position.set(5.6, 0.2, -0.8);
    const green = new THREE.MeshStandardMaterial({
      color: 0x6fc06a,
      roughness: 0.7,
      emissive: 0x2f7a3a,
      emissiveIntensity: 0.6,
    });
    const brightGreen = new THREE.MeshStandardMaterial({
      color: 0xb6ee8f,
      roughness: 0.6,
      emissive: 0x6fbf5a,
      emissiveIntensity: 0.9,
    });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.32, 6), green);
    stem.position.y = 0.16;
    this.sprout.add(stem);
    for (const sx of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 0), brightGreen);
      leaf.scale.set(1.5, 0.35, 0.8);
      leaf.position.set(sx * 0.13, 0.34, 0);
      leaf.rotation.z = sx * -0.5;
      this.sprout.add(leaf);
    }
    // The flower Astolfo promised: a bud on a taller stem that opens last
    const flowerStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.26, 6), green);
    flowerStem.position.y = 0.45;
    this.sprout.add(flowerStem);
    this.bloom = new THREE.Group();
    this.bloom.position.y = 0.6;
    const petal = new THREE.MeshStandardMaterial({ color: 0xffd2a6, roughness: 0.55, emissive: 0xff9a6a, emissiveIntensity: 0.35 });
    const heart = new THREE.MeshStandardMaterial({ color: 0xffd45a, roughness: 0.5, emissive: 0xffb02e, emissiveIntensity: 0.6 });
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), petal);
      leaf.scale.set(1.0, 0.3, 1.7);
      leaf.position.set(Math.sin(a) * 0.07, 0, Math.cos(a) * 0.07);
      leaf.rotation.y = a;
      leaf.rotation.x = 0.35;
      this.bloom.add(leaf);
    }
    this.bloom.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), heart));
    this.bloom.scale.setScalar(0.001);
    this.sprout.add(this.bloom);
    this.sprout.scale.setScalar(0.001);
    this.group.add(this.sprout);
    this.sproutGlow = createGlowSprite('#c8ffb0', 1.6, 0.3);
    this.sproutGlow.position.set(5.6, 0.6, -0.8);
    this.sproutGlow.visible = false;
    this.group.add(this.sproutGlow);

    // Swallows born from the settling letters
    const random = mulberry32(606);
    for (let i = 0; i < 16; i += 1) {
      const bird = addModel(this.group, 'rondine', [0, 0, 0], 0, 1.15);
      if (!bird) continue;
      bird.visible = false;
      const wings = [findNode(bird, /Rondine_WingL$/), findNode(bird, /Rondine_WingR$/)].filter(
        (n): n is THREE.Object3D => Boolean(n),
      );
      this.birds.push({
        object: bird,
        wings,
        wingBase: wings.map((w) => w.rotation.z),
        radius: 3.2 + random() * 5.5,
        height: 2.4 + random() * 5.2,
        phase: random() * Math.PI * 2,
        speed: 0.45 + random() * 0.5,
        scale: 1.0 + random() * 0.6,
      });
    }

    // Marks
    this.mark('dawn_sky', -16, 5.2, 12.5);
    this.mark('dawn_start', -8.5, 0.1, 9.0);
    this.mark('dawn_astolfo', 3.8, 0, 0.6);
    this.mark('dawn_astolfo_sit', 4.6, 0, -0.55);
    this.mark('dawn_orlando', 7.2, 0, -2.0);
    this.mark('dawn_vial_spot', 5.6, 0, -0.8);
    this.mark('dawn_hippo', -17.5, 0, -6.5);

    // Actors
    this.orlandoActor = new BlenderActor('orlando', { model: 'orlando', kind: 'human', headHeight: 2.1, phase: 0.6 });
    this.addActor(this.orlandoActor, 'dawn_orlando', -1.06, true);
    this.astolfoActor = new BlenderActor('astolfo', { model: 'astolfo', kind: 'human', headHeight: 1.65, phase: 1.2 });
    this.addActor(this.astolfoActor, 'dawn_start', 0.25, false);
    const ippogrifo = new BlenderActor('ippogrifo', { model: 'ippogrifo', kind: 'mount', headHeight: 1.6, phase: 2.0 });
    this.addActor(ippogrifo, 'dawn_hippo', 0.9, true);

    // A small hand-lettered sign near the sprout appears at the very end
    const sign = makeTextSprite('SENNO NUOVO · DA BERE FRESCO', {
      color: '#ffe2a8',
      background: '#1d1a30',
      fontSize: 44,
      width: 760,
      height: 120,
      padding: 34,
    });
    sign.scale.set(1.9, 0.31, 1);
    sign.position.set(7.15, 1.62, -0.3);
    sign.material.opacity = 0;
    (this as unknown as { sign: THREE.Sprite }).sign = sign;
    this.group.add(sign);
  }

  private get signSprite(): THREE.Sprite {
    return (this as unknown as { sign: THREE.Sprite }).sign;
  }

  override applyTimeline(film: CompiledFilm): void {
    const bottiglia = film.beats.find((b) => b.id === 'a6_04_bottiglia');
    const risveglio = film.beats.find((b) => b.id === 'a6_05_risveglio');
    const lettere = film.beats.find((b) => b.id === 'a6_06_lettere');
    const vaso = film.beats.find((b) => b.id === 'a6_09_vaso');
    if (bottiglia) this.bottigliaStart = bottiglia.start;
    if (risveglio) this.risveglioStart = risveglio.start;
    if (lettere) this.lettereStart = lettere.start;
    if (vaso) this.vasoStart = vaso.start;
  }

  override update(time: number): void {
    const t = time;
    this.dust.update(t);
    if (this.windmillBlades) this.windmillBlades.rotation.z = t * 0.38;
    this.sunGlow.material.opacity = 0.42 + pulse(t, 0.4) * 0.06;
    for (let i = 0; i < this.sunRays.length; i += 1) {
      const base =
        this.sunRays[i].userData.baseOpacity ??
        (this.sunRays[i].userData.baseOpacity = this.sunRays[i].material.opacity);
      this.sunRays[i].material.opacity = base * (0.85 + pulse(t, 0.5, i * 1.4) * 0.25);
    }
    for (let i = 0; i < this.cloudSprites.length; i += 1) {
      const cloud = this.cloudSprites[i];
      cloud.sprite.position.x = cloud.baseX + Math.sin(t * 0.035 + cloud.phase) * cloud.drift;
      const base =
        cloud.sprite.userData.baseOpacity ??
        (cloud.sprite.userData.baseOpacity = cloud.sprite.material.opacity);
      cloud.sprite.material.opacity = base * (0.86 + pulse(t, 0.18, i * 1.9) * 0.24);
    }

    // Letters fade as the swallows take over
    const fade = 1 - smoothstep(this.lettereStart + 1.0, this.lettereStart + 9.5, t);
    const intensity = 0.6 + smoothstep(this.lettereStart - 2, this.lettereStart + 2, t) * 0.6;
    this.storm.update(t, intensity, Math.max(0.001, fade * 0.84));
    this.storm.group.visible = fade > 0.01;

    // Vial: presented by Astolfo, then held under Orlando's nose, then planted
    const astolfoPos = this.astolfoActor.root.position;
    const orlandoPos = this.orlandoActor.root.position;
    if (this.vial) {
      const showFrom = t >= this.bottigliaStart - 0.1 && t < this.vasoStart;
      const planted = t >= this.vasoStart;
      this.vial.visible = showFrom || planted;
      if (planted) {
        this.vial.position.set(5.6, 0.2 + Math.sin(t * 1.4) * 0.015, -0.8);
        this.vial.rotation.set(0, t * 0.25, 0.04);
        this.vial.scale.setScalar(1.0);
      } else if (t >= this.risveglioStart) {
        const p = clamp01((t - this.risveglioStart) / 1.2);
        const x = astolfoPos.x + (orlandoPos.x - 0.92 - astolfoPos.x) * p;
        const z = astolfoPos.z + (orlandoPos.z + 0.42 - astolfoPos.z) * p;
        const y = 1.02 + 0.14 * p + Math.sin(t * 1.6) * 0.02;
        this.vial.position.set(x, y, z);
        this.vial.rotation.set(0.2, 0.5, -0.5);
        this.vial.scale.setScalar(1.1);
      } else if (showFrom) {
        this.vial.position.set(astolfoPos.x + 0.42, astolfoPos.y + 1.03 + Math.sin(t * 1.5) * 0.02, astolfoPos.z + 0.34);
        this.vial.rotation.set(0.1, -0.3 + Math.sin(t * 1.2) * 0.1, 0.12);
        this.vial.scale.setScalar(1.1);
      }
    }
    const vialPos = this.vial?.position ?? new THREE.Vector3();
    this.vialGlow.visible = Boolean(this.vial?.visible) && t >= this.bottigliaStart - 0.1;
    if (this.vialGlow.visible) {
      this.vialGlow.position.copy(vialPos);
      this.vialGlow.material.opacity = 0.24 + pulse(t, 1.8) * 0.08;
      this.vialGlow.scale.setScalar(1.5 + pulse(t, 1.4) * 0.22);
    }

    // Sprout grows after the vial is planted
    const growth = smoothstep(this.vasoStart + 1.6, this.vasoStart + 6.0, t);
    this.sprout.scale.setScalar(Math.max(0.001, 0.25 + growth * 1.15));
    this.sprout.rotation.z = Math.sin(t * 1.3) * 0.05;
    const open = smoothstep(this.vasoStart + 4.2, this.vasoStart + 7.0, t);
    this.bloom.scale.setScalar(Math.max(0.001, open));
    this.bloom.rotation.y = t * 0.2;
    this.sproutGlow.visible = growth > 0.01;
    this.sproutGlow.material.opacity = growth * (0.2 + pulse(t, 1.6) * 0.08);
    this.sproutGlow.scale.setScalar(1.2 + growth * 0.8);
    this.signSprite.material.opacity = smoothstep(this.vasoStart + 3.2, this.vasoStart + 6.0, t) * 0.95;

    // Swallows rise from the letters
    const birdProgress = t - (this.lettereStart - 0.2);
    for (const bird of this.birds) {
      const visible = birdProgress > 0;
      bird.object.visible = visible;
      if (!visible) continue;
      const a = bird.phase + t * bird.speed;
      const growthRadius = 1 + Math.min(1, birdProgress / 16) * 1.2;
      const r = bird.radius * growthRadius;
      const y = 1.4 + bird.height + Math.sin(t * 1.1 + bird.phase) * 0.7 + Math.min(birdProgress * 0.16, 7);
      bird.object.position.set(
        7.6 + Math.cos(a) * r,
        y,
        -3.6 + Math.sin(a) * r * 0.85,
      );
      const heading = -a + Math.PI / 2;
      bird.object.rotation.set(0.12, heading, Math.sin(t * 1.2 + bird.phase) * 0.25);
      bird.object.scale.setScalar(bird.scale * Math.min(1, birdProgress / 1.2));
      for (let i = 0; i < bird.wings.length; i += 1) {
        const sign = i === 0 ? 1 : -1;
        bird.wings[i].rotation.z = bird.wingBase[i] + Math.sin(t * 9 + bird.phase) * 0.55 * sign;
      }
    }
  }

  override applyQuality(low: boolean): void {
    (this.dust.points.material as THREE.PointsMaterial).size = low ? 0.28 : 0.36;
  }
}
