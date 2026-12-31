import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { CHAPTERS } from "../src/data/story";
import { BODY_Y0, BODY_Y1, edge, stopsBodies, type Solid } from "../src/world/collision";
import { FOOTPRINTS, solidsFor, solidsOf, type PropKind } from "../src/world/layout";
import { KoiPond, createBridge, createEmbankment } from "../src/world/props";
import { buildPlacement } from "../src/world/setpieces";
import { Glb } from "./support/glb";

/**
 * Gli ingombri contro i triangoli veri: per ogni oggetto si segna dove c'è
 * materia all'altezza di un corpo, si riempie ciò che resta chiuso (l'interno
 * di una casa è "dentro" anche se è vuoto) e si pretende che l'ingombro copra
 * tutto. Vale per i modelli Blender e per il ripiego procedurale.
 */
const CELL = 0.05;
/** Quanto può sporgere la materia da un ingombro: assai meno del raggio di un corpo (0,30 m). */
const SLACK = 0.07;
/** Quanto può essere largo un ingombro oltre la materia, prima di diventare un muro invisibile. */
const ROOM = 0.36;
/** Dove il vuoto è voluto: fra le canne di bambù e sotto la tettoia della clinica non si passa. */
const ROOMIER: Partial<Record<PropKind, number>> = { bamboo: 0.5, clinic: 0.42 };

interface Patch { x0: number; z0: number; nx: number; nz: number; full: Uint8Array }

/** Visita punti fitti sulla superficie, all'altezza di un corpo. Non li accumula: l'argine ne ha milioni. */
function sample(triangles: Float32Array, visit: (x: number, z: number) => void): void {
  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < triangles.length; i += 9) {
    p.forEach((v, k) => v.fromArray(triangles, i + k * 3));
    if (Math.max(p[0].y, p[1].y, p[2].y) < BODY_Y0 || Math.min(p[0].y, p[1].y, p[2].y) > BODY_Y1) continue;
    const longest = Math.max(p[0].distanceTo(p[1]), p[1].distanceTo(p[2]), p[2].distanceTo(p[0]));
    const n = Math.max(1, Math.ceil(longest / (CELL * 0.7)));
    for (let a = 0; a <= n; a += 1) {
      for (let b = 0; b <= n - a; b += 1) {
        const [u, v] = [a / n, b / n];
        const w = 1 - u - v;
        const y = p[0].y * w + p[1].y * u + p[2].y * v;
        if (y < BODY_Y0 || y > BODY_Y1) continue;
        visit(p[0].x * w + p[1].x * u + p[2].x * v, p[0].z * w + p[1].z * u + p[2].z * v);
      }
    }
  }
}

function occupied(triangles: Float32Array): Patch {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  sample(triangles, (x, z) => {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  });
  if (x0 === Infinity) return { x0: 0, z0: 0, nx: 0, nz: 0, full: new Uint8Array() };
  x0 -= CELL * 2; z0 -= CELL * 2;
  const nx = Math.ceil((x1 - x0) / CELL) + 3;
  const nz = Math.ceil((z1 - z0) / CELL) + 3;
  const full = new Uint8Array(nx * nz);
  sample(triangles, (x, z) => { full[Math.round((z - z0) / CELL) * nx + Math.round((x - x0) / CELL)] = 1; });
  // da fuori si allaga tutto ciò che è raggiungibile: il resto è interno
  const out = new Uint8Array(nx * nz);
  const queue = [0];
  out[0] = 1;
  while (queue.length) {
    const i = queue.pop() as number;
    const x = i % nx;
    for (const j of [x > 0 ? i - 1 : -1, x < nx - 1 ? i + 1 : -1, i - nx, i + nx]) {
      if (j < 0 || j >= out.length || out[j] || full[j]) continue;
      out[j] = 1;
      queue.push(j);
    }
  }
  for (let i = 0; i < full.length; i += 1) if (!out[i]) full[i] = 1;
  return { x0, z0, nx, nz, full };
}

function compare(patch: Patch, solids: readonly Solid[]): { bare: number; worst: number } {
  let bare = 0;
  let worst = 0;
  for (let i = 0; i < patch.full.length; i += 1) {
    if (!patch.full[i]) continue;
    const x = patch.x0 + (i % patch.nx) * CELL;
    const z = patch.z0 + Math.floor(i / patch.nx) * CELL;
    const d = Math.min(...solids.map((solid) => edge(solid, x, z).d));
    if (d > SLACK) bare += 1;
    worst = Math.max(worst, d);
  }
  return { bare, worst };
}

