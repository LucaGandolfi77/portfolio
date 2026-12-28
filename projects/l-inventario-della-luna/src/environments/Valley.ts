import * as THREE from 'three';
import { BlenderActor } from '../characters/BlenderActor';
import type { ActionName, CompiledFilm } from '../data/types';
import { clamp01, easeOutCubic, lerp } from '../utils/math';
import { LetterStorm } from '../vfx/LetterStorm';
import {
  createDust,
  createGlowSprite,
  createSkyDome,
  createStarfield,
  makeTextSprite,
  updateStarfield,
} from '../vfx/effects';
import { BaseEnvironment } from './BaseEnvironment';
import {
  addDiorama,
  addModel,
  addStageLights,
  findNode,
  localToWorld,
  pulse,
} from './stage';

export class Valley extends BaseEnvironment {
  private readonly storm: LetterStorm;
  private readonly dust: ReturnType<typeof createDust>;
  private readonly stars: THREE.Points;
  private readonly lightning: THREE.PointLight;
  private readonly rigLight: THREE.PointLight;
  private readonly rig: THREE.Group;
  private readonly wheels: THREE.Object3D[] = [];
  private readonly horses: { model: THREE.Group; phase: number }[] = [];
  private readonly lanternGlows: THREE.Sprite[] = [];
  private readonly moonGlow: THREE.Sprite;
  private descendStart = 1e9;
  private calmStart = 1e9;
  private stormOpacity = 0.92;
  private landingTime = 1e9;
  private readonly giovanniActor: BlenderActor | null;
  private readonly fireflies: {
    sprite: THREE.Sprite;
    cx: number;
    cy: number;
    cz: number;
    phase: number;
    speed: number;
  }[] = [];

