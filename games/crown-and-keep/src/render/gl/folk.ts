/** Dresses the common characters as a people: body and kit become one mesh, without the pieces that this Age, job or people never show. */
import { BufferAttribute, BufferGeometry } from 'three';
import { CIVS, type CivId } from '../../core/civs';
import type { UnitKind } from '../../core/types';
import { Part } from '../UnitAnimator';
import type { Library } from './library';

/** Parts of the kits, as in blender/ck/folk.py. */
enum Kit {
  Always, HatA, HatB, Age1, Age2, Age3, Sword, Spear, Club,
}

const HATS = new Set([Part.HatA, Part.HatB, Part.Helm1, Part.Helm2, Part.Helm3]);
/** What a soldier wears in each Age. */
const WORN: Record<1 | 2 | 3, Set<number>> = {
  1: new Set([Part.Tier1, Part.HelmA, Part.Helm1]),
  2: new Set([Part.Tier2, Part.HelmA, Part.Helm2]),
  3: new Set([Part.Tier3, Part.HelmB, Part.Helm3]),
};

function bodyKeeps(kind: UnitKind, age: 1 | 2 | 3, civ: CivId, part: number, own: Set<number>): boolean {
  const { strip } = CIVS[civ];
  if (strip >= 1 && HATS.has(part)) return false;
  if (strip >= 2 && part === Part.Hair) return false;
  if (strip >= 3 && part === Part.Skull) return false;
  if (part === 0 || part === Part.Skull || part === Part.Hair) return true;
  if (kind === 'villager') return !(part === Part.Club && own.has(Kit.Club));
  if (part === Part.Weapon) return !(kind === 'militia' && own.has(Kit.Sword)) && !(kind === 'spearman' && own.has(Kit.Spear));
  return part === Part.Shield || WORN[age].has(part);
}

/** The part a piece of the kit takes on the finished model, or -1 when it stays out. */
function kitPart(kind: UnitKind, age: 1 | 2 | 3, part: number): number {
  if (part === Kit.Always) return 0;
  if (kind === 'villager') return part === Kit.HatA ? Part.HatA : part === Kit.HatB ? Part.HatB : part === Kit.Club ? Part.Club : -1;
  if (part === Kit.Sword) return kind === 'militia' ? 0 : -1;
  if (part === Kit.Spear) return kind === 'spearman' ? 0 : -1;
  return part === Kit.Age1 + age - 1 ? 0 : -1;
}

interface Source {
  geometry: BufferGeometry;
  part: (part: number) => number;
}

const LAYOUT = [['position', Int16Array, false], ['aNor', Int8Array, true], ['aCol', Uint8Array, true], ['aBone', Uint8Array, false]] as const;

function weld(sources: Source[]): BufferGeometry {
  const picked = sources.map(({ geometry, part }) => {
    const bone = geometry.getAttribute('aBone').array;
    const index = geometry.getIndex()!.array;
    const seat = new Int32Array(bone.length / 4).fill(-1);
    const verts: number[] = [];
    const faces: number[] = [];
    for (let i = 0; i < index.length; i += 3) {
      if (part(bone[index[i]! * 4 + 3]!) < 0) continue;
      for (let k = 0; k < 3; k++) {
        const v = index[i + k]!;
        if (seat[v]! < 0) seat[v] = verts.push(v) - 1;
        faces.push(seat[v]!);
      }
    }
    return { geometry, part, verts, faces };
  });
  const count = picked.reduce((sum, p) => sum + p.verts.length, 0);
  const out = new BufferGeometry();
  for (const [name, Kind, normalized] of LAYOUT) {
    const data = new Kind(count * 4);
    let at = 0;
    for (const { geometry, part, verts } of picked) {
      const from = geometry.getAttribute(name).array;
      for (const v of verts) {
        for (let k = 0; k < 4; k++) data[at + k] = from[v * 4 + k]!;
        if (name === 'aBone') {
          const p = part(from[v * 4 + 3]!);
          data[at + 3] = p === Part.Skull || p === Part.Hair ? 0 : p;
        }
        at += 4;
      }
    }
    out.setAttribute(name, new BufferAttribute(data, 4, normalized));
  }
  const index = new Uint16Array(picked.reduce((sum, p) => sum + p.faces.length, 0));
  let at = 0;
  let base = 0;
  for (const { verts, faces } of picked) {
    for (const v of faces) index[at++] = v + base;
    base += verts.length;
  }
  out.setIndex(new BufferAttribute(index, 1));
  return out;
}

export function dress(library: Library, kind: UnitKind, age: 1 | 2 | 3, civ: CivId, lod: number): BufferGeometry {
  const body = library.units[kind]!;
  const geometry = body.lods[Math.min(lod, body.lods.length - 1)]!;
  if (kind === 'ram' || library.simplified) return geometry;
  const kit = library.kits[civ];
  const own = new Set<number>(kit?.parts);
  const sources: Source[] = [{ geometry, part: (part) => (bodyKeeps(kind, age, kit ? civ : 'crown', part, own) ? (kind === 'villager' ? part : part === Part.Weapon || part === Part.Shield ? part : 0) : -1) }];
  if (kit) sources.push({ geometry: kit.lods[Math.min(lod, kit.lods.length - 1)]!, part: (part) => kitPart(kind, age, part) });
  return weld(sources);
}
