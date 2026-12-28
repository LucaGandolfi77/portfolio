import * as THREE from 'three';
import { BlenderActor } from '../characters/BlenderActor';
import { mulberry32 } from '../utils/math';
import {
  createDust,
  createGlowSprite,
  createLightString,
  createSkyDome,
  createStarfield,
  updateStarfield,
} from '../vfx/effects';
import { BaseEnvironment } from './BaseEnvironment';
import {
  addDiorama,
  addModel,
  addStageLights,
  findNode,
  pulse,
} from './stage';

interface ChorusItem {
  object: THREE.Group;
  radius: number;
  height: number;
  angle: number;
  speed: number;
  bob: number;
  phase: number;
}

export class Carnival extends BaseEnvironment {
  private readonly stars: THREE.Points;
  private readonly dust: ReturnType<typeof createDust>;
  private readonly carousel: THREE.Group | null;
  private readonly spinner: THREE.Object3D | null;
  private readonly confetti: THREE.InstancedMesh;
  private readonly confettiSeeds: {
    x: number;
    y: number;
    z: number;
    speed: number;
    phase: number;
    spin: number;
    sway: number;
  }[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly chorus: ChorusItem[] = [];
  private readonly glows: THREE.Sprite[] = [];
  private readonly coloredLights: { light: THREE.PointLight; base: number; phase: number }[] = [];
  private readonly moths: { object: THREE.Group; radius: number; height: number; phase: number }[] = [];
  private readonly balloons: {
    group: THREE.Group;
    base: THREE.Vector3;
    phase: number;
    bob: number;
    sway: number;
  }[] = [];
  private readonly ferrisWheel: THREE.Object3D | null;

  constructor(id: string) {
    super(id, 'carnival');
    this.fog = { color: 0x150c30, near: 28, far: 112 };
    this.menuCamera = {
      position: new THREE.Vector3(-13.5, 8.5, 21),
      target: new THREE.Vector3(0, 4.6, -6),
      fov: 43,
    };

    this.group.add(
      createSkyDome('#0a0624', '#3c1d5a', '#130b26', 230, {
        nebula: ['#b02cff', '#ff4c9a'],
        nebulaStrength: 0.28,
      }),
    );
    this.stars = createStarfield({ count: 760, radius: 170, seed: 83, size: 2.3, color: 0xffe9f2 });
    this.group.add(this.stars);

    addStageLights(this.group, {
      ambientColor: 0x3d2c5c,
      ambientIntensity: 0.46,
      skyColor: 0xb08cff,
      groundColor: 0x2c1638,
      hemiIntensity: 0.72,
      keyColor: 0xffc98a,
      keyIntensity: 1.38,
      keyPosition: [12, 26, 16],
      shadowRadius: 28,
      fillColor: 0xff6aa8,
      fillIntensity: 0.42,
      fillPosition: [-14, 10, 10],
      rimColor: 0x4fd6e8,
      rimIntensity: 0.6,
      rimPosition: [-6, 8, -20],
    });

    for (const [color, pos, intensity, distance] of [
      [0xffb060, [9, 5.2, -8], 22, 30],
      [0xff6a9a, [-12, 5.2, -10], 16, 28],
      [0x4fd6e8, [0, 4.2, 1], 10, 22],
      [0xffd27a, [0, 6.5, -15], 6.5, 24],
    ] as const) {
      const light = new THREE.PointLight(color, intensity, distance, 2);
      light.position.set(pos[0], pos[1], pos[2]);
      this.group.add(light);
      this.coloredLights.push({ light, base: intensity, phase: this.coloredLights.length * 1.3 });
    }

    const carnivalSet = addDiorama(this.group, 'scene_carnival');
    this.ferrisWheel = carnivalSet ? findNode(carnivalSet, /Carnival_FerrisWheel$/) : null;

    // Spinning carousel
    this.carousel = addModel(this.group, 'giostra', [9.3, 0, -8.2], 0.2, 1.0);
    this.spinner = this.carousel ? findNode(this.carousel, /Giostra_Rotante$/) : null;

    // Glow halos
    for (const [x, y, z, colour, scale] of [
      [9.3, 5.4, -8.2, '#ffcf8a', 6.2],
      [-12, 6.8, -11.5, '#ff9ac2', 5.6],
      [0, 11.5, -16, '#ffe1a0', 4.6],
      [-8.5, 8.0, -21, '#ffe1a0', 5.0],
      [0, 2.4, 3.2, '#8fe8ff', 2.6],
    ] as const) {
      const glow = createGlowSprite(colour, scale, 0.3);
      glow.position.set(x, y, z);
      this.group.add(glow);
      this.glows.push(glow);
    }

    // Confetti
    const random = mulberry32(1213);
    const count = 280;
    const geo = new THREE.PlaneGeometry(0.18, 0.11);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: false });
    this.confetti = new THREE.InstancedMesh(geo, mat, count);
    this.confetti.frustumCulled = false;
    const colors = [0xffd27a, 0xff5a6a, 0x5fe0e6, 0xb48cff, 0xfff3dc, 0xff9a4a];
    const color = new THREE.Color();
    for (let i = 0; i < count; i += 1) {
      this.confettiSeeds.push({
        x: (random() - 0.5) * 38,
        y: random() * 15,
        z: -16 + random() * 27,
        speed: 0.8 + random() * 1.6,
        phase: random() * Math.PI * 2,
        spin: 1 + random() * 3,
        sway: 0.6 + random() * 1.4,
      });
      color.setHex(colors[i % colors.length]);
      this.confetti.setColorAt(i, color);
    }
    if (this.confetti.instanceColor) this.confetti.instanceColor.needsUpdate = true;
    this.group.add(this.confetti);