  constructor(id: string) {
    super(id, 'valley');
    this.fog = { color: 0x1a1430, near: 20, far: 98 };
    this.menuCamera = {
      position: new THREE.Vector3(-15, 9.5, 27),
      target: new THREE.Vector3(0, 5.2, -4),
      fov: 43,
    };

    // Sky
    this.group.add(
      createSkyDome('#0c0a24', '#6a2e4e', '#171126', 220, {
        nebula: ['#8b3dff', '#ff5f8f'],
        nebulaStrength: 0.3,
      }),
    );
    this.stars = createStarfield({ count: 520, radius: 160, seed: 11, size: 2.2, color: 0xf1e6ff });
    this.group.add(this.stars);
    const moon = addModel(this.group, 'lanterna', [-46, 44, -90], 0, 1);
    if (moon) moon.visible = false;
    const moonDisc = new THREE.Mesh(
      new THREE.IcosahedronGeometry(4.2, 2),
      new THREE.MeshStandardMaterial({
        color: 0xf0e6c8,
        emissive: 0xffe8b8,
        emissiveIntensity: 1.0,
        roughness: 0.9,
        fog: false,
      }),
    );
    moonDisc.position.set(-42, 44, -84);
    this.group.add(moonDisc);
    this.moonGlow = createGlowSprite('#ffe9c0', 16, 0.32);
    this.moonGlow.position.copy(moonDisc.position);
    this.group.add(this.moonGlow);

    // Lights — intention: a storm night. The key is the moon itself (north-west,
    // where it hangs in frame): cold, high, it separates the figures from the
    // hills. Orlando's storm is the only warm source. Faces in close shots are
    // carried by the camera-side soft key (CameraDirector.faceLight).
    const lights = addStageLights(this.group, {
      ambientColor: 0x2c2442,
      ambientIntensity: 0.42,
      skyColor: 0x6a64a8,
      groundColor: 0x24161f,
      hemiIntensity: 0.72,
      keyColor: 0xb4c4ff,
      keyIntensity: 1.7,
      keyPosition: [-20, 26, -20],
      shadowRadius: 26,
      fillColor: 0x8a6cc0,
      fillIntensity: 0.32,
      fillPosition: [-6, 8, 22],
      rimColor: 0xff8a4a,
      rimIntensity: 0.7,
      rimPosition: [18, 7, -6],
    });
    lights.key.target.position.set(2, 1, 0);
    this.lightning = new THREE.PointLight(0xff9a52, 14, 34, 2);
    this.lightning.position.set(5.8, 4.4, -2.2);
    this.group.add(this.lightning);
    const rimFill = new THREE.PointLight(0xffa25a, 10, 22, 2);
    rimFill.position.set(2, 2.5, 6);
    this.group.add(rimFill);

    // Diorama
    addDiorama(this.group, 'scene_valley');

    // Orlando's letter storm
    this.storm = new LetterStorm({
      center: [5.8, 3.7, -2.2],
      radius: 4.6,
      height: 7.2,
      count: 520,
      seed: 19,
      palette: ['#e4cda2', '#e6b265', '#d9895a', '#b596e0', '#d6cbbd'],
      size: 0.44,
      opacity: 0.86,
      eye: 0.55,
    });
    this.group.add(this.storm.group);

    this.dust = createDust({
      count: 170,
      area: [38, 11, 30],
      center: [0, 4.5, 2],
      color: '#ffcf9a',
      size: 0.42,
      seed: 21,
      opacity: 0.4,
    });
    this.group.add(this.dust.points);

    // Drifting fireflies among the ruins and flowers
    for (let i = 0; i < 10; i += 1) {
      const sprite = createGlowSprite(i % 3 === 0 ? '#8fe8ff' : '#ffe2a0', 0.95, 0.55);
      const cx = -10 + ((i * 37) % 24);
      const cz = -5 + ((i * 53) % 16);
      const cy = 0.8 + ((i * 29) % 10) * 0.2;
      sprite.position.set(cx, cy, cz);
      this.group.add(sprite);
      this.fireflies.push({
        sprite,
        cx,
        cy,
        cz,
        phase: i * 1.37,
        speed: 0.35 + (i % 4) * 0.12,
      });
    }

    // Chariot rig with comet horses
    this.rig = new THREE.Group();
    this.rig.name = 'chariot-rig';
    this.rig.position.set(-9.5, 0, 8.8);
    this.rig.rotation.y = 0.25;
    this.group.add(this.rig);
    const carro = addModel(this.rig, 'carro_elio', [0, 0, 0], 0, 1);
    if (carro) {
      const wheelL = findNode(carro, /Carro_WheelL$/);
      const wheelR = findNode(carro, /Carro_WheelR$/);
      if (wheelL) this.wheels.push(wheelL);
      if (wheelR) this.wheels.push(wheelR);
    }
    const horsePositions: [number, number, number][] = [
      [-0.55, 0.15, 5.2],
      [0.55, 0.15, 5.2],
      [-0.55, 0.15, 6.8],
      [0.55, 0.15, 6.8],
    ];
    horsePositions.forEach((pos, index) => {
      const horse = addModel(this.rig, 'cavallo_cometa', pos, 0, 1.15);
      if (horse) this.horses.push({ model: horse, phase: index * 1.3 });
    });
    for (const [lx, ly, lz, colour, scale] of [
      [0, 3.6, -1.6, '#ffbe5c', 2.8],
      [-0.82, 3.1, 1.55, '#ffbe5c', 2.0],
      [0.82, 3.1, 1.55, '#ffbe5c', 2.0],
      [0, 3.2, 3.7, '#ffcf7a', 2.8],
    ] as const) {
      const glow = createGlowSprite(colour, scale * 0.8, 0.26);
      glow.position.set(lx, ly, lz);
      this.rig.add(glow);
      this.lanternGlows.push(glow);
    }
    const rigLight = new THREE.PointLight(0xffa24a, 4.5, 24, 2);
    // outside the rig, which starts hidden: the number of lights must not change
    this.rigLight = rigLight;
    this.group.add(rigLight);
    this.rig.visible = false;

    // Sign for the chariot / sky inscription
    const banner = makeTextSprite('SCALA DEL CIELO', {
      color: '#ffd9a0',
      fontSize: 54,
    });
    banner.scale.set(7.5, 1.6, 1);
    banner.position.set(-12, 9.6, 12.5);
    banner.material.opacity = 0.0;
    this.group.add(banner);

    // Marks
    this.mark('valley_orlando', 5.8, 0, -2.0);
    this.mark('valley_pastore', -6.0, 0, 3.6);
    this.mark('valley_arrive', -16.5, 3.4, 17.5);
    this.mark('valley_crash', -11.2, 0.2, 12.4);
    this.mark('valley_arrive_hippo', -17.3, 3.8, 18.2);
    this.mark('valley_hippo_park', -16.4, 0.15, 13.6);
    this.mark('valley_mid', -2.8, 0, 5.2);
    // clear of ruin pillar 4, which sat on the Astolfo–Orlando eyeline
    this.mark('valley_orlando_front', 4.6, 0, 1.6);
    this.mark('valley_chariot', -9.5, 0, 8.8);
    this.mark('valley_chariot_astolfo', -8.0, 0, 10.9);
    this.mark('valley_chariot_seat', -8.75, 1.14, 8.4);
    this.mark('valley_giovanni', -9.9, 1.14, 9.4);

    // Actors
    const orlando = new BlenderActor('orlando', { model: 'orlando', kind: 'human', headHeight: 2.1, phase: 0.4 });
    this.addActor(orlando, 'valley_orlando', Math.atan2(-2.8 - 5.8, 5.2 + 2.0), true);
    const pastore = new BlenderActor('pastore', { model: 'pastore', kind: 'human', headHeight: 1.6, phase: 1.7 });
    this.addActor(pastore, 'valley_pastore', Math.atan2(3.2, 1.6), true);
    const astolfo = new BlenderActor('astolfo', { model: 'astolfo', kind: 'human', headHeight: 1.65, phase: 0.9 });
    this.addActor(astolfo, 'valley_crash', 0.5, false);
    const giovanni = new BlenderActor('giovanni', { model: 'giovanni', kind: 'human', headHeight: 1.75, phase: 2.2 });
    this.addActor(giovanni, 'valley_giovanni', -0.45, false);
    this.giovanniActor = giovanni;
    const ippogrifo = new BlenderActor('ippogrifo', { model: 'ippogrifo', kind: 'mount', headHeight: 1.6, phase: 1.1 });
    this.addActor(ippogrifo, 'valley_hippo_park', -0.5, false);
  }

