import * as THREE from 'three';
import { BlenderActor } from '../characters/BlenderActor';
import type { CompiledFilm } from '../data/types';
import { mulberry32 } from '../utils/math';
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
  createEarth,
  pulse,
} from './stage';

interface Moth {
  object: THREE.Group;
  cx: number;
  cy: number;
  cz: number;
  r: number;
  speed: number;
  phase: number;
  bob: number;
}

interface FloatingBook {
  object: THREE.Group;
  baseY: number;
  baseRotY: number;
  phase: number;
  bob: number;
  spin: number;
}

function createArchiveChartTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    const gold = 'rgba(255, 214, 140, 0.85)';
    const teal = 'rgba(125, 224, 232, 0.72)';
    const pale = 'rgba(244, 232, 208, 0.6)';
    ctx.clearRect(0, 0, size, size);

    // concentric star-chart rings
    for (const [radius, color, width] of [
      [500, gold, 3],
      [478, pale, 1.2],
      [420, teal, 1.6],
      [352, gold, 1.4],
      [268, pale, 1.2],
      [186, teal, 1.6],
      [96, gold, 1.4],
    ] as const) {
      ctx.beginPath();
      ctx.arc(c, c, radius, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }

    // degree ticks around the rim
    for (let deg = 0; deg < 360; deg += 3) {
      const a = (deg * Math.PI) / 180;
      const long = deg % 30 === 5 || deg % 30 === 20;
      const mid = deg % 15 === 0;
      const inner = 420 - (long ? 46 : mid ? 28 : 14);
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * 420, c + Math.sin(a) * 420);
      ctx.lineTo(c + Math.cos(a) * inner, c + Math.sin(a) * inner);
      ctx.strokeStyle = deg % 15 === 0 ? gold : teal;
      ctx.lineWidth = long ? 2.4 : 1.1;
      ctx.stroke();
    }

    // spiral catalogue arcs
    for (let arm = 0; arm < 4; arm += 1) {
      const base = (arm * Math.PI) / 2;
      ctx.beginPath();
      for (let step = 0; step <= 60; step += 1) {
        const t = step / 250;
        const radius = 100 + t * 320;
        const angle = base + t * Math.PI * 1.45;
        const x = c + Math.cos(angle) * radius;
        const y = c + Math.sin(angle) * radius;
        if (step === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(150, 190, 255, 0.3)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // constellations drawn between catalogued stars
    let seed = 4242;
    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let cIdx = 0; cIdx < 7; cIdx += 1) {
      const baseA = (cIdx / 7) * Math.PI * 2 + 0.4;
      const baseR = 210 + rand() * 140;
      const pts: [number, number][] = [];
      let a = baseA;
      let r = baseR;
      for (let k = 0; k < 5; k += 1) {
        pts.push([c + Math.cos(a) * r, c + Math.sin(a) * r]);
        a += (rand() - 0.5) * 0.28;
        r += (rand() - 0.5) * 54;
      }
      ctx.beginPath();
      pts.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = 'rgba(244, 232, 208, 0.42)';
      ctx.lineWidth = 1.15;
      ctx.stroke();
      for (const [x, y] of pts) {
        ctx.beginPath();
        ctx.arc(x, y, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = gold;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y, 8.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 214, 140, 0.32)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // rim inscription
    const text = '· CATALOGO GENERALE · ARCHIVIO LUNARE · SCAFFALE 34 · INVENTARIO DELLA LUNA ';
    ctx.fillStyle = 'rgba(255, 224, 168, 0.82)';
    ctx.font = '600 24px "Palatino Linotype", Palatino, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const rText = 452;
    for (let i = 0; i < text.length; i += 1) {
      const a = (i / text.length) * Math.PI * 2 - Math.PI / 2;
      ctx.save();
      ctx.translate(c + Math.cos(a) * rText, c + Math.sin(a) * rText);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText(text[i], 0, 0);
      ctx.restore();
    }

    // cardinal diamonds
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 - Math.PI / 2;
      const x = c + Math.cos(a) * 352;
      const y = c + Math.sin(a) * 352;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a + Math.PI / 4);
      ctx.fillStyle = 'rgba(255, 214, 140, 0.78)';
      ctx.fillRect(-11, -11, 22, 22);
      ctx.restore();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

export class Archive extends BaseEnvironment {
  private readonly stars: THREE.Points;
  private readonly earth: THREE.Group;
  private readonly earthGlow: THREE.Sprite;
  private readonly dust: ReturnType<typeof createDust>;
  private readonly moths: Moth[] = [];
  private readonly jar: THREE.Group | null;
  private readonly jarGlow: THREE.Sprite;
  private readonly gateLight: THREE.PointLight;
  private readonly lampGlows: THREE.Sprite[] = [];
  private readonly earthGroup: THREE.Group = new THREE.Group();
  private readonly earthRings: THREE.Mesh[] = [];
  private readonly floatingBooks: FloatingBook[] = [];

  constructor(id: string) {
    super(id, 'archive');
    this.fog = { color: 0x0f1736, near: 32, far: 118 };
    this.menuCamera = {
      position: new THREE.Vector3(-10.5, 6.2, 22.5),
      target: new THREE.Vector3(0.5, 6.4, -9),
      fov: 43,
    };

    this.group.add(
      createSkyDome('#050818', '#1c2b5c', '#0a0d20', 230, {
        nebula: ['#3b4dff', '#b44cff'],
        nebulaStrength: 0.26,
      }),
    );
    this.stars = createStarfield({ count: 900, radius: 175, seed: 37, size: 2.2, color: 0xe6ecff });
    this.group.add(this.stars);

    // Planet Earth hanging over the lunar archive, circled by armillary rings
    this.earthGroup.position.set(-20, 31, -74);
    this.earthGroup.rotation.set(0.35, 0.9, 0.18);
    this.earth = createEarth(13);
    this.earthGroup.add(this.earth);
    this.group.add(this.earthGroup);
    this.earthGlow = createGlowSprite('#7fc4ff', 44, 0.2);
    this.earthGlow.position.copy(this.earthGroup.position);
    this.group.add(this.earthGlow);
    const ringSpecs: [number, number, number, [number, number, number], string][] = [
      [16.5, 0.075, 0, [0.9, 0.25, 0.4], '#ffd58a'],
      [19.2, 0.06, 1, [0.3, 1.05, 0.25], '#7fe8ff'],
      [22.0, 0.05, 2, [0.55, 0.4, 1.2], '#b7a6ff'],
    ];
    for (const [radius, tube, index, rot, color] of ringSpecs) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius, tube, 6, 84),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      );
      ring.position.copy(this.earthGroup.position);
      ring.rotation.set(rot[0], rot[1], rot[2]);
      ring.userData.spin = 0.12 + index * 0.05;
      ring.userData.phase = index * 1.7;
      this.group.add(ring);
      this.earthRings.push(ring);
    }

    // Holographic star-chart projection on the crater floor
    const chart = new THREE.Mesh(
      new THREE.CircleGeometry(22, 96),
      new THREE.MeshBasicMaterial({
        map: createArchiveChartTexture(),
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    );
    chart.rotation.x = -Math.PI / 2;
    chart.position.y = 0.23;
    chart.renderOrder = 2;
    this.group.add(chart);

    addStageLights(this.group, {
      ambientColor: 0x2b3558,
      ambientIntensity: 0.44,
      skyColor: 0x8fa2ec,
      groundColor: 0x262a3a,
      hemiIntensity: 0.68,
      keyColor: 0xdbe4ff,
      keyIntensity: 1.42,
      keyPosition: [-22, 32, 20],
      shadowRadius: 34,
      fillColor: 0x8aa2ff,
      fillIntensity: 0.36,
      fillPosition: [18, 12, 14],
      rimColor: 0xffb060,
      rimIntensity: 0.5,
      rimPosition: [4, 8, -24],
    });

    addDiorama(this.group, 'scene_archive');

    // Extra shelf towers flanking the gate
    const shelfSpecs: [string, [number, number, number], number, number][] = [
      ['scaffale_a', [-7.6, 0, -15.2], 0.25, 0.72],
      ['scaffale_b', [7.8, 0, -15.6], -0.28, 0.7],
      ['scaffale_c', [-18.5, 0, 2.6], 0.9, 0.62],
      ['scaffale_a', [19.0, 0, 1.2], -0.8, 0.62],
      ['scaffale_b', [-5.4, 0, -21], 0.1, 0.82],
      ['scaffale_c', [5.2, 0, -22], -0.12, 0.85],
      ['scaffale_a', [26, 0, -12], -1.2, 0.7],
      ['scaffale_c', [-28, 0, -12], 1.2, 0.68],
    ];
    for (const [model, pos, rot, scale] of shelfSpecs) {
      addModel(this.group, model as 'scaffale_a' | 'scaffale_b' | 'scaffale_c', pos, rot, scale);
    }

    // Crisp label above the archive gate (opaque plate hides the diorama's painted lines)
    const sign = makeTextSprite('SCAFFALE 34', {
      color: '#2a2236',
      background: '#efe3c8',
      fontSize: 78,
      width: 660,
      height: 176,
      padding: 40,
    });
    sign.scale.set(4.42, 1.18, 1);
    sign.position.set(0, 8.72, -9.3);
    this.group.add(sign);

    const subtitleSign = makeTextSprite('CATALOGO GENERALE', {
      color: '#ffe2a8',
      background: '#1a2138',
      fontSize: 50,
      width: 720,
      height: 120,
      padding: 34,
    });
    subtitleSign.scale.set(5.6, 0.94, 1);
    subtitleSign.position.set(0, 14.15, -10.1);
    this.group.add(subtitleSign);

    // Catalogue index plates on the shelves and gate
    for (const [text, pos, scale] of [
      ['A-12', [-7.6, 6.0, -14.4], [1.5, 0.56]],
      ['B-07', [7.8, 6.75, -14.85], [1.5, 0.56]],
      ['C-03', [-18.4, 4.55, 2.95], [1.5, 0.56]],
      ['34·07', [4.32, 7.05, -9.66], [1.25, 0.5]],
      ['34·08', [-4.32, 7.05, -9.66], [1.25, 0.5]],
    ] as const) {
      const plate = makeTextSprite(text, {
        color: '#2a2236',
        background: '#efe3c8',
        fontSize: 70,
        width: 360,
        height: 140,
        padding: 26,
      });
      plate.scale.set(scale[0], scale[1], 1);
      plate.position.set(pos[0], pos[1], pos[2]);
      this.group.add(plate);
    }

    // A small label plate over Astolfo's untouched sanity jar
    const jarLabel = makeTextSprite('SENNO DI ASTOLFO · MAI APERTO', {
      color: '#2a2236',
      background: '#efe3c8',
      fontSize: 42,
      width: 760,
      height: 140,
      padding: 26,
    });
    jarLabel.scale.set(1.95, 0.36, 1);
    jarLabel.position.set(3.35, 4.39, -2.2);
    this.group.add(jarLabel);

    // Astolfo's untouched sanity jar floating near Madama Indice
    this.jar = addModel(this.group, 'barattolo', [4.9, 3.35, -2.2], 0.3, 1.25);
    const core = this.jar ? this.jar.getObjectByName('Barattolo_Core') : null;
    if (core) core.visible = true;
    this.jarGlow = createGlowSprite('#ffd98a', 2.2, 0.4);
    this.jarGlow.position.set(4.9, 3.35, -2.2);
    this.group.add(this.jarGlow);

    // Oversized books and loose pages orbiting the shelves
    const bookSpecs: [string, [number, number, number], number, number][] = [
      ['libro', [-11.5, 5.6, -7.5], 0.5, 2.3],
      ['libro', [11.0, 6.9, -6.5], -0.4, 2.5],
      ['libro', [-15.5, 8.4, -2.5], 0.9, 2.4],
      ['libro', [16.0, 7.2, -1.5], -0.8, 2.2],
      ['libro', [-4.8, 10.4, -13.8], 1.2, 2.6],
      ['libro', [5.6, 10.9, -13.0], -1.1, 2.4],
      ['libro', [-20.5, 5.4, -8.5], 0.3, 2.5],
      ['libro', [19.5, 9.2, -10.0], -0.6, 2.3],
      ['lettera', [-9.0, 4.2, 1.8], 0.4, 2.0],
      ['lettera', [10.5, 4.8, 2.4], -0.5, 2.0],
      ['chiave', [-13.5, 3.6, 0.4], 0.2, 1.9],
    ];
    bookSpecs.forEach(([model, pos, rot, scale], index) => {
      const object = addModel(
        this.group,
        model as 'libro' | 'lettera' | 'chiave',
        pos,
        rot,
        scale,
      );
      if (!object) return;
      this.floatingBooks.push({
        object,
        baseY: pos[1],
        baseRotY: rot,
        phase: index * 0.83 + 0.4,
        bob: 0.28 + (index % 3) * 0.12,
        spin: 0.16 + (index % 4) * 0.06,
      });
    });

    // Warm lantern lights + glows
    this.gateLight = new THREE.PointLight(0xffb469, 18, 30, 2);
    this.gateLight.position.set(0, 5.5, -6.5);
    this.group.add(this.gateLight);
    const sundanLight = new THREE.PointLight(0x7fe3ff, 9, 20, 2);
    sundanLight.position.set(13.5, 3.2, 6);
    this.group.add(sundanLight);
    for (const [x, y, z, colour, scale] of [
      [0, 8.8, -8.8, '#ffcf8a', 3.2],
      [13.5, 3.2, 6, '#8fe8ff', 2.2],
      [-15.5, 8.2, -15, '#ffcf8a', 2.8],
      [16, 9.4, -15.6, '#ffcf8a', 2.8],
    ] as const) {
      const glow = createGlowSprite(colour, scale, 0.32);
      glow.position.set(x, y, z);
      this.group.add(glow);
      this.lampGlows.push(glow);
    }

    // Paper moths drifting among the shelves
    const random = mulberry32(303);
    for (let i = 0; i < 14; i += 1) {
      const moth = addModel(this.group, 'falena', [0, 0, 0], 0, 1.1 + random() * 0.7);
      if (!moth) continue;
      this.moths.push({
        object: moth,
        cx: -6 + random() * 14,
        cy: 3 + random() * 7,
        cz: -11 + random() * 9,
        r: 2.2 + random() * 3.6,
        speed: 0.18 + random() * 0.25,
        phase: random() * Math.PI * 2,
        bob: 0.4 + random() * 0.7,
      });
    }

    this.dust = createDust({
      count: 230,
      area: [52, 18, 44],
      center: [0, 8, -8],
      color: '#cfe4ff',
      size: 0.46,
      seed: 41,
      opacity: 0.5,
    });
    this.group.add(this.dust.points);

    // Marks
    // Astolfo and Giovanni land a conversation's distance from Madama Indice,
    // inside the plaza ring, so one axis serves the whole act.
    this.mark('archive_astolfo', 1.4, 0, 0.2);
    this.mark('archive_giovanni', -0.12, 0, 0.9);
    this.mark('archive_indice', 3.6, 1.05, -3.2);

    // Actors
    const astolfo = new BlenderActor('astolfo', { model: 'astolfo', kind: 'human', headHeight: 1.65, phase: 0.4 });
    this.addActor(astolfo, 'archive_astolfo', 2.57, true);
    const giovanni = new BlenderActor('giovanni', { model: 'giovanni', kind: 'human', headHeight: 1.75, phase: 1.3 });
    this.addActor(giovanni, 'archive_giovanni', 2.3, true);
    const indice = new BlenderActor('indice', {
      model: 'indice',
      kind: 'human',
      headHeight: 1.85,
      hover: 0.12,
      phase: 2.1,
    });
    this.addActor(indice, 'archive_indice', -0.72, false);
  }

  override applyTimeline(_film: CompiledFilm): void {
    // timings are driven directly by the compiled actions; nothing extra needed
  }

  override update(time: number): void {
    const t = time;
    this.dust.update(t);
    this.stars.rotation.y = t * 0.004;
    updateStarfield(this.stars, t);
    this.earth.rotation.y = t * 0.012;
    this.earthGlow.material.opacity = 0.18 + pulse(t, 0.5) * 0.04;
    for (const ring of this.earthRings) {
      const spin = ring.userData.spin as number;
      const phase = ring.userData.phase as number;
      ring.rotation.z += spin * 0.0025;
      ring.rotation.y = Math.sin(t * spin * 0.4 + phase) * 0.25;
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.32 + pulse(t, spin * 3.1, phase) * 0.14;
    }
    for (const book of this.floatingBooks) {
      book.object.position.y = book.baseY + Math.sin(t * 0.85 + book.phase) * book.bob;
      book.object.rotation.y = book.baseRotY + t * book.spin;
      book.object.rotation.z = Math.sin(t * 0.6 + book.phase) * 0.16;
    }
    this.gateLight.intensity = 16 + pulse(t, 2.1) * 5;
    if (this.jar) {
      this.jar.position.y = 3.35 + Math.sin(t * 1.4 + 0.6) * 0.14;
      this.jar.rotation.y = 0.3 + Math.sin(t * 0.6) * 0.2;
    }
    this.jarGlow.position.y = (this.jar?.position.y ?? 3.35);
    this.jarGlow.material.opacity = 0.32 + pulse(t, 1.8, 1) * 0.12;

    for (const moth of this.moths) {
      const a = moth.phase + t * moth.speed;
      moth.object.position.set(
        moth.cx + Math.cos(a) * moth.r,
        moth.cy + Math.sin(t * 0.9 + moth.phase) * moth.bob,
        moth.cz + Math.sin(a) * moth.r * 0.8,
      );
      moth.object.rotation.set(
        Math.sin(t * 5 + moth.phase) * 0.35,
        a + Math.PI / 2,
        Math.cos(t * 4.2 + moth.phase) * 0.25,
      );
    }
    for (let i = 0; i < this.lampGlows.length; i += 1) {
      const glow = this.lampGlows[i];
      const base = glow.userData.baseScale ?? (glow.userData.baseScale = glow.scale.x);
      glow.scale.setScalar(base * (0.9 + pulse(t, 2.4, i * 1.3) * 0.22));
    }
  }
}