    // Floating chorus of lost objects
    const pool: { model: 'libro' | 'chiave' | 'lettera' | 'orologio' | 'bottiglia' | 'lanterna'; scale: number }[] = [
      { model: 'libro', scale: 0.95 },
      { model: 'chiave', scale: 1.1 },
      { model: 'lettera', scale: 1.15 },
      { model: 'orologio', scale: 1.0 },
      { model: 'bottiglia', scale: 1.1 },
      { model: 'lanterna', scale: 1.0 },
    ];
    for (let i = 0; i < 14; i += 1) {
      const pick = pool[i % pool.length];
      const obj = addModel(this.group, pick.model, [0, 0, -30], 0, pick.scale);
      if (!obj) continue;
      this.chorus.push({
        object: obj,
        radius: 4.1 + random() * 2.1,
        height: 2.2 + random() * 3.8,
        angle: (i / 14) * Math.PI * 2 + random() * 0.3,
        speed: 0.16 + random() * 0.2,
        bob: 0.3 + random() * 0.4,
        phase: random() * Math.PI * 2,
      });
    }
    for (let i = 0; i < 10; i += 1) {
      const moth = addModel(this.group, 'falena', [0, 0, 0], 0, 1.0 + random() * 0.5);
      if (!moth) continue;
      this.moths.push({
        object: moth,
        radius: 4 + random() * 8,
        height: 3 + random() * 6,
        phase: random() * Math.PI * 2,
      });
    }

    this.dust = createDust({
      count: 190,
      area: [42, 15, 38],
      center: [0, 5.5, -4],
      color: '#ffe2a8',
      size: 0.5,
      seed: 89,
      opacity: 0.5,
    });
    this.group.add(this.dust.points);

