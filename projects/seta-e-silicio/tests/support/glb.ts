import { readFileSync } from "node:fs";
import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

/** Lettore minimo dei GLB compressi con gltfpack: solo quello che serve ai test. */
interface View { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number; extensions?: { EXT_meshopt_compression?: { byteOffset?: number; byteLength: number; byteStride: number; count: number; mode: string; filter?: string } } }
interface Accessor { bufferView: number; byteOffset?: number; componentType: number; normalized?: boolean; count: number; type: string }
export interface Gltf {
  nodes: Array<{ name?: string; mesh?: number; skin?: number; children?: number[]; translation?: number[]; rotation?: number[]; scale?: number[]; matrix?: number[] }>;
  meshes: Array<{ primitives: Array<{ attributes: Record<string, number>; indices: number; material?: number }> }>;
  materials: Array<{ name?: string }>;
  accessors: Accessor[];
  bufferViews: View[];
  scenes: Array<{ nodes: number[] }>;
  skins?: Array<{ joints: number[] }>;
}

const SIZE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array } as const;

export class Glb {
  readonly json: Gltf;
  private readonly bin: Uint8Array;
  private readonly views = new Map<number, { data: Uint8Array; stride: number }>();

  private constructor(path: string) {
    const file = readFileSync(path);
    const length = file.readUInt32LE(12);
    this.json = JSON.parse(file.toString("utf8", 20, 20 + length)) as Gltf;
    this.bin = new Uint8Array(file.subarray(20 + length + 8));
  }

  static async open(path: string): Promise<Glb> {
    await MeshoptDecoder.ready;
    return new Glb(path);
  }

  private view(index: number): { data: Uint8Array; stride: number } {
    let ready = this.views.get(index);
    if (!ready) {
      const view = this.json.bufferViews[index];
      const packed = view.extensions?.EXT_meshopt_compression;
      if (packed) {
        const data = new Uint8Array(packed.count * packed.byteStride);
        const from = packed.byteOffset ?? 0;
        MeshoptDecoder.decodeGltfBuffer(data, packed.count, packed.byteStride, this.bin.subarray(from, from + packed.byteLength), packed.mode, packed.filter ?? "NONE");
        ready = { data, stride: packed.byteStride };
      } else {
        const from = view.byteOffset ?? 0;
        ready = { data: this.bin.slice(from, from + view.byteLength), stride: view.byteStride ?? 0 };
      }
      this.views.set(index, ready);
    }
    return ready;
  }

  read(index: number): number[] {
    const accessor = this.json.accessors[index];
    const { data, stride } = this.view(accessor.bufferView);
    const Type = TYPES[accessor.componentType as keyof typeof TYPES];
    const parts = SIZE[accessor.type];
    const step = stride || parts * Type.BYTES_PER_ELEMENT;
    const scale = accessor.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[accessor.componentType as 5120] ?? 1 : 1;
    const out: number[] = [];
    for (let i = 0; i < accessor.count; i += 1) {
      const at = data.byteOffset + (accessor.byteOffset ?? 0) + i * step;
      const row = new Type(data.buffer.slice(at, at + parts * Type.BYTES_PER_ELEMENT) as ArrayBuffer);
      for (let k = 0; k < parts; k += 1) out.push(row[k] / scale);
    }
    return out;
  }

  /** Triangoli (x, y, z di ogni vertice) di un nodo con i suoi figli, nel riferimento del nodo padre. */
  triangles(name: string): Float32Array {
    const { nodes } = this.json;
    const out: number[] = [];
    const v = new THREE.Vector3();
    const visit = (index: number, parent: THREE.Matrix4): void => {
      const node = nodes[index];
      const local = node.matrix
        ? new THREE.Matrix4().fromArray(node.matrix)
        : new THREE.Matrix4().compose(
            new THREE.Vector3(...((node.translation ?? [0, 0, 0]) as [number, number, number])),
            new THREE.Quaternion(...((node.rotation ?? [0, 0, 0, 1]) as [number, number, number, number])),
            new THREE.Vector3(...((node.scale ?? [1, 1, 1]) as [number, number, number]))
          );
      const world = parent.clone().multiply(local);
      if (node.mesh !== undefined) {
        for (const primitive of this.json.meshes[node.mesh].primitives) {
          const at = this.read(primitive.attributes.POSITION);
          for (const i of this.read(primitive.indices)) {
            v.set(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]).applyMatrix4(world);
            out.push(v.x, v.y, v.z);
          }
        }
      }
      for (const child of node.children ?? []) visit(child, world);
    };
    const index = nodes.findIndex((node) => node.name === name);
    if (index < 0) throw new Error(`nodo ${name} assente`);
    visit(index, new THREE.Matrix4());
    return new Float32Array(out);
  }
}
