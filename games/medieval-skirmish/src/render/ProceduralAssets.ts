import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILDING_STATS } from '../core/constants';

/**
 * Hand-built low-poly assets. Everything is authored with a ground-centred
 * origin and facing -Z. Every merged part carries a `color` vertex attribute
 * and an `aTeamMask` float attribute used by TeamColorMaterial.
 */

const PALETTE = {
  skin: 0xd9a878,
  skinDark: 0xb98a5e,
  cloth: 0x6b5340,
  clothLight: 0x8a7055,
  leather: 0x5b3c27,
  wood: 0x7a5333,
  woodDark: 0x4d3422,
  iron: 0x9aa0a6,
  ironDark: 0x6a7076,
  gold: 0xd8a83c,
  stone: 0x8b8d86,
  stoneDark: 0x666960,
  grass: 0x6d8f45,
  leaf: 0x3f7a34,
  leafLight: 0x599544,
  berry: 0xc23b46,
  white: 0xf0ead8,
  /** Near-white base for parts that are recoloured by the team shader. */
  teamBase: 0xdcdcd8,
} as const;

export const ASSET_KEYS = [
  'villager',
  'militia',
  'spearman',
  'archer',
  'scout',
  'townCenter',
  'house',
  'barracks',
  'archeryRange',
  'lumberCamp',
  'miningCamp',
  'farm',
  'tree',
  'berry',
  'gold',
  'stone',
  'scaffold',
  'arrow',
  'blob',
] as const;

type Parts = THREE.BufferGeometry[];

/** Convert a primitive into a uniform, attribute-complete, non-indexed part. */
function makePart(geometry: THREE.BufferGeometry, colorHex: number, team: boolean): THREE.BufferGeometry {
  const geo = geometry.index ? geometry.toNonIndexed() : geometry;
  if (geo !== geometry) geometry.dispose();

  const count = geo.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  const masks = new Float32Array(count);
  const color = new THREE.Color(colorHex);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
    masks[i] = team ? 1 : 0;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aTeamMask', new THREE.BufferAttribute(masks, 1));
  return geo;
}

function box(
  parts: Parts,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  color: number,
  team = false,
  ry = 0,
  rz = 0,
  rx = 0,
): void {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  if (rx) g.rotateX(rx);
  g.translate(x, y, z);
  parts.push(makePart(g, color, team));
}

function cyl(
  parts: Parts,
  rTop: number,
  rBottom: number,
  h: number,
  seg: number,
  x: number,
  y: number,
  z: number,
  color: number,
  team = false,
  rz = 0,
  rx = 0,
): void {
  const g = new THREE.CylinderGeometry(rTop, rBottom, h, seg);
  if (rz) g.rotateZ(rz);
  if (rx) g.rotateX(rx);
  g.translate(x, y, z);
  parts.push(makePart(g, color, team));
}

function cone(
  parts: Parts,
  r: number,
  h: number,
  seg: number,
  x: number,
  y: number,
  z: number,
  color: number,
  team = false,
  ry = 0,
  rx = 0,
): void {
  const g = new THREE.ConeGeometry(r, h, seg);
  if (ry) g.rotateY(ry);
  if (rx) g.rotateX(rx);
  g.translate(x, y, z);
  parts.push(makePart(g, color, team));
}

function sphere(
  parts: Parts,
  r: number,
  ws: number,
  hs: number,
  x: number,
  y: number,
  z: number,
  color: number,
  team = false,
): void {
  const g = new THREE.SphereGeometry(r, ws, hs);
  g.translate(x, y, z);
  parts.push(makePart(g, color, team));
}

function circle(parts: Parts, r: number, seg: number, x: number, y: number, z: number, color: number): void {
  const g = new THREE.CircleGeometry(r, seg);
  g.rotateX(-Math.PI / 2);
  g.translate(x, y, z);
  parts.push(makePart(g, color, false));
}

