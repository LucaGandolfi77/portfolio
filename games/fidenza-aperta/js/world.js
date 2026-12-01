/**
 * The town: the Blender models of Fidenza 3D for the look, data/world.json
 * for collisions, rooftops, the road graph, doors and parking.
 */
import { MeshLambertMaterial, GLTFLoader, MeshoptDecoder } from '../vendor/three.js';
import { buildGraph, findPath, parseHours, defaultHours } from './logic.js';

const CITY = '../../projects/fidenza-3d/models/';
const FLAT = /^(terreno|aree|strade|acqua|ferrovia|insegne)(_periferia)?$/;
export const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export const loadGLB = (url, progress) => new Promise((ok, ko) => gltf.load(url, ok, progress, ko));

export class World {
  constructor(data) {
    this.data = data;
    this.nodes = data.nodes;
    this.roads = data.roads;
    this.adj = buildGraph(data);
    this.places = data.places;
    this.byId = Object.fromEntries(this.places.map((p) => [p.id, p]));
    for (const p of this.places) {
      if (p.cat === 'food' || p.id === 'aurora') p.week = parseHours(p.hours) || defaultHours(p.kind);
    }
    this.indexBuildings();
    this.indexNodes();
    this.indexSurface();
  }

  /* ----------------------------------------------------------- the model */
  async loadCity(scene, progress) {
    const mat = new MeshLambertMaterial({ vertexColors: true });
    const adopt = (g) => {
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.material = mat;
        o.castShadow = !FLAT.test(o.name);
        o.receiveShadow = true;
        o.matrixAutoUpdate = false;
        o.updateMatrix();
      });
      scene.add(g.scene);
    };
    adopt(await loadGLB(CITY + 'fidenza.glb', progress));
    this.cityMaterial = mat;
    // the outskirts arrive while the game already runs
    this.outskirts = loadGLB(CITY + 'fidenza-periferia.glb').then(adopt);
  }

  /* ----------------------------------------------------------- buildings */
  indexBuildings() {
    this.cell = 24;
    this.grid = new Map();
    this.bld = this.data.buildings.map((b) => {
      const h = b[0];
      const pts = b.slice(1);
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let k = 0; k < pts.length; k += 2) {
        x0 = Math.min(x0, pts[k]); x1 = Math.max(x1, pts[k]); z0 = Math.min(z0, pts[k + 1]); z1 = Math.max(z1, pts[k + 1]);
      }
      return { h, pts, x0, x1, z0, z1 };
    });
    this.bld.forEach((b, i) => this.addToGrid(i, b.x0, b.x1, b.z0, b.z1));
    this.trees = this.data.trees;
    this.treeGrid = new Map();
    this.trees.forEach(([x, z], i) => {
      const k = this.key(Math.floor(x / this.cell), Math.floor(z / this.cell));
      if (!this.treeGrid.has(k)) this.treeGrid.set(k, []);
      this.treeGrid.get(k).push(i);
    });
  }
  key(cx, cz) { return cx * 100000 + cz; }
  addToGrid(i, x0, x1, z0, z1) {
    for (let cx = Math.floor(x0 / this.cell); cx <= Math.floor(x1 / this.cell); cx++)
      for (let cz = Math.floor(z0 / this.cell); cz <= Math.floor(z1 / this.cell); cz++) {
        const k = this.key(cx, cz);
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(i);
      }
  }
  near(x, z, r = 0) {
    const out = [];
    const seen = this._seen || (this._seen = new Set());
    seen.clear();
    for (let cx = Math.floor((x - r) / this.cell); cx <= Math.floor((x + r) / this.cell); cx++)
      for (let cz = Math.floor((z - r) / this.cell); cz <= Math.floor((z + r) / this.cell); cz++) {
        const l = this.grid.get(this.key(cx, cz));
        if (l) for (const i of l) if (!seen.has(i)) { seen.add(i); out.push(i); }
      }
    return out;
  }
  static inside(pts, x, z) {
    let c = false;
    const n = pts.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = pts[i * 2], zi = pts[i * 2 + 1], xj = pts[j * 2], zj = pts[j * 2 + 1];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    }
    return c;
  }
  /** Height of the roof under (x, z), 0 on open ground. */
  roofAt(x, z) {
    let h = 0;
    for (const i of this.near(x, z)) {
      const b = this.bld[i];
      if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
      if (World.inside(b.pts, x, z)) h = Math.max(h, b.h);
    }
    return h;
  }
  /**
   * Pushes a circle (p.x, p.z, radius r) out of buildings lower than y + 0.3
   * and out of tree trunks. Returns the contact normal {x, z} or null.
   */
  push(p, r, y = 0) {
    let hit = null;
    for (const i of this.near(p.x, p.z, r)) {
      const b = this.bld[i];
      if (b.h < y + 0.3) continue;
      if (p.x < b.x0 - r || p.x > b.x1 + r || p.z < b.z0 - r || p.z > b.z1 + r) continue;
      const pts = b.pts, n = pts.length / 2;
      const ins = World.inside(pts, p.x, p.z);
      let best = Infinity, bx = 0, bz = 0;
      for (let k = 0; k < n; k++) {
        const ax = pts[k * 2], az = pts[k * 2 + 1];
        const cx = pts[((k + 1) % n) * 2], cz = pts[((k + 1) % n) * 2 + 1];
        const dx = cx - ax, dz = cz - az, L2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / L2));
        const qx = ax + dx * t, qz = az + dz * t;
        const d = (p.x - qx) ** 2 + (p.z - qz) ** 2;
        if (d < best) { best = d; bx = qx; bz = qz; }
      }
      best = Math.sqrt(best);
      if (!ins && best >= r) continue;
      let nx = (p.x - bx) / (best || 1), nz = (p.z - bz) / (best || 1);
      if (ins) { nx = -nx; nz = -nz; }
      const depth = ins ? r + best : r - best;
      p.x += nx * depth;
      p.z += nz * depth;
      hit = { x: nx, z: nz };
    }
    if (y < 4) {
      const cx = Math.floor(p.x / this.cell), cz = Math.floor(p.z / this.cell);
      for (let a = cx - 1; a <= cx + 1; a++)
        for (let b = cz - 1; b <= cz + 1; b++)
          for (const i of this.treeGrid.get(this.key(a, b)) || []) {
            const [tx, tz] = this.trees[i];
            const dx = p.x - tx, dz = p.z - tz, d = Math.hypot(dx, dz), R = r + 0.45;
            if (d < R && d > 0.001) {
              p.x = tx + (dx / d) * R;
              p.z = tz + (dz / d) * R;
              hit = { x: dx / d, z: dz / d };
            }
          }
    }
    return hit;
  }
  blocked(x, z, y = 0) {
    for (const i of this.near(x, z)) {
      const b = this.bld[i];
      if (b.h > y && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && World.inside(b.pts, x, z)) return true;
    }
    return false;
  }
  /** Is the straight line between two points clear of buildings (eye height)? */
  sight(ax, az, bx, bz, y = 1.6) {
    const L = Math.hypot(bx - ax, bz - az);
    const n = Math.ceil(L / 5);
    for (let k = 1; k < n; k++) {
      const t = k / n;
      if (this.blocked(ax + (bx - ax) * t, az + (bz - az) * t, y)) return false;
    }
    return true;
  }

  /* ----------------------------------------------------------- the ground */
  /**
   * Streets, squares, parks and platforms of the Blender model sit between
   * 4 cm and 95 cm above the countryside (each kind 4 cm apart, see
   * build-world.mjs). Here every drawn strip and area is indexed, so people
   * and wheels can stand on the surface you actually see.
   */
  indexSurface() {
    this.scell = 16;
    this.sgrid = new Map();
    // a segment goes only into the cells along it (a long diagonal would
    // otherwise fill its whole bounding box)
    const strip = (pts, hw, y) => {
      for (let k = 0; k + 3 < pts.length; k += 2) {
        const [ax, az, bx, bz] = [pts[k], pts[k + 1], pts[k + 2], pts[k + 3]];
        const it = { ax, az, bx, bz, hw, y };
        const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / (this.scell / 2)));
        const seen = new Set();
        for (let i = 0; i <= n; i++) {
          const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
          for (let cx = Math.floor((x - hw) / this.scell); cx <= Math.floor((x + hw) / this.scell); cx++)
            for (let cz = Math.floor((z - hw) / this.scell); cz <= Math.floor((z + hw) / this.scell); cz++) {
              const key = this.key(cx, cz);
              if (seen.has(key)) continue;
              seen.add(key);
              if (!this.sgrid.has(key)) this.sgrid.set(key, []);
              this.sgrid.get(key).push(it);
            }
        }
      }
    };
    const D = this.data;
    (D.surface || []).forEach(([y, w], ri) => {
      const pts = [];
      for (const id of this.roads[ri].slice(4)) pts.push(...this.nodes[id]);
      strip(pts, w / 2, y);
    });
    for (const [y, w, ...pts] of D.waterways || []) strip(pts, w / 2, y);
    for (const [y, w, ...pts] of D.railways || []) strip(pts, w / 2, y);
    // areas (parks, squares, fields, platforms) become a 4 m raster of heights
    // in centimetres: a lookup instead of a point-in-polygon test per call
    const B = D.meta.bounds, R = (this.rcell = 4);
    this.rx0 = B.minX - 50; this.rz0 = B.minZ - 50;
    this.rw = Math.ceil((B.maxX - B.minX + 100) / R); this.rh = Math.ceil((B.maxZ - B.minZ + 100) / R);
    this.raster = new Uint8Array(this.rw * this.rh);
    for (const [y, ...pts] of D.areas || []) {
      const v = Math.round(y * 100), n = pts.length / 2;
      if (n < 3) continue;
      let z0 = Infinity, z1 = -Infinity;
      for (let k = 1; k < pts.length; k += 2) { z0 = Math.min(z0, pts[k]); z1 = Math.max(z1, pts[k]); }
      for (let row = Math.max(0, Math.floor((z0 - this.rz0) / R)); row <= Math.min(this.rh - 1, Math.ceil((z1 - this.rz0) / R)); row++) {
        const z = this.rz0 + (row + 0.5) * R;
        const xs = [];
        for (let i = 0, j = n - 1; i < n; j = i++) {
          const zi = pts[i * 2 + 1], zj = pts[j * 2 + 1];
          if ((zi > z) !== (zj > z)) xs.push(pts[i * 2] + ((z - zi) / (zj - zi)) * (pts[j * 2] - pts[i * 2]));
        }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const c0 = Math.max(0, Math.ceil((xs[k] - this.rx0) / R - 0.5)), c1 = Math.min(this.rw - 1, Math.floor((xs[k + 1] - this.rx0) / R - 0.5));
          for (let c = c0; c <= c1; c++) { const i = row * this.rw + c; if (this.raster[i] < v) this.raster[i] = v; }
        }
      }
    }
  }
  /** Height of the walkable surface at (x, z): the highest strip or area there. */
  groundAt(x, z) {
    let y = 0;
    const c = Math.floor((x - this.rx0) / this.rcell), r = Math.floor((z - this.rz0) / this.rcell);
    if (c >= 0 && r >= 0 && c < this.rw && r < this.rh) y = this.raster[r * this.rw + c] / 100;
    const l = this.sgrid.get(this.key(Math.floor(x / this.scell), Math.floor(z / this.scell)));
    if (!l) return y;
    for (const it of l) {
      if (it.y <= y) continue;
      const dx = it.bx - it.ax, dz = it.bz - it.az, L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - it.ax) * dx + (z - it.az) * dz) / L2));
      if ((it.ax + dx * t - x) ** 2 + (it.az + dz * t - z) ** 2 <= it.hw * it.hw) y = it.y;
    }
    return y;
  }

  /* ----------------------------------------------------------- road graph */
  indexNodes() {
    this.ncell = 40;
    this.ngrid = new Map();
    this.nodes.forEach(([x, z], i) => {
      const k = this.key(Math.floor(x / this.ncell), Math.floor(z / this.ncell));
      if (!this.ngrid.has(k)) this.ngrid.set(k, []);
      this.ngrid.get(k).push(i);
    });
    // for every node, the best road through it (width and kind)
    this.nodeRoad = new Int32Array(this.nodes.length).fill(-1);
    this.roads.forEach((r, ri) => {
      for (const id of r.slice(4)) {
        const cur = this.nodeRoad[id];
        if (cur < 0 || this.roads[cur][0] < r[0]) this.nodeRoad[id] = ri;
      }
    });
  }
  /** Nearest node whose roads pass ok(roadIndex), within maxR metres. */
  nearestNode(x, z, ok = () => true, maxR = 400) {
    let best = -1, bd = Infinity;
    for (let r = this.ncell; r <= maxR; r *= 2) {
      const cx = Math.floor(x / this.ncell), cz = Math.floor(z / this.ncell), s = Math.ceil(r / this.ncell);
      for (let a = cx - s; a <= cx + s; a++)
        for (let b = cz - s; b <= cz + s; b++)
          for (const i of this.ngrid.get(this.key(a, b)) || []) {
            if (!this.adj[i].some(([, , ri]) => ok(ri))) continue;
            const d = (this.nodes[i][0] - x) ** 2 + (this.nodes[i][1] - z) ** 2;
            if (d < bd) { bd = d; best = i; }
          }
      if (best >= 0) return best;
    }
    return best;
  }
  isCarRoad = (ri) => this.roads[ri][2] >= 1;
  isTownRoad = (ri) => this.roads[ri][2] === 1 && this.roads[ri][0] >= 1;
  isWalkRoad = (ri) => this.roads[ri][2] !== 2 && this.roads[ri][0] <= 3;
  route(ax, az, bx, bz, car = true) {
    const ok = car ? this.isCarRoad : (ri) => this.roads[ri][2] !== 2;
    const a = this.nearestNode(ax, az, ok), b = this.nearestNode(bx, bz, ok);
    if (a < 0 || b < 0) return null;
    return findPath(this.data, this.adj, a, b, ok);
  }
  roadName(ri) { return this.data.names[this.roads[ri][3]] || ''; }
  /** The name of the street nearest to a point, for the HUD. */
  streetAt(x, z) {
    const n = this.nearestNode(x, z, (ri) => this.roads[ri][3] > 0, 120);
    if (n < 0) return '';
    const named = this.adj[n].map(([, , ri]) => ri).find((ri) => this.roads[ri][3] > 0);
    return named === undefined ? '' : this.roadName(named);
  }
}
