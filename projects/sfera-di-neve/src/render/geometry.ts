import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp } from '../core/rng';

/**
 * Procedural geometry toolkit:
 *  - bevel: `roundedBox` (RoundedBoxGeometry) + `roundLatheProfile` (fillets
 *    on a lathe contour) + ExtrudeGeometry bevels in props;
 *  - subdivision: `loopSubdivide` (real Loop surface subdivision on indexed
 *    triangle meshes, used for the snowy terrain and soft drifts);
 *  - merging helpers that bake vertex colours into a single PBR mesh.
 */

/** A beveled box (rounded edges) — the base block of houses, trains, plate. */
export function roundedBox(
  width: number,
  height: number,
  depth: number,
  radius = 0.03,
  segments = 2,
): THREE.BufferGeometry {
  const r = Math.max(0.001, Math.min(radius, width / 2 - 1e-4, height / 2 - 1e-4, depth / 2 - 1e-4));
  return new RoundedBoxGeometry(width, height, depth, Math.max(1, segments), r);
}

export type ProfilePoint = [r: number, y: number];

/**
 * Rounds the interior corners of a lathe profile with quadratic fillets, so
 * the turned pedestal and brass collar get real beveled transitions instead
 * of razor edges.
 */
export function roundLatheProfile(
  corners: ProfilePoint[],
  radius = 0.04,
  steps = 4,
): ProfilePoint[] {
  if (corners.length < 3) return corners.slice();
  const out: ProfilePoint[] = [corners[0]!];
  for (let i = 1; i < corners.length - 1; i++) {
    const p0 = corners[i - 1]!;
    const p1 = corners[i]!;
    const p2 = corners[i + 1]!;
    const v0 = [p0[0] - p1[0], p0[1] - p1[1]] as const;
    const v2 = [p2[0] - p1[0], p2[1] - p1[1]] as const;
    const l0 = Math.hypot(v0[0], v0[1]);
    const l2 = Math.hypot(v2[0], v2[1]);
    if (l0 < 1e-5 || l2 < 1e-5) {
      out.push(p1);
      continue;
    }
    const r = Math.min(radius, l0 * 0.45, l2 * 0.45);
    if (r <= 1e-4) {
      out.push(p1);
      continue;
    }
    const a: ProfilePoint = [p1[0] + (v0[0] / l0) * r, p1[1] + (v0[1] / l0) * r];
    const b: ProfilePoint = [p1[0] + (v2[0] / l2) * r, p1[1] + (v2[1] / l2) * r];
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const u = 1 - t;
      out.push([
        u * u * a[0] + 2 * u * t * p1[0] + t * t * b[0],
        u * u * a[1] + 2 * u * t * p1[1] + t * t * b[1],
      ]);
    }
  }
  out.push(corners[corners.length - 1]!);
  return out;
}

/** Lathe geometry with filleted corners around the Y axis. */
export function latheGeometry(
  corners: ProfilePoint[],
  segments = 64,
  bevelRadius = 0.035,
  bevelSteps = 4,
): THREE.BufferGeometry {
  const pts = roundLatheProfile(corners, bevelRadius, bevelSteps).map(
    ([r, y]) => new THREE.Vector2(Math.max(0, r), y),
  );
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  return geo;
}

export interface MeshArrays {
  positions: Float32Array;
  indices: Uint32Array;
}

/**
 * Loop subdivision for indexed triangle meshes: each triangle becomes four,
 * old vertices are moved with the Loop vertex mask, edge vertices use the
 * 3/8–1/8 mask (or midpoint on open boundaries). Pure arrays so it can be
 * tested without WebGL.
 */