function addLegs(parts: Parts): void {
  box(parts, 0.22, 0.55, 0.26, -0.17, 0.28, 0, PALETTE.leather);
  box(parts, 0.22, 0.55, 0.26, 0.17, 0.28, 0, PALETTE.leather);
  box(parts, 0.26, 0.14, 0.38, -0.17, 0.07, -0.04, PALETTE.woodDark);
  box(parts, 0.26, 0.14, 0.38, 0.17, 0.07, -0.04, PALETTE.woodDark);
}

function addTorso(parts: Parts, tunic: number = PALETTE.cloth): void {
  cyl(parts, 0.27, 0.35, 0.72, 10, 0, 0.86, 0, tunic, true);
  box(parts, 0.68, 0.1, 0.56, 0, 0.6, 0, PALETTE.leather, true);
  box(parts, 0.16, 0.55, 0.16, -0.38, 0.95, 0, tunic, true, 0, 0.18);
  box(parts, 0.16, 0.55, 0.16, 0.38, 0.95, 0, tunic, true, 0, -0.18);
  box(parts, 0.15, 0.15, 0.15, -0.42, 0.66, 0, PALETTE.skin);
  box(parts, 0.15, 0.15, 0.15, 0.42, 0.66, 0, PALETTE.skin);
}

function addHead(parts: Parts, headgear: 'cap' | 'helmet' | 'hood' | 'none'): void {
  sphere(parts, 0.24, 12, 10, 0, 1.4, 0, PALETTE.skin);
  if (headgear === 'cap') {
    cone(parts, 0.29, 0.18, 10, 0, 1.61, 0.02, PALETTE.teamBase, true);
  } else if (headgear === 'helmet') {
    sphere(parts, 0.26, 10, 8, 0, 1.46, 0.02, PALETTE.iron, true);
    box(parts, 0.08, 0.3, 0.08, 0, 1.68, 0.02, PALETTE.teamBase, true);
  } else if (headgear === 'hood') {
    cone(parts, 0.31, 0.42, 10, 0, 1.55, 0.02, PALETTE.cloth, true);
  }
}

function buildVillager(): Parts {
  const p: Parts = [];
  addLegs(p);
  addTorso(p);
  addHead(p, 'cap');
  box(p, 0.42, 0.42, 0.26, 0, 0.92, 0.3, PALETTE.wood);
  cyl(p, 0.035, 0.035, 1.0, 6, 0.5, 0.95, -0.1, PALETTE.wood);
  box(p, 0.24, 0.06, 0.16, 0.5, 1.45, -0.1, PALETTE.iron);
  return p;
}

function buildMilitia(): Parts {
  const p: Parts = [];
  addLegs(p);
  addTorso(p, PALETTE.teamBase);
  addHead(p, 'helmet');
  // Sword, held forward (-Z).
  box(p, 0.08, 0.72, 0.14, 0.5, 1.02, -0.22, PALETTE.iron);
  box(p, 0.32, 0.07, 0.1, 0.5, 0.68, -0.22, PALETTE.gold);
  // Shield with boss.
  box(p, 0.5, 0.62, 0.1, -0.52, 0.9, -0.12, PALETTE.teamBase, true, 0, 0, 0.08);
  sphere(p, 0.1, 8, 6, -0.52, 0.9, -0.2, PALETTE.iron);
  return p;
}

function buildSpearman(): Parts {
  const p: Parts = [];
  addLegs(p);
  addTorso(p, PALETTE.cloth);
  addHead(p, 'helmet');
  cyl(p, 0.045, 0.045, 1.8, 6, 0.5, 1.05, -0.12, PALETTE.wood);
  cone(p, 0.12, 0.32, 6, 0.5, 2.1, -0.12, PALETTE.iron);
  box(p, 0.42, 0.52, 0.08, -0.5, 0.9, -0.12, PALETTE.teamBase, true);
  return p;
}