    // Festoon light strings strung between the lantern posts and the big top
    const festoonColors = ['#ffd27a', '#ffe8b0', '#ff7a9a', '#8fe8ff', '#ffb060'];
    const strings: [THREE.Vector3, THREE.Vector3, number, number][] = [
      [new THREE.Vector3(-8, 4.6, 6), new THREE.Vector3(8.5, 4.6, 6.5), 1.9, 15],
      [new THREE.Vector3(-8, 4.6, 6), new THREE.Vector3(-18, 4.6, 2), 1.5, 11],
      [new THREE.Vector3(8.5, 4.6, 6.5), new THREE.Vector3(18, 4.6, 1), 1.5, 11],
      [new THREE.Vector3(-10.5, 4.6, -6), new THREE.Vector3(10.5, 4.6, -4.5), 1.8, 15],
      [new THREE.Vector3(-3, 4.6, -12.5), new THREE.Vector3(7, 4.6, -13), 1.2, 9],
      [new THREE.Vector3(-5.2, 12.1, -16.6), new THREE.Vector3(-12, 11.3, -14), 2.0, 11],
      [new THREE.Vector3(7, 4.6, -13), new THREE.Vector3(17.2, 4.6, -11.6), 1.7, 12],
    ];
    for (const [from, to, sag, bulbs] of strings) {
      const string = createLightString(from, to, {
        bulbs,
        sag,
        colors: festoonColors,
        bulbSize: 0.1,
        glowEvery: 2,
      });
      this.group.add(string);
    }