export function loopSubdivideArrays(input: MeshArrays, iterations = 1): MeshArrays {
  let positions = Float32Array.from(input.positions);
  let indices = Uint32Array.from(input.indices);

  for (let iteration = 0; iteration < iterations; iteration++) {
    const vCount = positions.length / 3;
    const triCount = indices.length / 3;

    interface Edge {
      a: number;
      b: number;
      opposite: number[];
      index: number;
    }
    const edges = new Map<number, Edge>();
    const neighbours: Set<number>[] = Array.from({ length: vCount }, () => new Set<number>());
    const edgeKey = (a: number, b: number) => (a < b ? a * vCount + b : b * vCount + a);

    for (let f = 0; f < triCount; f++) {
      const a = indices[f * 3]!;
      const b = indices[f * 3 + 1]!;
      const c = indices[f * 3 + 2]!;
      const pairs: [number, number, number][] = [
        [a, b, c],
        [b, c, a],
        [c, a, b],
      ];
      for (const [u, v, opposite] of pairs) {
        neighbours[u]!.add(v);
        neighbours[v]!.add(u);
        const key = edgeKey(u, v);
        let edge = edges.get(key);
        if (!edge) {
          edge = { a: u, b: v, opposite: [opposite], index: edges.size };
          edges.set(key, edge);
        } else {
          edge.opposite.push(opposite);
        }
      }
    }

    const boundaryNeighbours: number[][] = Array.from({ length: vCount }, () => []);
    for (const edge of edges.values()) {
      if (edge.opposite.length === 1) {
        boundaryNeighbours[edge.a]!.push(edge.b);
        boundaryNeighbours[edge.b]!.push(edge.a);
      }
    }

    const nextPositions = new Float32Array((vCount + edges.size) * 3);

    // Existing vertices: Loop vertex rules (boundary or interior).
    for (let v = 0; v < vCount; v++) {
      const px = positions[v * 3]!;
      const py = positions[v * 3 + 1]!;
      const pz = positions[v * 3 + 2]!;
      const boundary = boundaryNeighbours[v]!;
      if (boundary.length >= 2) {
        const n0 = boundary[0]!;
        const n1 = boundary[1]!;
        nextPositions[v * 3] = 0.75 * px + 0.125 * (positions[n0 * 3]! + positions[n1 * 3]!);
        nextPositions[v * 3 + 1] =
          0.75 * py + 0.125 * (positions[n0 * 3 + 1]! + positions[n1 * 3 + 1]!);
        nextPositions[v * 3 + 2] =
          0.75 * pz + 0.125 * (positions[n0 * 3 + 2]! + positions[n1 * 3 + 2]!);
        continue;
      }
      const nb = neighbours[v]!;
      const n = nb.size;
      if (n === 0) {
        nextPositions.set([px, py, pz], v * 3);
        continue;
      }
      const beta =
        (1 / n) * (5 / 8 - Math.pow(3 / 8 + (1 / 4) * Math.cos((2 * Math.PI) / n), 2));
      let sx = 0;
      let sy = 0;
      let sz = 0;
      for (const o of nb) {
        sx += positions[o * 3]!;
        sy += positions[o * 3 + 1]!;
        sz += positions[o * 3 + 2]!;
      }
      const w = 1 - n * beta;
      nextPositions[v * 3] = w * px + beta * sx;
      nextPositions[v * 3 + 1] = w * py + beta * sy;
      nextPositions[v * 3 + 2] = w * pz + beta * sz;
    }

    // New edge vertices: 3/8–1/8 interior mask, midpoint on boundaries.
    for (const edge of edges.values()) {
      const idx = vCount + edge.index;
      const ax = positions[edge.a * 3]!;
      const ay = positions[edge.a * 3 + 1]!;
      const az = positions[edge.a * 3 + 2]!;
      const bx = positions[edge.b * 3]!;
      const by = positions[edge.b * 3 + 1]!;
      const bz = positions[edge.b * 3 + 2]!;
      if (edge.opposite.length === 2) {
        const c = edge.opposite[0]!;
        const d = edge.opposite[1]!;
        nextPositions[idx * 3] =
          0.375 * (ax + bx) + 0.125 * (positions[c * 3]! + positions[d * 3]!);
        nextPositions[idx * 3 + 1] =
          0.375 * (ay + by) + 0.125 * (positions[c * 3 + 1]! + positions[d * 3 + 1]!);
        nextPositions[idx * 3 + 2] =
          0.375 * (az + bz) + 0.125 * (positions[c * 3 + 2]! + positions[d * 3 + 2]!);
      } else {
        nextPositions[idx * 3] = 0.5 * (ax + bx);
        nextPositions[idx * 3 + 1] = 0.5 * (ay + by);
        nextPositions[idx * 3 + 2] = 0.5 * (az + bz);
      }
    }

    const nextIndices = new Uint32Array(triCount * 4 * 3);
    let cursor = 0;
    for (let f = 0; f < triCount; f++) {
      const a = indices[f * 3]!;
      const b = indices[f * 3 + 1]!;
      const c = indices[f * 3 + 2]!;
      const ab = vCount + edges.get(edgeKey(a, b))!.index;
      const bc = vCount + edges.get(edgeKey(b, c))!.index;
      const ca = vCount + edges.get(edgeKey(c, a))!.index;
      nextIndices.set([a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca], cursor);
      cursor += 12;
    }

    positions = nextPositions;
    indices = nextIndices;
  }

  return { positions, indices };
}

