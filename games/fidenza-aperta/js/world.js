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