function buildArcher(): Parts {
  const p: Parts = [];
  addLegs(p);
  addTorso(p, PALETTE.clothLight);
  addHead(p, 'hood');
  // Bow limbs + string.
  cyl(p, 0.03, 0.03, 0.9, 6, 0.5, 1.0, -0.12, PALETTE.wood, false, 0.55);
  cyl(p, 0.03, 0.03, 0.9, 6, 0.5, 1.0, -0.12, PALETTE.wood, false, -0.55);
  box(p, 0.02, 0.78, 0.02, 0.5, 1.0, -0.12, PALETTE.white);
  // Quiver with three arrows.
  cyl(p, 0.1, 0.12, 0.6, 8, -0.32, 1.05, 0.26, PALETTE.leather);
  for (let i = 0; i < 3; i++) {
    cyl(p, 0.02, 0.02, 0.5, 5, -0.4 + i * 0.08, 1.42, 0.26, PALETTE.wood);
  }
  return p;
}

function buildScout(): Parts {
  const p: Parts = [];
  // Horse: body, neck, head, four legs and a tail.
  box(p, 0.56, 0.6, 1.25, 0, 0.72, 0, PALETTE.leather);
  box(p, 0.3, 0.5, 0.3, 0, 1.05, -0.62, PALETTE.leather);
  box(p, 0.3, 0.28, 0.5, 0, 1.2, -0.85, PALETTE.woodDark);
  for (const sx of [-0.2, 0.2]) {
    for (const sz of [-0.42, 0.42]) {
      box(p, 0.16, 0.6, 0.16, sx, 0.3, sz, PALETTE.woodDark);
    }
  }
  cone(p, 0.14, 0.55, 6, 0, 0.85, 0.72, PALETTE.woodDark, false, 0, Math.PI / 2);
  // Rider.
  box(p, 0.2, 0.5, 0.22, -0.16, 1.35, 0, PALETTE.leather);
  box(p, 0.2, 0.5, 0.22, 0.16, 1.35, 0, PALETTE.leather);
  cyl(p, 0.24, 0.3, 0.6, 10, 0, 1.7, 0.05, PALETTE.teamBase, true);
  sphere(p, 0.21, 12, 10, 0, 2.12, -0.02, PALETTE.skin);
  cone(p, 0.24, 0.34, 8, 0, 2.32, -0.02, PALETTE.teamBase, true);
  cyl(p, 0.04, 0.04, 1.5, 6, 0.42, 1.65, -0.15, PALETTE.wood);
  cone(p, 0.1, 0.26, 6, 0.42, 2.5, -0.15, PALETTE.iron);
  return p;
}

function addWalls(parts: Parts, w: number, d: number, h: number, color: number): void {
  box(parts, w, h, d, 0, h / 2, 0, color);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(parts, 0.16, h + 0.14, 0.16, (sx * w) / 2, h / 2, (sz * d) / 2, PALETTE.woodDark);
    }
  }
  box(parts, 0.55, 0.9, 0.06, 0, 0.45, -d / 2 - 0.02, PALETTE.woodDark);
  box(parts, 0.3, 0.28, 0.06, (-w * 0.25), h * 0.62, -d / 2 - 0.02, PALETTE.ironDark);
  box(parts, 0.3, 0.28, 0.06, (w * 0.25), h * 0.62, -d / 2 - 0.02, PALETTE.ironDark);
}

function addRoof(parts: Parts, w: number, d: number, y: number): void {
  const r = Math.max(w, d) * 0.8;
  cone(parts, r, 1.15, 6, 0, y + 0.58, 0, PALETTE.teamBase, true, Math.PI / 6);
  box(parts, 0.12, 0.14, d * 1.06, 0, y + 1.18, 0, PALETTE.woodDark);
  // Shingles add readable detail without extra draw calls.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    box(parts, 0.34, 0.07, 0.34, Math.cos(a) * r * 0.62, y + 0.34, Math.sin(a) * r * 0.62, PALETTE.teamBase, true);
  }
}