/** Wraps loopSubdivideArrays on a BufferGeometry (position + index). */
export function loopSubdivide(geometry: THREE.BufferGeometry, iterations = 1): THREE.BufferGeometry {
  const posAttr = geometry.getAttribute('position');
  const positions = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    positions[i * 3] = posAttr.getX(i);
    positions[i * 3 + 1] = posAttr.getY(i);
    positions[i * 3 + 2] = posAttr.getZ(i);
  }
  let indices: Uint32Array;
  if (geometry.index) {
    indices = Uint32Array.from(geometry.index.array as ArrayLike<number>);
  } else {
    indices = new Uint32Array(posAttr.count);
    for (let i = 0; i < posAttr.count; i++) indices[i] = i;
  }
  const out = loopSubdivideArrays({ positions, indices }, iterations);
  const next = new THREE.BufferGeometry();
  next.setAttribute('position', new THREE.BufferAttribute(out.positions, 3));
  next.setIndex(new THREE.BufferAttribute(out.indices, 1));
  next.computeVertexNormals();
  next.computeBoundingSphere();
  return next;
}

/** Fills a vertex colour attribute (linear RGB) on a geometry. */
export function paint(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation): THREE.BufferGeometry {
  const col = new THREE.Color(color);
  const count = geometry.getAttribute('position').count;
  const data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    data[i * 3] = col.r;
    data[i * 3 + 1] = col.g;
    data[i * 3 + 2] = col.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(data, 3));
  return geometry;
}

export interface ColoredPart {
  geometry: THREE.BufferGeometry;
  color: THREE.ColorRepresentation;
  matrix?: THREE.Matrix4;
}

/**
 * Merges many small painted parts into a single vertex-coloured geometry
 * (one PBR draw call for all the timber, one for all the snow, etc.).
 */
export function mergeColored(parts: ColoredPart[]): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = [];
  for (const part of parts) {
    const geo = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    if (part.matrix) geo.applyMatrix4(part.matrix);
    for (const name of Object.keys(geo.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'color') {
        geo.deleteAttribute(name);
      }
    }
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    paint(geo, part.color);
    prepared.push(geo);
  }
  if (prepared.length === 0) {
    return new THREE.BufferGeometry();
  }
  const merged = mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  if (!merged) throw new Error('mergeColored: geometrie incompatibili');
  merged.computeBoundingSphere();
  return merged;
}

/** Convenience: translation/rotation/scale matrix. */
export function transformMatrix(
  x = 0,
  y = 0,
  z = 0,
  ry = 0,
  scale = 1,
  rx = 0,
  rz = 0,
): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    new THREE.Vector3(scale, scale, scale),
  );
}

/** A flat ribbon following a polyline (used for the snowy footpath). */
export function ribbonGeometry(
  points: [number, number, number][],
  width: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < points.length; i++) {
    const prev = points[Math.max(0, i - 1)]!;
    const next = points[Math.min(points.length - 1, i + 1)]!;
    let tx = next[0] - prev[0];
    let tz = next[2] - prev[2];
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    const nx = -tz;
    const nz = tx;
    const w = (width / 2) * clamp(1 - Math.abs(i / (points.length - 1) - 0.5) * 0.35);
    const p = points[i]!;
    positions.push(p[0] + nx * w, p[1], p[2] + nz * w, p[0] - nx * w, p[1], p[2] - nz * w);
    if (i < points.length - 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
