/** Loads the model packs; whatever cannot be loaded is replaced by plain shapes so that the game still runs. */
import { BoxGeometry, type BufferGeometry, BufferAttribute, ConeGeometry, CylinderGeometry, DataTexture, FloatType, NearestFilter, RGBAFormat, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILDING_DEFS, TILE_SIZE } from '../../core/config';
import type { BuildingKind } from '../../core/types';
import type { CivId } from '../../core/civs';
import { fetchFolk } from './folkStore';
import { type ClipMeta, type FolkHeader, Pack, type PropHeader, type UnitHeader, boneTexture } from './pack';

export interface UnitModel {
  rig: string;
  scale: number;
  lods: BufferGeometry[];
}

export interface PropModel {
  scale: number;
  lods: BufferGeometry[];
  height: number;
}

export interface Library {
  units: Record<string, UnitModel>;
  rigs: UnitHeader['rigs'];
  bones: Record<string, DataTexture>;
  props: Record<string, PropModel>;
  kits: Partial<Record<CivId, { lods: BufferGeometry[]; parts: Set<number> }>>;
  /** True when plain shapes stand in for some models. */
  simplified: boolean;
}

export async function loadLibrary(base: string, progress: (share: number) => void): Promise<Library> {
  let done = 0;
  const step = <T>(value: T): T => {
    progress(++done / 2);
    return value;
  };
  const [units, props] = await Promise.all([
    Pack.load<UnitHeader>(`${base}models/units.ckp`).catch(report).then(step),
    Pack.load<PropHeader>(`${base}models/props.ckp`).catch(report).then(step),
  ]);
  const library: Library = { units: {}, rigs: {}, bones: {}, props: {}, kits: {}, simplified: !units || !props };
  if (units) {
    library.rigs = units.header.rigs;
    for (const rig of Object.keys(units.header.rigs)) library.bones[rig] = boneTexture(units, rig);
    for (const [name, unit] of Object.entries(units.header.units)) library.units[name] = { rig: unit.rig, scale: unit.scale, lods: unit.lods.map((lod) => units.geometry(lod)) };
  } else plainUnits(library);
  if (props) for (const [name, prop] of Object.entries(props.header.props)) library.props[name] = { scale: prop.scale, height: prop.h, lods: prop.lods.map((lod) => props.geometry(lod)) };
  else plainProps(library);
  return library;
}

const arriving = new Map<CivId, Promise<void>>();

/** Models of one people, fetched when somebody chooses it. Without them it borrows the human ones. */
export function loadFolk(library: Library, base: string, civ: CivId): Promise<void> {
  const already = arriving.get(civ);
  if (already) return already;
  const job = dressFolk(library, base, civ).finally(() => arriving.delete(civ));
  arriving.set(civ, job);
  return job;
}

async function dressFolk(library: Library, base: string, civ: CivId): Promise<void> {
  if (library.props[`monument_${civ}`]) return;
  const pack = await Pack.load<FolkHeader>(fetchFolk(base, civ)).catch(report);
  if (!pack) return;
  const { kit, monument } = pack.header;
  if (kit && !library.simplified) {
    const lods = kit.lods.map((lod) => pack.geometry(lod));
    const parts = new Set<number>();
    const bone = lods[0]!.getAttribute('aBone').array;
    for (let i = 3; i < bone.length; i += 4) parts.add(bone[i]!);
    library.kits[civ] = { lods, parts };
  }
  library.props[`monument_${civ}`] = { scale: monument.scale, height: monument.h, lods: monument.lods.map((lod) => pack.geometry(lod)) };
}

function report(error: unknown): null {
  console.warn('[Crown & Keep] models unavailable, using plain shapes', error);
  return null;
}

type Piece = [geometry: BufferGeometry, x: number, y: number, z: number, color: number, material: number];

function plain(pieces: Piece[], scale: number): BufferGeometry {
  const parts = pieces.map(([source, x, y, z, color, material]) => {
    const g = source.toNonIndexed();
    g.translate(x, y, z);
    const n = g.getAttribute('position').count;
    const p = g.getAttribute('position');
    const normal = g.getAttribute('normal');
    const pos = new Int16Array(n * 4);
    const nor = new Int8Array(n * 4);
    const col = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      pos.set([(p.getX(i) / scale) * 32767, (p.getY(i) / scale) * 32767, (p.getZ(i) / scale) * 32767, material], i * 4);
      nor.set([normal.getX(i) * 127, normal.getY(i) * 127, normal.getZ(i) * 127, 0], i * 4);
      col.set([(color >> 16) & 255, (color >> 8) & 255, color & 255, 255], i * 4);
    }
    for (const name of Object.keys(g.attributes)) g.deleteAttribute(name);
    g.setAttribute('position', new BufferAttribute(pos, 4, false));
    g.setAttribute('aNor', new BufferAttribute(nor, 4, true));
    g.setAttribute('aCol', new BufferAttribute(col, 4, true));
    const still = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) still[i * 4 + 2] = 255;
    g.setAttribute('aBone', new BufferAttribute(still, 4, false));
    g.setAttribute('aInfo', new BufferAttribute(new Uint8Array(n * 4), 4, false));
    g.setAttribute('aPivot', new BufferAttribute(new Int16Array(n * 4), 4, false));
    return g;
  });
  const merged = mergeGeometries(parts)!;
  const count = merged.getAttribute('position').count;
  merged.setIndex(Array.from({ length: count }, (_, i) => i));
  return merged;
}