  override applyTimeline(film: CompiledFilm): void {
    const descend = film.beats.find((b) => b.id === 'a1_10_carro_arriva');
    const land = film.beats.find((b) => b.id === 'a1_11_giovanni');
    if (descend) this.descendStart = descend.start;
    const oath = film.beats.find((b) => b.id === 'a1_09_giuramento');
    if (oath) this.calmStart = oath.start;
    if (land) this.landingTime = land.start;
  }

  override update(time: number): void {
    const t = time;
    // the storm is Orlando's rage: it peaks in his scenes and calms once Astolfo
    // has promised to fetch the rest (a1_09 onwards), and thins under dialogue
    const calm = t >= this.calmStart ? clamp01((t - this.calmStart) / 6) : 0;
    const intensity = (1.0 + Math.sin(t * 0.53) * 0.16 + Math.sin(t * 0.21 + 1.4) * 0.1) * (1 - calm * 0.35);
    this.stormOpacity += ((this.speaking ? 0.62 : 0.92) * (1 - calm * 0.3) - this.stormOpacity) * 0.08;
    this.storm.update(t, intensity, this.stormOpacity, this.viewer, 3.8);
    this.dust.update(t);
    this.stars.rotation.y = t * 0.004;
    updateStarfield(this.stars, t);
    for (const fly of this.fireflies) {
      const a = fly.phase + t * fly.speed;
      fly.sprite.position.set(
        fly.cx + Math.sin(a) * 2.4,
        fly.cy + Math.sin(t * 0.9 + fly.phase) * 0.45,
        fly.cz + Math.cos(a * 0.8) * 2.0,
      );
      fly.sprite.material.opacity = 0.34 + pulse(t, 1.9, fly.phase) * 0.34;
      const base = fly.sprite.userData.baseScale ?? (fly.sprite.userData.baseScale = fly.sprite.scale.x);
      fly.sprite.scale.setScalar(base * (0.8 + pulse(t, 2.2, fly.phase) * 0.35));
    }

    // lightning flickers behind the storm
    const flash = Math.pow(Math.max(0, Math.sin(t * 0.43 + 1.1)), 18);
    this.lightning.intensity = 8 + flash * 30 + Math.sin(t * 7.3) * 2;
    this.moonGlow.material.opacity = 0.28 + Math.sin(t * 0.5) * 0.05;

    // Chariot descent
    const landed = t >= this.landingTime;
    if (landed) {
      this.rig.visible = true;
      this.rig.position.set(-9.5, 0, 8.8);
      this.rig.rotation.set(0, 0.25, 0);
    } else if (t >= this.descendStart - 1.0) {
      const p = clamp01((t - (this.descendStart - 1.0)) / Math.max(0.01, this.landingTime - (this.descendStart - 1.0)));
      const e = easeOutCubic(p);
      this.rig.visible = true;
      this.rig.position.set(lerp(-19, -9.5, e), lerp(34, 0, e), lerp(15, 8.8, e));
      this.rig.rotation.set(0.12 * (1 - p), 0.25 + (1 - p) * 0.35, 0.08 * (1 - p));
    } else {
      this.rig.visible = false;
    }
    this.rigLight.intensity = this.rig.visible ? 4.5 : 0;
    this.rig.updateMatrix();
    this.rigLight.position.set(0, 3.2, 1.2).applyMatrix4(this.rig.matrix);
    if (this.giovanniActor && t < this.landingTime) this.giovanniActor.root.visible = false;

    // wheels & horses
    for (const wheel of this.wheels) wheel.rotation.x = -t * (this.rig.visible ? 2.4 : 0);
    for (const horse of this.horses) {
      horse.model.position.y = 0.15 + Math.sin(t * 4.6 + horse.phase) * 0.16;
      horse.model.rotation.x = Math.sin(t * 4.6 + horse.phase + 0.6) * 0.06;
    }
    for (let i = 0; i < this.lanternGlows.length; i += 1) {
      const g = this.lanternGlows[i];
      const base = g.userData.baseScale ?? (g.userData.baseScale = g.scale.x);
      g.scale.setScalar(base * (0.9 + pulse(t, 3.2, i * 1.1) * 0.25));
    }
  }

  override applyQuality(low: boolean): void {
    this.storm.group.visible = true;
    (this.dust.points.material as THREE.PointsMaterial).size = low ? 0.3 : 0.42;
  }
}
