/** Reader for the `.ckp` packs written by blender/ck/pack.py (gzip, JSON header, typed blocks). */
import { BufferAttribute, BufferGeometry, DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three';

type Block = [offset: number, length: number];

export interface ClipMeta {
  start: number;
  n: number;
  dur: number;
  loop: boolean;
  hit?: number;
  stride?: number;
  reach?: number;
}

interface MeshBlocks {
  n: number;
  tris: number;
  pos: Block;
  nor: Block;
  col: Block;
  idx: Block;
  bone?: Block;
  info?: Block;
  pivot?: Block;
}

export interface UnitHeader {
  units: Record<string, { rig: string; scale: number; lods: MeshBlocks[] }>;
  rigs: Record<string, { anim: { frames: number; bones: number; scale: number; data: Block }; clips: Record<string, ClipMeta>; rest: [number, number, number][] }>;
}

/** What one people adds: the kit worn over the common bodies (none for the Azure Crown) and its monument. */
export interface FolkHeader {
  kit?: { scale: number; lods: MeshBlocks[] };
  monument: { scale: number; h: number; lods: MeshBlocks[] };
}

export interface PropHeader {
  props: Record<string, { scale: number; h: number; lods: MeshBlocks[] }>;
}

export class Pack<H> {
  constructor(
    readonly header: H,
    private readonly buffer: ArrayBuffer,
    private readonly base: number,
  ) {}

  static async load<H>(source: string | Promise<Response>): Promise<Pack<H>> {
    const response = await (typeof source === 'string' ? fetch(source) : source);
    if (!response.ok) throw new Error(`${response.url}: HTTP ${response.status}`);
    return Pack.parse<H>(await Pack.inflate(await response.arrayBuffer()));
  }

  static async inflate(raw: ArrayBuffer): Promise<ArrayBuffer> {
    const magic = new Uint8Array(raw, 0, 2);
    if (magic[0] !== 0x1f || magic[1] !== 0x8b) return raw;
    const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).arrayBuffer();
  }

  static parse<H>(buffer: ArrayBuffer): Pack<H> {
    const view = new DataView(buffer);
    if (view.getUint32(0, true) !== 0x32504b43) throw new Error('Not a Crown & Keep pack');
    const size = view.getUint32(4, true);
    const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, size))) as H;
    return new Pack(header, buffer, 8 + size);
  }

  i16([o, n]: Block): Int16Array {
    return new Int16Array(this.buffer, this.base + o, n);
  }

  u16([o, n]: Block): Uint16Array {
    return new Uint16Array(this.buffer, this.base + o, n);
  }

  i8([o, n]: Block): Int8Array {
    return new Int8Array(this.buffer, this.base + o, n);
  }

  u8([o, n]: Block): Uint8Array {
    return new Uint8Array(this.buffer, this.base + o, n);
  }

  /** Undoes `columns` of blender/ck/pack.py: bytes stored one column after the other. */
  private columns([o, n]: Block): Uint8Array {
    const from = this.u8([o, n]);
    const out = new Uint8Array(n);
    const rows = n / 4;
    for (let c = 0, i = 0; c < 4; c++) for (let at = c, r = 0; r < rows; r++, at += 4) out[at] = from[i++]!;
    return out;
  }

  /** Undoes `steps`: zigzag differences along each column, low bytes first. */
  private steps([o, n]: Block, width: number): Uint16Array {
    const from = this.u8([o, n * 2]);
    const out = new Uint16Array(n);
    const rows = n / width;
    for (let c = 0, i = 0; c < width; c++) {
      let value = 0;
      for (let at = c, r = 0; r < rows; r++, i++, at += width) {
        const z = from[i]! | (from[i + n]! << 8);
        value += (z >> 1) ^ -(z & 1);
        out[at] = value;
      }
    }
    return out;
  }

  /** Attributes: aPos (xyz quantised, w = material id), aNor (w = surface: detail texture + 16 × axis of its grain), aCol (rgb + ambient occlusion) and rig- or prop-specific extras. */
  geometry(mesh: MeshBlocks): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Int16Array(this.steps(mesh.pos, 4).buffer), 4, false));
    geometry.setAttribute('aNor', new BufferAttribute(new Int8Array(this.columns(mesh.nor).buffer), 4, true));
    geometry.setAttribute('aCol', new BufferAttribute(this.columns(mesh.col), 4, true));
    if (mesh.bone) geometry.setAttribute('aBone', new BufferAttribute(this.columns(mesh.bone), 4, false));
    if (mesh.info) geometry.setAttribute('aInfo', new BufferAttribute(this.columns(mesh.info), 4, false));
    if (mesh.pivot) geometry.setAttribute('aPivot', new BufferAttribute(new Int16Array(this.steps(mesh.pivot, 4).buffer), 4, false));
    geometry.setIndex(new BufferAttribute(this.steps(mesh.idx, 1), 1));
    return geometry;
  }
}

/** One row per frame, two texels per bone: rotation; translation + scale. */
export function boneTexture(pack: Pack<UnitHeader>, rig: string): DataTexture {
  const { frames, bones, scale, data } = pack.header.rigs[rig]!.anim;
  const src = pack.i16(data);
  const out = new Float32Array(frames * bones * 8);
  let i = 0;
  for (let b = 0; b < bones; b += 1)
    for (let k = 0; k < 8; k += 1) {
      const factor = (k < 4 ? 1 : k < 7 ? scale : 2) / 32767;
      let value = 0;
      for (let f = 0; f < frames; f += 1) {
        value = ((value + src[i++]!) << 16) >> 16;
        out[(f * bones + b) * 8 + k] = value * factor;
      }
    }
  const texture = new DataTexture(out, bones * 2, frames, RGBAFormat, FloatType);
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}