function plainUnits(library: Library): void {
  const still = (): DataTexture => {
    const data = new Float32Array(2 * 2 * 4);
    for (let f = 0; f < 2; f++) data.set([0, 0, 0, 1, 0, 0, 0, 1], f * 8);
    const texture = new DataTexture(data, 2, 2, RGBAFormat, FloatType);
    texture.minFilter = texture.magFilter = NearestFilter;
    texture.needsUpdate = true;
    return texture;
  };
  const clip = (loop: boolean): ClipMeta => ({ start: 0, n: 1, dur: 1, loop, stride: 1.5 });
  // Every clip name answers with the single standing pose.
  const clips = new Proxy({} as Record<string, ClipMeta>, { get: () => clip(true), has: () => true });
  for (const rig of ['human', 'mounted', 'animal', 'ram']) {
    library.rigs[rig] = { anim: { frames: 2, bones: 1, scale: 1, data: [0, 0] }, clips, rest: [[0, 0, 0]] };
    library.bones[rig] = still();
  }
  const man = (y = 0): Piece[] => [
    [new CylinderGeometry(0.2, 0.3, 1.1, 8), 0, y + 0.75, 0, 0xffffff, 1],
    [new SphereGeometry(0.17, 8, 6), 0, y + 1.5, 0, 0xd9a77c, 4],
  ];
  const beast: Piece[] = [[new BoxGeometry(0.4, 0.5, 1.2), 0, 0.85, 0, 0x7a5636, 0], [new BoxGeometry(0.3, 0.6, 0.12), 0, 0.3, 0.45, 0x5d4029, 0], [new BoxGeometry(0.3, 0.6, 0.12), 0, 0.3, -0.45, 0x5d4029, 0]];
  const models: Record<string, [string, Piece[]]> = {
    villager: ['human', man()],
    militia: ['human', [...man(), [new BoxGeometry(0.06, 0.9, 0.06), 0.35, 1.1, 0.2, 0xc8ccd0, 3]]],
    spearman: ['human', [...man(), [new BoxGeometry(0.05, 2.2, 0.05), 0.35, 1.2, 0.2, 0x92683e, 0]]],
    archer: ['human', [...man(), [new BoxGeometry(0.05, 1.3, 0.1), -0.35, 1.1, 0.2, 0x92683e, 0]]],
    scout: ['mounted', [...beast, ...man(0.7)]],
    ram: ['ram', [[new BoxGeometry(1.3, 1.1, 2.6), 0, 1, 0, 0x7a5636, 0]]],
    deer: ['animal', beast],
    sheep: ['animal', beast],
  };
  for (const [name, [rig, pieces]] of Object.entries(models)) library.units[name] = { rig, scale: 4, lods: [plain(pieces, 4)] };
}

function plainProps(library: Library): void {
  const add = (name: string, height: number, pieces: Piece[]) => (library.props[name] = { scale: 9, height, lods: [plain(pieces, 9)] });
  const house = (size: number, height: number): Piece[] => [
    [new BoxGeometry(size * 0.86, height * 0.6, size * 0.86), 0, height * 0.3, 0, 0xdcc9a0, 0],
    [new ConeGeometry(size * 0.66, height * 0.45, 4).rotateY(Math.PI / 4), 0, height * 0.82, 0, 0xffffff, 1],
  ];
  for (const kind of Object.keys(BUILDING_DEFS) as BuildingKind[]) {
    const size = BUILDING_DEFS[kind].size * TILE_SIZE;
    add(kind, kind === 'farm' ? 0.2 : size * 0.8, kind === 'farm' ? [[new BoxGeometry(size, 0.1, size), 0, 0.05, 0, 0xb08a3c, 0]] : house(size, size === 2 ? 2 : size * 0.8));
  }
  add('house2', 3.4, house(4, 3.4));
  const stake: Piece[] = [[new BoxGeometry(0.4, 2, 0.4), 0, 1, 0, 0x86603a, 0]];
  add('wallpost', 2, stake);
  add('wallhalf', 2, [[new BoxGeometry(1, 1.8, 0.3), 0.5, 0.9, 0, 0x86603a, 0]]);
  for (const name of ['tree_pine', 'tree_pine2', 'tree_oak', 'tree_oak2', 'tree_birch'])
    add(name, 4.4, [[new CylinderGeometry(0.12, 0.2, 1.6, 6), 0, 0.8, 0, 0x6b4a31, 0], [new ConeGeometry(1.1, 3.2, 7), 0, 2.8, 0, 0x3f6d33, 7]]);
  const lump = (color: number, r: number): Piece[] => [[new SphereGeometry(r, 7, 5), 0, r * 0.6, 0, color, 0]];
  add('stump', 0.3, [[new CylinderGeometry(0.2, 0.26, 0.3, 8), 0, 0.15, 0, 0x6b4a31, 0]]);
  add('gold', 1, lump(0xd9a93a, 0.8));
  add('stone', 1, lump(0xa3a49d, 0.8));
  add('berry', 0.8, lump(0x8d3a44, 0.6));
  add('arrow', 0.1, [[new BoxGeometry(0.04, 0.04, 0.9), 0, 0, 0, 0xc9a877, 0]]);
  add('rally', 2, [[new BoxGeometry(0.06, 2, 0.06), 0, 1, 0, 0x74512f, 0], [new BoxGeometry(0.8, 0.45, 0.03), 0.4, 1.7, 0, 0xffffff, 1]]);
}