function addStoneCourses(parts: Parts, w: number, d: number, rows = 4, perRow = 6): void {
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < perRow; i++) {
      const a = (i / perRow) * Math.PI * 2;
      box(parts, 0.3, 0.2, 0.22, Math.cos(a) * w * 0.5, 0.14 + r * 0.3, Math.sin(a) * d * 0.5, PALETTE.stone);
    }
  }
}

function addBanner(parts: Parts, x: number, z: number, height: number): void {
  cyl(parts, 0.04, 0.04, height, 6, x, height / 2, z, PALETTE.woodDark);
  box(parts, 0.42, 0.3, 0.04, x + 0.21, height - 0.2, z, PALETTE.teamBase, true);
}

function buildingSize(type: string): number {
  const stats = (BUILDING_STATS as Record<string, { footprint: number }>)[type];
  return stats ? stats.footprint : 3;
}

function buildTownCenter(): Parts {
  const p: Parts = [];
  const f = buildingSize('townCenter');
  const w = f * 0.82;
  const d = f * 0.78;
  addWalls(p, w, d, 1.7, PALETTE.stone);
  addStoneCourses(p, w, d, 5, 8);
  addRoof(p, w, d, 1.7);
  // Keep and two flanking towers.
  box(p, w * 0.5, 2.2, d * 0.5, 0, 2.1, 0, PALETTE.stoneDark);
  for (const sx of [-1, 1]) {
    cyl(p, 0.44, 0.52, 2.6, 10, sx * w * 0.42, 1.3, 0, PALETTE.stone);
    cone(p, 0.58, 0.9, 8, sx * w * 0.42, 3.05, 0, PALETTE.teamBase, true);
    addBanner(p, sx * w * 0.42, 0.02, 3.8);
  }
  return p;
}

function buildHouse(): Parts {
  const p: Parts = [];
  const f = buildingSize('house');
  const w = f * 0.82;
  const d = f * 0.74;
  addWalls(p, w, d, 1.15, PALETTE.stone);
  addStoneCourses(p, w, d, 3, 6);
  addRoof(p, w, d, 1.15);
  return p;
}

function buildBarracks(): Parts {
  const p: Parts = [];
  const f = buildingSize('barracks');
  const w = f * 0.82;
  const d = f * 0.72;
  addWalls(p, w, d, 1.35, PALETTE.stoneDark);
  addStoneCourses(p, w, d, 4, 7);
  addRoof(p, w, d, 1.35);
  // Weapon racks and a banner.
  box(p, 0.18, 1.0, 0.18, -w * 0.32, 0.5, -d / 2 - 0.16, PALETTE.wood);
  box(p, 0.18, 1.0, 0.18, w * 0.32, 0.5, -d / 2 - 0.16, PALETTE.wood);
  box(p, w * 0.8, 0.1, 0.16, 0, 1.0, -d / 2 - 0.16, PALETTE.ironDark);
  addBanner(p, w * 0.4, -d * 0.3, 2.6);
  return p;
}

function buildArcheryRange(): Parts {
  const p: Parts = [];
  const f = buildingSize('archeryRange');
  const w = f * 0.82;
  const d = f * 0.72;
  addWalls(p, w, d, 1.25, PALETTE.stone);
  addStoneCourses(p, w, d, 4, 7);
  addRoof(p, w, d, 1.25);
  // Target butts.
  for (const sx of [-1, 1]) {
    cyl(p, 0.34, 0.34, 0.16, 10, sx * w * 0.45, 0.55, -d * 0.4, PALETTE.white, false, 0, Math.PI / 2);
    cyl(p, 0.18, 0.18, 0.18, 10, sx * w * 0.45, 0.55, -d * 0.4 - 0.09, PALETTE.berry, false, 0, Math.PI / 2);
  }
  addBanner(p, -w * 0.4, -d * 0.3, 2.5);
  return p;
}