/** Il punto più lontano dalla materia ancora dentro l'ingombro. */
function emptiest(patch: Patch, solids: readonly Solid[]): number {
  let most = 0;
  const reach = Math.ceil((ROOM + 0.3) / CELL); // oltre, è comunque troppo
  for (let j = -reach; j < patch.nz + reach; j += 2) {
    for (let i = -reach; i < patch.nx + reach; i += 2) {
      const [x, z] = [patch.x0 + i * CELL, patch.z0 + j * CELL];
      if (!solids.some((solid) => edge(solid, x, z).d < 0)) continue;
      let near = Infinity;
      for (let b = Math.max(0, j - reach); b < Math.min(patch.nz, j + reach + 1); b += 1) {
        for (let a = Math.max(0, i - reach); a < Math.min(patch.nx, i + reach + 1); a += 1) {
          if (patch.full[b * patch.nx + a]) near = Math.min(near, Math.hypot(a - i, b - j) * CELL);
        }
      }
      most = Math.max(most, near);
    }
  }
  return most;
}

function trianglesOf(object: THREE.Object3D): Float32Array {
  const out: number[] = [];
  const v = new THREE.Vector3();
  object.updateMatrixWorld(true);
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || child instanceof THREE.InstancedMesh) return;
    const at = child.geometry.getAttribute("position");
    const index = child.geometry.getIndex();
    for (let i = 0; i < (index ? index.count : at.count); i += 1) {
      v.fromBufferAttribute(at, index ? index.getX(i) : i).applyMatrix4(child.matrixWorld);
      out.push(v.x, v.y, v.z);
    }
  });
  return new Float32Array(out);
}

const KINDS = Object.keys(FOOTPRINTS) as PropKind[];
const hardOf = (kind: PropKind): Solid[] => solidsOf({ kind, x: 0, z: 0 }).filter(stopsBodies);

describe("ingombri e modelli", () => {
  let kit: Glb;
  beforeAll(async () => {
    kit = await Glb.open(fileURLToPath(new URL("../public/models/kit-suzhou.glb", import.meta.url)));
  });

  it.each(KINDS.filter((kind) => kind !== "koiPond" && kind !== "umbrella"))("%s: il modello Blender sta nel suo ingombro", (kind) => {
    const patch = occupied(kit.triangles(kind));
    expect(compare(patch, hardOf(kind))).toEqual({ bare: 0, worst: expect.any(Number) });
    expect(emptiest(patch, hardOf(kind))).toBeLessThan(ROOMIER[kind] ?? ROOM);
  });

  it.each(KINDS)("%s: anche il ripiego procedurale", (kind) => {
    const object = kind === "koiPond" ? new KoiPond().group : buildPlacement({ kind, x: 0, z: 0 }, CHAPTERS[0]);
    expect(object).not.toBeNull();
    expect(compare(occupied(trianglesOf(object as THREE.Object3D)), hardOf(kind)).bare).toBe(0);
  });

  it("argine e ponte: niente materia dove si cammina", () => {
    const solids = solidsFor("piazza").filter((solid) => solid.from === "embankment" || solid.from === "bridge");
    // il ponte del kit è modellato all'origine: la scena lo sposta sul canale
    const bridge = kit.triangles("bridge").map((value, i) => (i % 3 === 2 ? value - 9 : value));
    for (const triangles of [kit.triangles("embankment"), bridge, trianglesOf(createEmbankment(0x8f8a7b)), trianglesOf(createBridge())]) {
      // conta solo la sponda su cui si cammina: i triangoli tutti sul canale si saltano
      const near = triangles.filter((_, i) => {
        const t = i - (i % 9);
        return Math.max(triangles[t + 2], triangles[t + 5], triangles[t + 8]) > -5;
      });
      const patch = occupied(near);
      for (let i = 0; i < patch.full.length; i += 1) if (patch.z0 + Math.floor(i / patch.nx) * CELL < -5) patch.full[i] = 0;
      expect(compare(patch, solids).bare).toBe(0);
    }
  });
});
