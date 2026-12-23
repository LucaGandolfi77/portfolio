import * as THREE from 'three';
import type { AspectId, ChapterDef, StagePalette, ThemeId } from '../data/types';
import { ASPECTS } from '../data/aspects';
import { AmbientParticles } from './Particles';
import { createAspectSource, flatMat } from './models';

export const ARENA_RADIUS = 9.2;
export const SOURCE_RADIUS = 1.55;
export const SOURCE_POSITIONS: Record<AspectId, [number, number]> = {
  flamme: [-6.1, 0.4],
  verite: [6.1, 0.4],
  misericorde: [0, 5.5],
};

export interface StageSource {
  aspect: AspectId;
  position: THREE.Vector3;
  radius: number;
}

export interface StageVisual {
  group: THREE.Group;
  sources: StageSource[];
  update(dt: number, time: number): void;
  dispose(): void;
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

function shade(color: number, amount: number): string {
  const r = Math.min(255, Math.max(0, ((color >> 16) & 255) + amount));
  const g = Math.min(255, Math.max(0, ((color >> 8) & 255) + amount));
  const b = Math.min(255, Math.max(0, (color & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}

/* ------------------------------------------------------------ textures */

function floorTexture(theme: ThemeId, palette: StagePalette): THREE.CanvasTexture {
  const rand = rng(theme.length * 97 + palette.ground);
  return canvasTexture(512, 512, (ctx, w, h) => {
    if (theme === 'fogne') {
      ctx.fillStyle = shade(palette.ground, -12);
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = shade(palette.ground, 24);
      ctx.lineWidth = 3;
      for (let y = 0; y <= h; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let row = 0; row < 8; row += 1) {
        const offset = row % 2 ? 64 : 0;
        for (let x = -offset; x <= w; x += 128) {
          ctx.beginPath();
          ctx.moveTo(x, row * 64);
          ctx.lineTo(x, row * 64 + 64);
          ctx.stroke();
        }
      }
      ctx.fillStyle = 'rgba(90,170,160,0.16)';
      for (let i = 0; i < 14; i += 1) {
        ctx.beginPath();
        ctx.ellipse(rand() * w, rand() * h, 26 + rand() * 50, 10 + rand() * 22, rand(), 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    if (theme === 'montfermeil') {
      ctx.fillStyle = shade(palette.ground, -8);
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(160,140,100,0.14)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 20; i += 1) {
        ctx.beginPath();
        const x = rand() * w;
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + 40, h * 0.3, x - 50, h * 0.6, x + 25, h);
        ctx.stroke();
      }
      for (let i = 0; i < 180; i += 1) {
        ctx.fillStyle = `rgba(${40 + rand() * 40}, ${70 + rand() * 60}, ${40 + rand() * 30}, ${0.25 + rand() * 0.35})`;
        const x = rand() * w;
        const y = rand() * h;
        ctx.beginPath();
        ctx.ellipse(x, y, 2 + rand() * 4, 4 + rand() * 5, rand() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    // Ciottoli / lastre per città, village, barricata e hub.
    ctx.fillStyle = shade(palette.ground, -28);
    ctx.fillRect(0, 0, w, h);
    const cell = 42;
    for (let row = 0; row * cell < h; row += 1) {
      for (let col = -1; col * cell < w + cell; col += 1) {
        const ox = row % 2 ? cell / 2 : 0;
        const x = col * cell + ox + 2 + (rand() - 0.5) * 4;
        const y = row * cell + 2 + (rand() - 0.5) * 4;
        const tone = 12 + rand() * 26;
        ctx.fillStyle = shade(palette.ground, tone - 8);
        ctx.beginPath();
        ctx.roundRect(x, y, cell - 5, cell - 6, 7);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    for (let i = 0; i < 20; i += 1) {
      ctx.fillStyle = `rgba(255,220,170,${0.02 + rand() * 0.04})`;
      ctx.beginPath();
      ctx.ellipse(rand() * w, rand() * h, 20 + rand() * 40, 10 + rand() * 20, rand(), 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function backdropTexture(theme: ThemeId, palette: StagePalette): THREE.CanvasTexture {
  const rand = rng(theme.length * 131 + palette.sky);
  return canvasTexture(1024, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, shade(palette.sky, -16));
    grad.addColorStop(0.55, hex(palette.sky));
    grad.addColorStop(0.86, shade(palette.accent, -70));
    grad.addColorStop(1, shade(palette.accent, -40));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Luna / bagliore lontano.
    const moonX = w * (0.68 + rand() * 0.12);
    const moonY = h * 0.26;
    const glow = ctx.createRadialGradient(moonX, moonY, 4, moonX, moonY, 150);
    glow.addColorStop(0, 'rgba(255,240,208,0.85)');
    glow.addColorStop(0.25, 'rgba(242,200,121,0.35)');
    glow.addColorStop(1, 'rgba(242,200,121,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(moonX - 160, moonY - 160, 320, 320);
    if (theme !== 'fogne') {
      ctx.fillStyle = 'rgba(255,244,214,0.9)';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 34, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 50; i += 1) {
      ctx.fillStyle = `rgba(255,236,200,${0.2 + rand() * 0.5})`;
      ctx.fillRect(rand() * w, rand() * h * 0.45, 2 + rand() * 2, 2 + rand() * 2);
    }

    const horizon = h * 0.74;
    ctx.fillStyle = shade(palette.sky, -42);
    if (theme === 'montfermeil') {
      // Foresta a strati di carta.
      for (let layer = 0; layer < 3; layer += 1) {
        const base = horizon - 20 + layer * 34;
        ctx.fillStyle = `rgba(${14 + layer * 6}, ${26 + layer * 8}, ${22 + layer * 5}, ${0.75 + layer * 0.08})`;
        ctx.beginPath();
        ctx.moveTo(0, h);
        ctx.lineTo(0, base);
        for (let x = 0; x <= w; x += 28) {
          const treeH = 70 + rand() * 120;
          ctx.lineTo(x, base - treeH * (0.55 + layer * 0.15));
          ctx.lineTo(x + 14, base - 12);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      }
    } else if (theme === 'fogne') {
      for (let layer = 0; layer < 2; layer += 1) {
        ctx.fillStyle = `rgba(${10 + layer * 5}, ${18 + layer * 6}, ${22 + layer * 6}, 0.85)`;
        for (let x = 0; x < w; x += 170) {
          const top = horizon - 120 - (layer * 30) - rand() * 25;
          ctx.beginPath();
          ctx.moveTo(x + 20, h);
          ctx.lineTo(x + 20, top + 100);
          ctx.quadraticCurveTo(x + 85, top - 20, x + 150, top + 100);
          ctx.lineTo(x + 150, h);
          ctx.lineTo(x + 125, h);
          ctx.lineTo(x + 125, top + 110);
          ctx.quadraticCurveTo(x + 85, top + 20, x + 45, top + 110);
          ctx.lineTo(x + 45, h);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else {
      // Tre strati di tetti parigini / case di provincia.
      for (let layer = 0; layer < 3; layer += 1) {
        const base = horizon - 30 + layer * 42;
        const houseFill = `rgba(${16 + layer * 8}, ${14 + layer * 6}, ${24 + layer * 9}, ${0.8 + layer * 0.06})`;
        let x = -20;
        while (x < w + 20) {
          ctx.fillStyle = houseFill;
          const bw = 50 + rand() * 80;
          const bh = 50 + rand() * (theme === 'paris' ? 130 : 80) * (1 - layer * 0.2);
          if (theme === 'paris' && rand() < 0.25) {
            // camino o torre
            ctx.fillRect(x + bw * 0.28, base - bh, bw * 0.44, bh);
            ctx.beginPath();
            ctx.moveTo(x + bw * 0.24, base - bh);
            ctx.lineTo(x + bw * 0.5, base - bh - 46);
            ctx.lineTo(x + bw * 0.76, base - bh);
            ctx.fill();
          } else {
            ctx.fillRect(x, base - bh, bw, bh);
            ctx.beginPath();
            ctx.moveTo(x - 6, base - bh);
            ctx.lineTo(x + bw / 2, base - bh - 26 - rand() * 24);
            ctx.lineTo(x + bw + 6, base - bh);
            ctx.closePath();
            ctx.fill();
          }
          if (layer >= 1) {
            for (let wy = base - bh + 14; wy < base - 18; wy += 28) {
              for (let wx = x + 10; wx < x + bw - 10; wx += 22) {
                if (rand() < 0.32) {
                  ctx.fillStyle = `rgba(242, 196, 118, ${0.45 + layer * 0.2})`;
                  ctx.fillRect(wx, wy, 8, 12);
                }
              }
            }
          }
          x += bw + 4 + rand() * 14;
        }
      }
    }
    // Nebbia bassa.
    const fog = ctx.createLinearGradient(0, h * 0.62, 0, h);
    fog.addColorStop(0, 'rgba(0,0,0,0)');
    fog.addColorStop(1, hex(palette.fog));
    ctx.fillStyle = fog;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
    ctx.globalAlpha = 1;
  });
}

/* ------------------------------------------------------------ props di scena */

function addLantern(group: THREE.Group, x: number, z: number, color: number, height = 2.6, withLight = true): THREE.PointLight | null {
  const post = mesh(new THREE.CylinderGeometry(0.08, 0.11, height, 6), flatMat(0x1d1a22), x, height / 2, z);
  group.add(post);
  const cage = mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.34, 6), flatMat(0x2c2620), x, height + 0.1, z);
  group.add(cage);
  const lamp = mesh(
    new THREE.SphereGeometry(0.16, 7, 6),
    flatMat(color, { emissive: color, emissiveIntensity: 1.5 }),
    x,
    height + 0.12,
    z,
  );
  lamp.name = 'lamp';
  group.add(lamp);
  if (!withLight) return null;
  const light = new THREE.PointLight(color, 14, 11, 2);
  light.position.set(x, height + 0.2, z);
  group.add(light);
  return light;
}

function addTree(group: THREE.Group, x: number, z: number, scale: number, dark = false): void {
  const trunk = mesh(new THREE.CylinderGeometry(0.16 * scale, 0.24 * scale, 1.4 * scale, 6), flatMat(0x2c211c));
  trunk.position.set(x, 0.7 * scale, z);
  trunk.castShadow = true;
  group.add(trunk);
  const leaf = dark ? 0x15261f : 0x263a2c;
  for (let i = 0; i < 3; i += 1) {
    const cone = mesh(
      new THREE.ConeGeometry((0.95 - i * 0.2) * scale, (1.25 - i * 0.15) * scale, 6),
      flatMat(leaf),
      x,
      (1.5 + i * 0.6) * scale,
      z,
    );
    group.add(cone);
  }
}

function addHouse(
  group: THREE.Group,
  x: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  wallColor: number,
  roofColor: number,
  windowColor: number,
  windows = 3,
): void {
  const wall = mesh(new THREE.BoxGeometry(width, height, depth), flatMat(wallColor), x, height / 2, z);
  wall.castShadow = true;
  group.add(wall);
  const roof = mesh(new THREE.ConeGeometry(Math.max(width, depth) * 0.8, height * 0.42, 4), flatMat(roofColor), x, height + height * 0.2, z);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  group.add(roof);
  const winMat = flatMat(windowColor, { emissive: windowColor, emissiveIntensity: 1.15 });
  for (let i = 0; i < windows; i += 1) {
    const wx = x - width / 2 + (width / (windows + 1)) * (i + 1);
    const win = mesh(new THREE.PlaneGeometry(0.4, 0.6), winMat, wx, height * 0.58, z + depth / 2 + 0.02);
    group.add(win);
  }
}

function addSourceLight(group: THREE.Group, aspect: AspectId, x: number, z: number): void {
  const def = ASPECTS[aspect];
  const ring = mesh(new THREE.RingGeometry(SOURCE_RADIUS - 0.14, SOURCE_RADIUS, 30), new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.04, z);
  group.add(ring);
}

/* ------------------------------------------------------------ chapter stage */

export function buildChapterStage(chapter: ChapterDef, lite = false): StageVisual {
  const group = new THREE.Group();
  const palette = chapter.palette;
  const theme = chapter.theme;

  // Cielo dipinto / fondale a strati.
  const backdrop = mesh(
    new THREE.PlaneGeometry(32, 16),
    new THREE.MeshBasicMaterial({ map: backdropTexture(theme, palette), fog: false, depthWrite: false }),
    0,
    6.8,
    -11,
  );
  backdrop.renderOrder = -3;
  group.add(backdrop);

  // Piattaforma e pavimento.
  const floorMap = floorTexture(theme, palette);
  floorMap.wrapS = THREE.RepeatWrapping;
  floorMap.wrapT = THREE.RepeatWrapping;
  floorMap.repeat.set(2.4, 2.4);
  const floor = mesh(new THREE.CircleGeometry(10.6, 44), flatMat(0xffffff, { roughness: 0.92 }), 0, 0, 0);
  (floor.material as THREE.MeshStandardMaterial).map = floorMap;
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  const base = mesh(new THREE.CylinderGeometry(10.9, 11.5, 1.1, 36), flatMat(shadeHex(palette.wall, -20)));
  base.position.y = -0.58;
  group.add(base);
  const rim = mesh(new THREE.TorusGeometry(10.65, 0.12, 5, 48), flatMat(palette.accent, { roughness: 0.6, metalness: 0.3 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.02;
  group.add(rim);

  // Pozzanghere / canale per le fogne e la pioggia.
  if (theme === 'fogne') {
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x16333c,
      roughness: 0.15,
      metalness: 0.45,
      transparent: true,
      opacity: 0.72,
    });
    const channel = mesh(new THREE.PlaneGeometry(3.1, 18), waterMat, -8.2, 0.025, 0);
    channel.rotation.x = -Math.PI / 2;
    group.add(channel);
    const channel2 = mesh(new THREE.PlaneGeometry(2.2, 14), waterMat, 8.6, 0.025, -1);
    channel2.rotation.x = -Math.PI / 2;
    group.add(channel2);
  } else if (theme === 'barricade' || theme === 'paris') {
    const puddle = mesh(new THREE.CircleGeometry(1.8, 18), flatMat(0x26344d, { roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.42 }), 3.8, 0.02, 3.2);
    puddle.rotation.x = -Math.PI / 2;
    puddle.scale.set(1.3, 0.7, 1);
    group.add(puddle);
  }

  // Arredamento per tema.
  if (theme === 'montreuil') {
    addHouse(group, 0, -7.6, 11, 4.6, 2.6, 0x3d2c2a, 0x2a2024, 0xffc070, 5);
    for (const cx of [-3.6, 4.4]) {
      const chimney = mesh(new THREE.CylinderGeometry(0.5, 0.68, 4.2, 7), flatMat(0x2a2228), cx, 5.4, -7.6);
      group.add(chimney);
    }
    for (const [x, z] of [[-7.4, -4.2], [7.4, -4.4]] as const) {
      const frame = mesh(new THREE.BoxGeometry(1.8, 2.7, 0.12), flatMat(0x523c2c), x, 1.45, z);
      frame.rotation.y = x < 0 ? 0.5 : -0.5;
      group.add(frame);
    }
    for (const [x, z] of [[-7.8, 3.2], [7.8, 3.2]] as const) addTree(group, x, z, 0.9, true);
  } else if (theme === 'montfermeil') {
    addHouse(group, -5.6, -6.8, 6.4, 3.8, 2.4, 0x3a2d26, 0x251f20, 0xffd08a, 3);
    for (const [x, z, s] of [[-8.4, -3.6, 1.35], [8.2, -4.2, 1.5], [8.8, 0.2, 1.2], [-8.8, 1.4, 1.25], [5.6, -7.4, 1.1], [-2.2, -8.6, 1.3]] as const) {
      addTree(group, x, z, s, true);
    }
    for (let i = 0; i < 7; i += 1) {
      const post = mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.9, 5), flatMat(0x2a211c), -2.6 + i * 1.25, 0.45, -4.6);
      post.rotation.z = (i % 2 ? 1 : -1) * 0.12;
      group.add(post);
    }
  } else if (theme === 'paris') {
    addHouse(group, -5.4, -7.8, 6.6, 5.2, 2.4, 0x322b38, 0x221d2a, 0xffc27a, 4);
    addHouse(group, 4.8, -7.6, 6.2, 6.0, 2.4, 0x2b2836, 0x1e1a26, 0xf2b86e, 4);
    const awning = mesh(new THREE.BoxGeometry(2.8, 0.16, 1.1), flatMat(0x8e2f2a), -1.2, 2.5, -6.2);
    awning.rotation.x = 0.18;
    group.add(awning);
    const cafeSign = mesh(new THREE.BoxGeometry(1.9, 0.5, 0.12), flatMat(0x1f1a22), -1.2, 3.0, -6.35);
    group.add(cafeSign);
  } else if (theme === 'barricade') {
    addHouse(group, -4.6, -8.0, 6.2, 5.0, 2.4, 0x30242a, 0x201820, 0xff9a5a, 3);
    addHouse(group, 4.8, -8.0, 6.4, 5.6, 2.4, 0x2a2026, 0x1c141a, 0xffb06e, 4);
    const wood = flatMat(0x3a2a22);
    const woodDark = flatMat(0x241a16);
    for (let i = 0; i < 6; i += 1) {
      const crate = mesh(new THREE.BoxGeometry(1.3 + (i % 2) * 0.3, 0.7, 1.0), i % 2 ? woodDark : wood, -4.6 + i * 1.55, 0.4 + (i % 2) * 0.35, -6.1 - (i % 3) * 0.35);
      crate.rotation.y = (i - 2.5) * 0.12;
      group.add(crate);
    }
    const barrel = mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.25, 10), wood, 2.6, 0.65, -5.2);
    group.add(barrel);
    const wheel = mesh(new THREE.TorusGeometry(0.78, 0.1, 5, 14), woodDark, -5.4, 0.85, -4.4);
    group.add(wheel);
    const pole = mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.4, 6), flatMat(0x4a3a2c), -5.6, 2.1, -5.8);
    group.add(pole);
    const flag = mesh(new THREE.PlaneGeometry(1.5, 0.9), flatMat(0xb83a34, { emissive: 0xb83a34, emissiveIntensity: 0.22 }));
    (flag.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    flag.position.set(-4.8, 3.2, -5.75);
    group.add(flag);
    const fire = new THREE.PointLight(0xff7a3c, 22, 13, 2);
    fire.position.set(0, 1.6, -4.4);
    group.add(fire);
  } else {
    // Fogne: archi, condotti e lanterne verdastre.
    const stone = flatMat(0x232c33);
    const stoneDark = flatMat(0x151c22);
    for (let i = 0; i < 5; i += 1) {
      const x = -8 + i * 4;
      group.add(mesh(new THREE.CylinderGeometry(0.45, 0.55, 4.6, 7), stone, x, 2.1, -8.4));
      const arch = mesh(new THREE.TorusGeometry(2.0, 0.32, 5, 10, Math.PI), stoneDark, x + 2, 4.2, -8.4);
      group.add(arch);
    }
    for (const [x, z] of [[-8.8, 4.6], [8.8, 4.4]] as const) {
      const pipe = mesh(new THREE.CylinderGeometry(0.34, 0.34, 3.4, 8), flatMat(0x31424a, { metalness: 0.35, roughness: 0.5 }), x, 1.5, z);
      pipe.rotation.z = x < 0 ? 0.25 : -0.25;
      group.add(pipe);
    }
  }

  // Lanterne decorative e luci d'atmosfera.
  const lanterns: THREE.PointLight[] = [];
  const l1 = addLantern(group, -7.9, -2.6, palette.light, 2.6, !lite);
  const l2 = addLantern(group, 7.9, -2.6, palette.light, 2.6, !lite);
  if (l1) lanterns.push(l1);
  if (l2) lanterns.push(l2);
  const lampMesh = group.children.filter((child) => child.name === 'lamp');

  // Tre sorgenti di luce interattive (candele, vetrata, incensiere).
  const sources: StageSource[] = [];
  (Object.keys(SOURCE_POSITIONS) as AspectId[]).forEach((aspect) => {
    const [x, z] = SOURCE_POSITIONS[aspect];
    const source = createAspectSource(aspect, !lite);
    source.position.set(x, 0, z);
    group.add(source);
    addSourceLight(group, aspect, x, z);
    sources.push({ aspect, position: new THREE.Vector3(x, 0, z), radius: SOURCE_RADIUS });
  });

  // Particellare atmosferico.
  const ambient: AmbientParticles[] = [];
  if (theme === 'barricade' || theme === 'fogne' || theme === 'montfermeil') {
    const rain = new AmbientParticles(theme === 'fogne' ? 'dust' : 'rain', palette.light, 170, 14, 9);
    group.add(rain.points);
    ambient.push(rain);
  }
  const embers = new AmbientParticles('embers', palette.ember, lite ? 24 : 46, 12, 5);
  group.add(embers.points);
  ambient.push(embers);
  if (theme === 'hub' || theme === 'paris') {
    const motes = new AmbientParticles('motes', palette.light, 36, 11, 5);
    group.add(motes.points);
    ambient.push(motes);
  }

  // Luci: direzionale lunare + ambiente.
  const moon = new THREE.DirectionalLight(0xa8b8e8, 0.75);
  moon.position.set(-8, 16, 9);
  moon.castShadow = !lite;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.camera.left = -13;
  moon.shadow.camera.right = 13;
  moon.shadow.camera.top = 13;
  moon.shadow.camera.bottom = -13;
  moon.shadow.camera.far = 45;
  moon.shadow.bias = -0.0012;
  group.add(moon);
  const warm = new THREE.PointLight(palette.light, 20, 21, 2);
  warm.position.set(0, 4.4, 1.8);
  group.add(warm);

  return {
    group,
    sources,
    update(dt, time) {
      for (const system of ambient) system.update(dt, time);
      for (const child of lampMesh) {
        const phase = child.position.x * 0.7;
        child.scale.setScalar(0.92 + Math.sin(time * 3.4 + phase) * 0.08);
      }
      lanterns.forEach((light, index) => {
        light.intensity = 13 + Math.sin(time * 2.8 + index * 2.1) * 2.5;
      });
      warm.intensity = 19 + Math.sin(time * 1.7) * 2.2;
    },
    dispose() {
      for (const system of ambient) system.dispose();
    },
  };
}

function shadeHex(color: number, amount: number): number {
  const r = Math.min(255, Math.max(0, ((color >> 16) & 255) + amount));
  const g = Math.min(255, Math.max(0, ((color >> 8) & 255) + amount));
  const b = Math.min(255, Math.max(0, (color & 255) + amount));
  return (r << 16) | (g << 8) | b;
}

/* ------------------------------------------------------------ hub: Maison de Myriel */

export const HUB_PALETTE: StagePalette = {
  sky: 0x161226,
  fog: 0x120e1c,
  ground: 0x3c3238,
  wall: 0x3a2c2a,
  accent: 0xd9a441,
  light: 0xffc070,
  ember: 0xffa050,
};

export function buildHubEnvironment(lite = false): StageVisual {
  const group = new THREE.Group();
  const palette = HUB_PALETTE;
  const backdrop = mesh(
    new THREE.PlaneGeometry(32, 16),
    new THREE.MeshBasicMaterial({ map: backdropTexture('paris', palette), fog: false, depthWrite: false }),
    0,
    6.8,
    -11,
  );
  backdrop.renderOrder = -3;
  group.add(backdrop);

  const floorMap = floorTexture('hub', palette);
  floorMap.wrapS = THREE.RepeatWrapping;
  floorMap.wrapT = THREE.RepeatWrapping;
  floorMap.repeat.set(2.2, 2.2);
  const floor = mesh(new THREE.CircleGeometry(10.6, 44), flatMat(0xffffff, { roughness: 0.92 }), 0, 0, 0);
  (floor.material as THREE.MeshStandardMaterial).map = floorMap;
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  const base = mesh(new THREE.CylinderGeometry(10.9, 11.5, 1.1, 36), flatMat(0x211a22));
  base.position.y = -0.58;
  group.add(base);
  const rim = mesh(new THREE.TorusGeometry(10.65, 0.12, 5, 48), flatMat(palette.accent, { roughness: 0.6, metalness: 0.3 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.02;
  group.add(rim);

  // Casa del vescovo: facciata calda con porta ad arco, finestre accese e tetto spiovente.
  addHouse(group, 0, -7.4, 9.4, 4.4, 2.8, 0x4a352c, 0x2a1f20, 0xffc878, 4);
  const door = mesh(new THREE.PlaneGeometry(1.25, 2.2), flatMat(0x2a1a16), 0, 1.12, -5.96);
  group.add(door);
  const doorGlow = mesh(
    new THREE.PlaneGeometry(0.95, 1.9),
    flatMat(0xffc878, { emissive: 0xffc878, emissiveIntensity: 0.55 }),
    0,
    1.08,
    -5.94,
  );
  group.add(doorGlow);

  // Giardino e alberi.
  for (const [x, z, s] of [[-7.8, -3.6, 1.2], [7.8, -3.6, 1.25], [8.4, 2.8, 1.0]] as const) {
    addTree(group, x, z, s, true);
  }
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2;
    const r = 8.9;
    const bush = mesh(
      new THREE.IcosahedronGeometry(0.38 + (i % 3) * 0.08, 0),
      flatMat(0x243a2b),
      Math.cos(angle) * r,
      0.32,
      Math.sin(angle) * r,
    );
    group.add(bush);
  }
  // Pozzo / tavolo di pietra al centro.
  const well = mesh(new THREE.CylinderGeometry(0.9, 1.05, 0.72, 12), flatMat(0x3a3a44), 0, 0.36, 0.2);
  group.add(well);
  const wellTop = mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.08, 12), flatMat(0x5a6a78, { roughness: 0.3, metalness: 0.3 }), 0, 0.74, 0.2);
  group.add(wellTop);

  // Candelabri del vescovo sulla soglia.
  for (const x of [-1.2, 1.2]) {
    group.add(mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.25, 6), flatMat(0xb28a3e, { metalness: 0.5, roughness: 0.4 }), x, 0.62, -5.3));
    const flame = mesh(
      new THREE.ConeGeometry(0.12, 0.32, 6),
      flatMat(0xffd67d, { emissive: 0xffd67d, emissiveIntensity: 1.8 }),
      x,
      1.42,
      -5.3,
    );
    flame.name = 'candle-flame';
    group.add(flame);
  }

  const lanterns: THREE.PointLight[] = [];
  const hl1 = addLantern(group, -8.2, -1.8, palette.light, 2.5, !lite);
  const hl2 = addLantern(group, 8.2, -1.8, palette.light, 2.5, !lite);
  if (hl1) lanterns.push(hl1);
  if (hl2) lanterns.push(hl2);
  const warm = new THREE.PointLight(0xffc070, 26, 24, 2);
  warm.position.set(0, 4.2, 2.4);
  group.add(warm);
  const moon = new THREE.DirectionalLight(0x9fa8d8, 0.62);
  moon.position.set(-7, 15, 8);
  moon.castShadow = !lite;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.camera.left = -13;
  moon.shadow.camera.right = 13;
  moon.shadow.camera.top = 13;
  moon.shadow.camera.bottom = -13;
  moon.shadow.camera.far = 45;
  group.add(moon);

  const embers = new AmbientParticles('embers', palette.ember, 32, 11, 4);
  group.add(embers.points);
  const motes = new AmbientParticles('motes', 0xffd68a, 40, 10, 5);
  group.add(motes.points);

  return {
    group,
    sources: [],
    update(dt, time) {
      embers.update(dt, time);
      motes.update(dt, time);
      lanterns.forEach((light, index) => {
        light.intensity = 12 + Math.sin(time * 2.5 + index) * 2;
      });
      warm.intensity = 24 + Math.sin(time * 1.4) * 2.4;
    },
    dispose() {
      embers.dispose();
      motes.dispose();
    },
  };
}