function buildLumberCamp(): Parts {
  const p: Parts = [];
  const f = buildingSize('lumberCamp');
  const w = f * 0.7;
  const d = f * 0.62;
  addWalls(p, w, d, 1.0, PALETTE.wood);
  addRoof(p, w, d, 1.0);
  // Log pile.
  for (let i = 0; i < 4; i++) {
    cyl(p, 0.16, 0.16, w * 0.9, 6, -w * 0.55, 0.18 + i * 0.3, d * 0.35, PALETTE.woodDark, false, 0, Math.PI / 2);
  }
  return p;
}

function buildMiningCamp(): Parts {
  const p: Parts = [];
  const f = buildingSize('miningCamp');
  const w = f * 0.7;
  const d = f * 0.62;
  addWalls(p, w, d, 1.0, PALETTE.stone);
  addRoof(p, w, d, 1.0);
  // Ore heaps and a pick.
  sphere(p, 0.36, 8, 6, -w * 0.55, 0.24, d * 0.3, PALETTE.stoneDark);
  sphere(p, 0.28, 8, 6, -w * 0.55 - 0.3, 0.2, d * 0.3 + 0.2, PALETTE.gold);
  cyl(p, 0.04, 0.04, 0.9, 6, w * 0.5, 0.75, -d * 0.4, PALETTE.wood, false, 0.6);
  return p;
}

function buildFarm(): Parts {
  const p: Parts = [];
  const f = buildingSize('farm');
  const w = f * 0.9;
  const d = f * 0.8;
  // Low fence.
  for (const sx of [-1, 1]) {
    box(p, 0.14, 0.5, d, sx * w * 0.5, 0.25, 0, PALETTE.woodDark);
  }
  for (const sz of [-1, 1]) {
    box(p, w, 0.5, 0.14, 0, 0.25, sz * d * 0.5, PALETTE.woodDark);
  }
  // Crop rows.
  for (let i = 0; i < 7; i++) {
    box(p, w * 0.82, 0.28, 0.22, 0, 0.16, -d * 0.36 + i * (d * 0.12), PALETTE.grass);
  }
  // Small shed.
  box(p, 1.1, 0.9, 1.0, w * 0.28, 0.45, d * 0.3, PALETTE.wood);
  cone(p, 0.9, 0.6, 6, w * 0.28, 1.2, d * 0.3, PALETTE.teamBase, true);
  return p;
}

function buildTree(): Parts {
  const p: Parts = [];
  cyl(p, 0.14, 0.22, 1.2, 6, 0, 0.6, 0, PALETTE.woodDark);
  cone(p, 0.85, 1.0, 7, 0, 1.35, 0, PALETTE.leaf);
  cone(p, 0.72, 0.95, 7, 0, 2.05, 0, PALETTE.leafLight);
  cone(p, 0.52, 0.8, 7, 0, 2.7, 0, PALETTE.leaf);
  sphere(p, 0.32, 8, 6, 0, 3.05, 0, PALETTE.leafLight);
  return p;
}

function buildBerry(): Parts {
  const p: Parts = [];
  sphere(p, 0.5, 8, 6, 0, 0.5, 0, PALETTE.leaf);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    sphere(p, 0.12, 6, 4, Math.cos(a) * 0.42, 0.55 + (i % 3) * 0.12, Math.sin(a) * 0.42, PALETTE.berry);
  }
  return p;
}

function buildRock(kind: 'gold' | 'stone'): Parts {
  const p: Parts = [];
  const color = kind === 'gold' ? PALETTE.gold : PALETTE.stone;
  const dark = kind === 'gold' ? 0xa97924 : PALETTE.stoneDark;
  cyl(p, 0.62, 0.7, 0.18, 8, 0, 0.09, 0, PALETTE.stoneDark);
  sphere(p, 0.42, 7, 5, 0, 0.38, 0, color);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    sphere(p, 0.26, 7, 5, Math.cos(a) * 0.42, 0.22, Math.sin(a) * 0.42, i % 2 === 0 ? color : dark);
  }
  return p;
}

