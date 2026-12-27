import * as THREE from 'three';
import { BlenderActor } from '../characters/BlenderActor';
import type { CompiledFilm } from '../data/types';
import { clamp01, mulberry32 } from '../utils/math';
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
import {
  addDiorama,
  addModel,
  addStageLights,
  findNode,
  localToWorld,
  pulse,
} from './stage';

interface LabelMoth {
  object: THREE.Group;
  radius: number;
  height: number;
  phase: number;
  speed: number;
}

interface Fish {
  object: THREE.Group;
  x: number;
  y: number;
  z: number;
  r: number;
  speed: number;
  phase: number;
  scale: number;
}

export class Sea extends BaseEnvironment {
  private readonly sea: OblivionSea;
  private readonly stars: THREE.Points;
  private readonly dust: ReturnType<typeof createDust>;
  private readonly boat: THREE.Group | null;
  private readonly oars: THREE.Object3D[] = [];
  private readonly vial: THREE.Group | null;
  private readonly vialGlow: THREE.Sprite;
  private readonly tear: THREE.Sprite;
  private readonly eyeGlow: THREE.Sprite;
  private readonly whaleLight: THREE.PointLight;
  private readonly moths: LabelMoth[] = [];
  private readonly fish: Fish[] = [];
  private readonly astolfoActor: BlenderActor;
  private readonly whaleActor: BlenderActor;
  private readonly curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.2, 0.05, -3.4),
    new THREE.Vector3(-1.0, 0.05, -15),
    new THREE.Vector3(1.5, 0.05, -29),
    new THREE.Vector3(6.5, 0.05, -43),
    new THREE.Vector3(13, 0.05, -54),
  ]);
  private seaStart = 1e9;
  private seaEnd = 1e9;
  private tearStart = 1e9;
  private vialStart = 1e9;
  private readonly tmp = new THREE.Vector3();
  private readonly boatPos = new THREE.Vector3();
  private boatYaw = 0;
  private readonly wakeRings: THREE.Mesh[] = [];
  private readonly mistSprites: { sprite: THREE.Sprite; baseX: number; phase: number; drift: number }[] = [];

  constructor(id: string) {
    super(id, 'sea');
    this.fog = { color: 0x05070f, near: 18, far: 82 };
    this.menuCamera = {
      position: new THREE.Vector3(10, 8, 14),
      target: new THREE.Vector3(0, 2.5, -16),
      fov: 44,
    };

    this.group.add(
      createSkyDome('#030510', '#0e1838', '#04060e', 230, {
        nebula: ['#1f3bd8', '#6a3bd8'],
        nebulaStrength: 0.32,
      }),
    );
    this.stars = createStarfield({ count: 900, radius: 175, seed: 71, size: 2.3 });
    this.group.add(this.stars);
    const horizonGlow = createGlowSprite('#5f7fe0', 60, 0.12);
    horizonGlow.position.set(-20, 18, -110);
    this.group.add(horizonGlow);
    const moon = createCrescentMoon('#f4e9c8', 19);
    moon.position.set(-40, 36, -118);
    this.group.add(moon);
    const moonHalo = createGlowSprite('#bfd4ff', 38, 0.16);
    moonHalo.position.copy(moon.position);
    this.group.add(moonHalo);

    addStageLights(this.group, {
      ambientColor: 0x1a2444,
      ambientIntensity: 0.5,
      skyColor: 0x5c76d8,
      groundColor: 0x0a0e1c,
      hemiIntensity: 0.72,
      keyColor: 0xbfd0ff,
      keyIntensity: 1.25,
      keyPosition: [10, 24, 10],
      shadowRadius: 20,
      fillColor: 0x4058a8,
      fillIntensity: 0.4,
      fillPosition: [-10, 8, 8],
      rimColor: 0x5fd6e8,
      rimIntensity: 0.55,
      rimPosition: [0, 6, -20],
    });

    const diorama = addDiorama(this.group, 'scene_shore');
    // The sixth sea stack stood on the boat's route and hid Astolfo at the
    // turning point of the act; it now rises well off the port side.
    const stack = diorama ? findNode(diorama, /^Shore_Stack6$/) : null;
    const band = diorama ? findNode(diorama, /^Shore_StackBand6$/) : null;
    for (const node of [stack, band]) if (node) node.position.x -= 5.5;
    this.sea = new OblivionSea({ size: 400, segments: 84 });
    this.sea.mesh.position.set(0, 0.03, -30);
    this.group.add(this.sea.mesh);

    // Floating archive debris along the route
    const debris: [string, [number, number, number], number, number][] = [
      ['scaffale_a', [-8.5, -3.8, -15.5], 0.7, 0.66],
      ['scaffale_b', [9.5, -4.3, -25], -0.5, 0.72],
      ['scaffale_c', [-11.5, -3.5, -33], 0.35, 0.62],
      ['scaffale_a', [13.5, -4.0, -43], -0.85, 0.68],
      ['scaffale_c', [-6.5, -3.2, -48], 0.5, 0.55],
    ];
    for (const [model, pos, rot, scale] of debris) {
      addModel(this.group, model as 'scaffale_a' | 'scaffale_b' | 'scaffale_c', pos, rot, scale);
    }
    for (const [x, y, z, colour, scale] of [
      [-7.5, 2.6, -15.5, '#ffcf8a', 2.4],
      [9.2, 1.4, -25, '#8fe8ff', 2.2],
      [-10.5, 3.2, -33, '#ffcf8a', 2.2],
      [13.0, 1.8, -43, '#8fe8ff', 2.4],
      [-3, 4.5, -52, '#ffcf8a', 2.8],
    ] as const) {
      const glow = createGlowSprite(colour, scale, 0.32);
      glow.position.set(x, y, z);
      this.group.add(glow);
    }

    // The shelf-boat
    this.boat = addModel(this.group, 'barca', [0.2, 0.05, -3.4], 0, 1.0);
    if (this.boat) {
      // a small halo: the prow lantern sits behind Astolfo's head in most coverage
      const glow = createGlowSprite('#ffbe5c', 1.0, 0.3);
      glow.position.set(0, 2.48, 1.86);
      this.boat.add(glow);
      const light = new THREE.PointLight(0xffb460, 5, 20, 2);
      light.position.set(0, 2.74, 1.86);
      this.boat.add(light);
      const oarL = findNode(this.boat, /Barca_OarL$/);
      const oarR = findNode(this.boat, /Barca_OarR$/);
      if (oarL) this.oars.push(oarL);
      if (oarR) this.oars.push(oarR);
    }

    // Vial prop (empty until it appears in front of Astolfo)
    this.vial = addModel(this.group, 'ampolla', [0, 0, -10], 0, 1.0);
    let vialCoreVisible = false;
    if (this.vial) {
      const core = findNode(this.vial, /Ampolla_Core$/);
      if (core) core.visible = false;
      vialCoreVisible = Boolean(core);
      this.vial.visible = false;
    }
    void vialCoreVisible;
    this.vialGlow = createGlowSprite('#ffe2a0', 1.0, 0.35);
    this.vialGlow.visible = false;
    this.group.add(this.vialGlow);

    // Tear of the Dimenticatore
    this.tear = createGlowSprite('#c8f2ff', 1.2, 0.9);
    this.tear.visible = false;
    this.group.add(this.tear);

    // Glowing label moths drifting around the boat
    const random = mulberry32(909);
    for (let i = 0; i < 20; i += 1) {
      const moth = addModel(this.group, 'falena', [0, 0, -20], 0, 0.7 + random() * 0.45);
      if (!moth) continue;
      this.moths.push({
        object: moth,
        radius: 3.4 + random() * 5.4,
        height: 1.2 + random() * 5.0,
        phase: random() * Math.PI * 2,
        speed: 0.25 + random() * 0.5,
      });
    }
    for (let i = 0; i < 22; i += 1) {
      const fish = addModel(this.group, 'pesce_luna', [0, 0, 0], 0, 0.9 + random() * 0.8);
      if (!fish) continue;
      if (i % 2 === 0) {
        const halo = createGlowSprite('#7fe8ff', 1.05, 0.4);
        fish.add(halo);
      }
      this.fish.push({
        object: fish,
        x: -14 + random() * 32,
        y: 0.35 + random() * 1.4,
        z: -8 - random() * 54,
        r: 0.8 + random() * 1.5,
        speed: 0.3 + random() * 0.4,
        phase: random() * Math.PI * 2,
        scale: 1,
      });
    }

    // Soft mist banks drifting over the dark water
    for (const [x, y, z, scale, opacity, colour] of [
      [-8, 1.8, -18, 22, 0.07, '#7f9fe0'],
      [9, 2.0, -32, 26, 0.065, '#6f90d8'],
      [-3, 2.2, -46, 24, 0.06, '#86a6e8'],
      [12, 1.9, -12, 18, 0.055, '#9fb8ef'],
    ] as const) {
      const sprite = createGlowSprite(colour, scale, opacity);
      sprite.position.set(x, y, z);
      sprite.scale.set(scale * 1.8, scale * 0.55, 1);
      this.group.add(sprite);
      this.mistSprites.push({ sprite, baseX: x, phase: x * 0.29, drift: 4 + Math.abs(z) * 0.08 });
    }

    // Expanding rings around the whale
    for (let i = 0; i < 3; i += 1) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.93, 1.0, 64),
        new THREE.MeshBasicMaterial({
          color: 0x7fe8ff,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      ring.renderOrder = 2;
      this.group.add(ring);
      this.wakeRings.push(ring);
    }

    this.dust = createDust({
      count: 180,
      area: [36, 9, 70],
      center: [2, 3.5, -32],
      color: '#9fd8ff',
      size: 0.42,
      seed: 77,
      opacity: 0.4,
    });
    this.group.add(this.dust.points);

    // Marks
    this.mark('sea_boat_astolfo', 0, 0.56, -3.4);
    this.mark('sea_boat_vial', 13, 0.56, -54);
    this.mark('sea_whale', 4, 0.6, -40);
    this.mark('sea_vial', 17, 1.6, -65);

    this.astolfoActor = new BlenderActor('astolfo', {
      model: 'astolfo',
      kind: 'human',
      headHeight: 1.65,
      phase: 0.3,
    });
    this.addActor(this.astolfoActor, 'sea_boat_astolfo', 0, true);

    this.whaleActor = new BlenderActor('dimenticatore', {
      model: 'dimenticatore',
      kind: 'whale',
      headHeight: 3.2,
      hover: 0.25,
      phase: 1.4,
      scale: 1.18,
    });
    this.addActor(this.whaleActor, 'sea_whale', -0.3, false);
    this.eyeGlow = createGlowSprite('#ffcf7a', 3.0, 0.5);
    this.eyeGlow.position.set(1.25, 3.45, 3.0);
    this.whaleActor.root.add(this.eyeGlow);
    this.whaleLight = new THREE.PointLight(0xffbe5c, 0, 50, 2);
    this.group.add(this.whaleLight);
  }

  override applyTimeline(film: CompiledFilm): void {
    const remando = film.beats.find((b) => b.id === 'a4_04_remando');
    const act = film.acts.find((a) => a.id === 'atto4');
    const battesimo = film.beats.find((b) => b.id === 'a4_08_battesimo');
    const bottiglia = film.beats.find((b) => b.id === 'a4_09_bottiglia');
    if (remando) this.seaStart = remando.start;
    if (act) this.seaEnd = act.end;
    if (battesimo) this.tearStart = battesimo.start + 9.4;
    if (bottiglia) this.vialStart = bottiglia.start;
  }

  override update(time: number): void {
    const t = time;
    this.sea.update(t);
    this.dust.update(t);
    this.stars.rotation.y = t * 0.004;
    updateStarfield(this.stars, t);
    for (let i = 0; i < this.mistSprites.length; i += 1) {
      const mist = this.mistSprites[i];
      mist.sprite.position.x = mist.baseX + Math.sin(t * 0.06 + mist.phase) * mist.drift;
      const baseOpacity =
        mist.sprite.userData.baseOpacity ??
        (mist.sprite.userData.baseOpacity = mist.sprite.material.opacity);
      mist.sprite.material.opacity = baseOpacity * (0.8 + pulse(t, 0.19, i * 1.6) * 0.3);
    }

    if (this.boat) {
      const u = clamp01((t - this.seaStart) / Math.max(1, this.seaEnd - this.seaStart));
      const pathU = clamp01(u * 0.95);
      const pos = this.curve.getPointAt(pathU);
      const tangent = this.curve.getTangentAt(pathU);
      const yaw = Math.atan2(tangent.x, tangent.z);
      const bob = Math.sin(t * 1.4) * 0.05;
      this.boat.position.set(pos.x, 0.05 + bob, pos.z);
      this.boat.rotation.set(Math.sin(t * 0.9 + 0.4) * 0.018, yaw, Math.sin(t * 1.15) * 0.03);
      this.boatPos.set(pos.x, 0.05 + bob, pos.z);
      this.boatYaw = yaw;

      for (const oar of this.oars) {
        // keep 3.3 in step with OAR_RATE in compileScreenplay.ts (oar foley)
        oar.rotation.x = Math.sin(t * 3.3) * 0.45;
      }

      // Astolfo stands on deck facing the stern (toward the camera) while rowing
      const astolfoPos = localToWorld(this.boatPos, yaw, 0, 0.46, 0.2, this.tmp);
      this.astolfoActor.root.position.copy(astolfoPos);
      this.astolfoActor.root.rotation.y = yaw + Math.PI;
      this.astolfoActor.root.visible = true;
    }

    // Whale stays just behind Astolfo's shoulder, emerging from the dark sea
    const astolfoPos = this.astolfoActor.root.position;
    const whalePos = this.tmp.set(
      astolfoPos.x + 3.6 + Math.sin(t * 0.25) * 0.8,
      0.2 + Math.sin(t * 0.55) * 0.25,
      astolfoPos.z - 13.4,
    );
    this.whaleActor.root.position.copy(whalePos);
    this.whaleActor.root.rotation.y = -0.3 + Math.sin(t * 0.3) * 0.1;
    this.whaleActor.root.rotation.z = Math.sin(t * 0.45) * 0.025;

    const whaleVisible = this.whaleActor.root.visible;
    const eyeWorld = localToWorld(whalePos, this.whaleActor.root.rotation.y, 1.25, 3.45, 2.95);
    this.whaleLight.position.copy(eyeWorld);
    this.whaleLight.intensity = whaleVisible ? 15 + pulse(t, 1.4) * 5 : 0;
    this.eyeGlow.material.opacity = 0.38 + pulse(t, 1.6) * 0.12;

    for (let i = 0; i < this.wakeRings.length; i += 1) {
      const ring = this.wakeRings[i];
      const period = 5.4;
      const age = ((t + i * (period / 3)) % period) / period;
      ring.visible = whaleVisible;
      if (!whaleVisible) continue;
      const radius = 2.2 + age * 12.5;
      ring.position.set(whalePos.x + 0.4, 0.12, whalePos.z + 1.0);
      ring.scale.setScalar(radius);
      (ring.material as THREE.MeshBasicMaterial).opacity = Math.sin(Math.min(1, age * 4) * Math.PI * 0.5) * (1 - age) * 0.44;
    }

    // Tear drop
    if (t >= this.tearStart && t <= this.tearStart + 5.5 && whaleVisible) {
      const p = clamp01((t - this.tearStart) / 3.2);
      this.tear.visible = true;
      this.tear.position.set(
        eyeWorld.x - p * 1.3,
        eyeWorld.y - p * p * 3.2,
        eyeWorld.z + p * 2.2,
      );
      this.tear.material.opacity = 0.9 * (1 - clamp01((t - this.tearStart - 3.4) / 2.1));
      const base = 1.1 + Math.sin(p * Math.PI) * 0.8;
      this.tear.scale.setScalar(base);
    } else {
      this.tear.visible = false;
    }

    // Vial appears in front of Astolfo when he finds it
    const vialVisible = t >= this.vialStart - 0.1;
    if (this.vial) {
      this.vial.visible = vialVisible;
      if (vialVisible) {
        this.vial.position.set(astolfoPos.x + 0.72, astolfoPos.y + 1.28 + Math.sin(t * 1.5) * 0.04, astolfoPos.z - 0.55);
        this.vial.rotation.set(0.1, t * 0.4, Math.sin(t * 1.2) * 0.08);
      }
    }
    this.vialGlow.visible = vialVisible;
    if (vialVisible) {
      this.vialGlow.position.set(astolfoPos.x + 0.72, astolfoPos.y + 1.28, astolfoPos.z - 0.55);
      this.vialGlow.material.opacity = 0.24 + pulse(t, 1.7) * 0.08;
    }

    // Label moths swarm around the boat
    for (const moth of this.moths) {
      const a = moth.phase + t * moth.speed * 0.4;
      const outward = Math.min(1, Math.max(0, (t - this.seaStart + 2) / 8));
      moth.object.position.set(
        astolfoPos.x + Math.cos(a) * moth.radius * outward,
        astolfoPos.y + moth.height + Math.sin(t * 1.1 + moth.phase) * 0.5,
        astolfoPos.z - 3.5 - Math.sin(a) * moth.radius * 0.8 + Math.cos(a * 1.3) * 1.2,
      );
      moth.object.rotation.set(
        Math.sin(t * 5.2 + moth.phase) * 0.35,
        a + Math.PI / 2,
        Math.cos(t * 4.4 + moth.phase) * 0.3,
      );
      // A moth that drifts into the lens shrinks away instead of filling the frame
      const near = moth.object.position.distanceTo(this.viewer);
      moth.object.scale.setScalar(Math.min(1, Math.max(0, (near - 1.2) / 1.6)));
      moth.object.visible = outward > 0.05 && near > 1.2;
    }
    for (const f of this.fish) {
      const a = f.phase + t * f.speed;
      f.object.position.set(f.x + Math.cos(a) * f.r, f.y + Math.sin(t * 1.2 + f.phase) * 0.15, f.z + Math.sin(a) * f.r);
      f.object.rotation.y = -a + Math.PI / 2;
      f.object.rotation.z = Math.sin(t * 3 + f.phase) * 0.15;
    }
  }

  override applyQuality(low: boolean): void {
    (this.dust.points.material as THREE.PointsMaterial).size = low ? 0.3 : 0.42;
    for (let i = 0; i < this.moths.length; i += 1) {
      if (low && i > 9) this.moths[i].object.visible = false;
    }
    for (let i = 0; i < this.fish.length; i += 1) {
      if (low && i > 13) this.fish[i].object.visible = false;
    }
  }
}