    // Escaped balloons drifting above the crowd
    const balloonSpecs: [number, number, number, string][] = [
      [-14.5, 8.0, -5.0, '#3aa7a4'],
      [-10.8, 9.3, -10.8, '#d06a86'],
      [1.8, 9.1, -13.6, '#ffd27a'],
      [13.2, 8.6, -4.2, '#3aa7a4'],
      [-4.6, 8.7, 2.2, '#d06a86'],
      [10.4, 9.7, -12.8, '#f3e7cd'],
      [16.2, 8.4, 1.6, '#b48cff'],
    ];
    for (let i = 0; i < balloonSpecs.length; i += 1) {
      const [bx, by, bz, color] = balloonSpecs[i];
      const group = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.45,
        metalness: 0.05,
        emissive: color,
        emissiveIntensity: 0.28,
      });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), mat);
      body.scale.set(1, 1.22, 1);
      group.add(body);
      const knot = new THREE.Mesh(
        new THREE.ConeGeometry(0.12, 0.18, 6),
        new THREE.MeshStandardMaterial({ color, roughness: 0.5 }),
      );
      knot.position.y = -0.72;
      group.add(knot);
      const stringGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -0.8, 0),
        new THREE.Vector3(Math.sin(i) * 0.35, -2.4, Math.cos(i) * 0.3),
        new THREE.Vector3(Math.sin(i * 1.7) * 0.5, -4.2, Math.cos(i * 2.1) * 0.4),
      ]);
      group.add(
        new THREE.Line(
          stringGeo,
          new THREE.LineBasicMaterial({ color: 0xf3e7cd, transparent: true, opacity: 0.55 }),
        ),
      );
      group.position.set(bx, by, bz);
      this.group.add(group);
      this.balloons.push({
        group,
        base: new THREE.Vector3(bx, by, bz),
        phase: i * 1.17,
        bob: 0.3 + (i % 3) * 0.12,
        sway: 0.4 + (i % 4) * 0.14,
      });
    }

    // Soft coloured spotlights fanning out from the carousel canopy
    const beamColors = [0xffd27a, 0xff7aa8, 0x6fe0e8];
    for (let i = 0; i < 3; i += 1) {
      const dir = new THREE.Vector3(
        Math.sin(-1.9 + i * 0.95),
        -0.78,
        Math.cos(-1.9 + i * 0.95),
      ).normalize();
      const coneGeo = new THREE.ConeGeometry(1.5, 12, 18, 1, true);
      coneGeo.translate(0, -6, 0);
      const beam = new THREE.Mesh(
        coneGeo,
        new THREE.MeshBasicMaterial({
          color: beamColors[i],
          transparent: true,
          opacity: 0.03,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
        }),
      );
      beam.position.set(9.3, 6.3, -8.2);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
      this.group.add(beam);
    }

    // Marks
    this.mark('carnival_astolfo', 0, 0.25, 3.2);
    // Indice and Giovanni stand a conversation's distance from the stage centre;
    // the audience mark is where Astolfo sings to.
    this.mark('carnival_indice', 2.6, 1.1, 0.6);
    this.mark('carnival_giovanni', -3.4, 0.15, 1.6);
    this.mark('carnival_audience', 0, 0.25, 14);

    const astolfo = new BlenderActor('astolfo', { model: 'astolfo', kind: 'human', headHeight: 1.65, phase: 0.5 });
    this.addActor(astolfo, 'carnival_astolfo', -0.25, true);
    const indice = new BlenderActor('indice', {
      model: 'indice',
      kind: 'human',
      headHeight: 1.85,
      hover: 0.12,
      phase: 1.8,
    });
    this.addActor(indice, 'carnival_indice', -0.7, true);
    const giovanni = new BlenderActor('giovanni', { model: 'giovanni', kind: 'human', headHeight: 1.75, phase: 2.6 });
    this.addActor(giovanni, 'carnival_giovanni', 1.14, true);
  }

  override update(time: number): void {
    const t = time;
    this.dust.update(t);
    this.stars.rotation.y = t * 0.005;
    updateStarfield(this.stars, t);
    if (this.spinner) this.spinner.rotation.y = t * 0.45;
    if (this.ferrisWheel) this.ferrisWheel.rotation.z = t * 0.24;
    if (this.carousel) this.carousel.position.y = Math.sin(t * 0.8) * 0.03;
    for (const balloon of this.balloons) {
      balloon.group.position.set(
        balloon.base.x + Math.sin(t * 0.35 + balloon.phase) * balloon.sway,
        balloon.base.y + Math.sin(t * 0.8 + balloon.phase) * balloon.bob,
        balloon.base.z + Math.cos(t * 0.3 + balloon.phase) * balloon.sway * 0.7,
      );
      balloon.group.rotation.z = Math.sin(t * 0.6 + balloon.phase) * 0.08;
    }

    // Confetti flutter
    for (let i = 0; i < this.confettiSeeds.length; i += 1) {
      const s = this.confettiSeeds[i];
      const y = ((s.y - t * s.speed) % 15 + 15) % 15;
      this.dummy.position.set(
        s.x + Math.sin(t * 0.7 + s.phase) * s.sway,
        y,
        s.z + Math.cos(t * 0.55 + s.phase) * s.sway * 0.7,
      );
      this.dummy.rotation.set(t * s.spin + s.phase, t * s.spin * 0.7, Math.sin(t * 2 + s.phase) * 0.8);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.confetti.setMatrixAt(i, this.dummy.matrix);
    }
    this.confetti.instanceMatrix.needsUpdate = true;

    // Chorus orbits the stage
    for (const item of this.chorus) {
      const a = item.angle + t * item.speed;
      item.object.position.set(
        Math.cos(a) * item.radius,
        item.height + Math.sin(t * 1.2 + item.phase) * item.bob,
        -1.5 + Math.sin(a) * item.radius * 0.75,
      );
      item.object.rotation.set(
        Math.sin(t * 0.8 + item.phase) * 0.3,
        a + Math.PI / 2 + t * 0.2,
        Math.cos(t * 0.7 + item.phase) * 0.25,
      );
    }
    for (const moth of this.moths) {
      const a = moth.phase + t * 0.35;
      moth.object.position.set(
        Math.cos(a) * moth.radius,
        moth.height + Math.sin(t * 1.3 + moth.phase) * 0.6,
        -3 + Math.sin(a) * moth.radius * 0.8,
      );
      moth.object.rotation.set(Math.sin(t * 4.5 + moth.phase) * 0.3, a + Math.PI / 2, Math.cos(t * 3.8 + moth.phase) * 0.25);
    }
    for (let i = 0; i < this.glows.length; i += 1) {
      const glow = this.glows[i];
      const base = glow.userData.baseScale ?? (glow.userData.baseScale = glow.scale.x);
      glow.scale.setScalar(base * (0.88 + pulse(t, 2.6, i * 1.1) * 0.24));
    }
    for (const item of this.coloredLights) {
      item.light.intensity = item.base * (0.82 + pulse(t, 2.2, item.phase) * 0.3);
    }
  }

  override applyQuality(low: boolean): void {
    (this.dust.points.material as THREE.PointsMaterial).size = low ? 0.32 : 0.5;
    this.confetti.count = low ? 140 : this.confettiSeeds.length;
  }
}