function buildScaffold(): Parts {
  const p: Parts = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(p, 0.12, 2.4, 0.12, sx * 1.4, 1.2, sz * 1.4, PALETTE.woodDark);
    }
  }
  for (const y of [0.7, 1.5, 2.3]) {
    box(p, 2.9, 0.1, 0.1, 0, y, -1.4, PALETTE.teamBase, true);
    box(p, 2.9, 0.1, 0.1, 0, y, 1.4, PALETTE.teamBase, true);
    box(p, 0.1, 0.1, 2.9, -1.4, y, 0, PALETTE.wood);
    box(p, 0.1, 0.1, 2.9, 1.4, y, 0, PALETTE.wood);
  }
  return p;
}

function buildArrow(): Parts {
  const p: Parts = [];
  cyl(p, 0.025, 0.025, 0.42, 5, 0, 0, 0, PALETTE.wood, false, 0, Math.PI / 2);
  cone(p, 0.06, 0.16, 5, 0, 0, 0.29, PALETTE.iron, false, 0, Math.PI / 2);
  return p;
}

function buildBlob(): Parts {
  const p: Parts = [];
  circle(p, 1, 14, 0, 0, 0, 0x000000);
  return p;
}

export class ProceduralAssets {
  private readonly cache = new Map<string, THREE.BufferGeometry>();

  keys(): string[] {
    return [...ASSET_KEYS];
  }

  has(key: string): boolean {
    return (ASSET_KEYS as readonly string[]).includes(key);
  }

  /** Build (once) and return a geometry for the given key. Unknown keys get a simple crate. */
  get(key: string): THREE.BufferGeometry {
    const cached = this.cache.get(key);
    if (cached) return cached;

    let parts: Parts;
    switch (key) {
      case 'villager': parts = buildVillager(); break;
      case 'militia': parts = buildMilitia(); break;
      case 'spearman': parts = buildSpearman(); break;
      case 'archer': parts = buildArcher(); break;
      case 'scout': parts = buildScout(); break;
      case 'townCenter': parts = buildTownCenter(); break;
      case 'house': parts = buildHouse(); break;
      case 'barracks': parts = buildBarracks(); break;
      case 'archeryRange': parts = buildArcheryRange(); break;
      case 'lumberCamp': parts = buildLumberCamp(); break;
      case 'miningCamp': parts = buildMiningCamp(); break;
      case 'farm': parts = buildFarm(); break;
      case 'tree': parts = buildTree(); break;
      case 'berry': parts = buildBerry(); break;
      case 'gold': parts = buildRock('gold'); break;
      case 'stone': parts = buildRock('stone'); break;
      case 'scaffold': parts = buildScaffold(); break;
      case 'arrow': parts = buildArrow(); break;
      case 'blob': parts = buildBlob(); break;
      default: {
        const p: Parts = [];
        box(p, 0.8, 0.8, 0.8, 0, 0.4, 0, PALETTE.wood);
        parts = p;
        break;
      }
    }

    const merged = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    if (!merged) {
      const fallback = new THREE.BoxGeometry(0.8, 0.8, 0.8).toNonIndexed();
      const count = fallback.getAttribute('position').count;
      fallback.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
      fallback.setAttribute('aTeamMask', new THREE.BufferAttribute(new Float32Array(count), 1));
      this.cache.set(key, fallback);
      return fallback;
    }
    merged.computeBoundingSphere();
    this.cache.set(key, merged);
    return merged;
  }

  dispose(): void {
    for (const geo of this.cache.values()) geo.dispose();
    this.cache.clear();
  }
}
