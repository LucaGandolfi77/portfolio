/**
 * Things that make a sector feel lived in: asteroid fields, wrecks and civilian traffic.
 * Pure decoration: it lies below the flight plane, is seeded by the sector id and never touches the engine.
 */
import * as THREE from '../../_vendor/three.module.js';
import { sectorSky, seededRandom } from './backdrop.js';
import { pieces } from './shatter.js';

const ROCKS = 300;
const NEAR = 95; // scene units around the camera
const HULKS = ['goliath', 'citadel', 'bigboy', 'aegis', 'hecate'];
const HAULERS = ['bigboy', 'liberator', 'hecate'];

function rockGeometry(seed) {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const lump = (x, y, z) => Math.sin(x * 2.1 + seed) * Math.cos(y * 2.7 + seed * 2) + Math.sin(z * 3.3 + seed * 3) * 0.6 + Math.sin((x + y + z) * 6 + seed) * 0.25;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + lump(v.x, v.y, v.z) * 0.2);
    p.setXYZ(i, v.x * 1.15, v.y * 0.85, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export class Scenery {
  constructor(scene, scale) {
    this.k = scale;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.rockMat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0.05, flatShading: true });
    this.rocks = [1.3, 4.7, 8.2].map((s) => {
      const mesh = new THREE.InstancedMesh(rockGeometry(s), this.rockMat, ROCKS / 3);
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(mesh);
      return { mesh, list: [] };
    });
    this.wreckMat = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x4a474e, roughness: 0.85, metalness: 0.35, side: THREE.DoubleSide });
    this.wrecks = [];
    this.traffic = [];
    this.hullMat = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x8a93a3, roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide });
    this.dummy = new THREE.Object3D();
    this.lamps = [];
  }

  /** One mesh from a model, whole or torn apart. Cached per sector change, one draw call each. */
  _merged(templates, key, tear, rnd) {
    const pos = [];
    const col = [];
    const nor = [];
    const d = this.dummy;
    const v = new THREE.Vector3();
    for (const pc of pieces(key, templates.get(key))) {
      if (tear && rnd() < 0.16) continue; // a part is simply gone
      d.position.set(pc.x * (1 + tear), pc.y + (rnd() - 0.5) * tear, pc.z * (1 + tear));
      d.rotation.set((rnd() - 0.5) * tear, (rnd() - 0.5) * tear * 0.8, (rnd() - 0.5) * tear);
      d.scale.setScalar(1);
      d.updateMatrix();
      const { position, color, normal } = pc.geo.attributes;
      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i).applyMatrix4(d.matrix);
        pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(normal, i).transformDirection(d.matrix);
        nor.push(v.x, v.y, v.z);
        col.push(color.getX(i), color.getY(i), color.getZ(i));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }

  build(m, size, templates) {
    const rnd = seededRandom(`${m.id}/scenery`);
    const W = size.w * this.k;
    const H = size.h * this.k;
    const hub = m.station ? { x: m.station.x * this.k, z: m.station.y * this.k } : null;

    // Asteroids: a few dense belts and some strays, tinted by the sector's own light
    const sky = sectorSky(m.id);
    this.rockMat.color.setHSL(sky[0] / 360, 0.2, 0.05);
    for (const r of this.rocks) r.list.length = 0;
    const belts = Array.from({ length: 7 }, () => ({ x: rnd() * W, z: rnd() * H, a: rnd() * Math.PI, len: 22 + rnd() * 34, wide: 7 + rnd() * 9 }));
    if (hub) Object.assign(belts[0], { x: hub.x + 34, z: hub.z - 40, a: 0.35, len: 34, wide: 6 });
    for (let i = 0; i < ROCKS; i++) {
      const b = i < ROCKS * 0.8 ? belts[i % belts.length] : null;
      const along = b ? (rnd() - 0.5) * 2 * b.len : 0;
      const across = b ? (rnd() + rnd() - 1) * b.wide : 0;
      const s = 0.2 + rnd() ** 5 * 2.1; // mostly debris, now and then a boulder
      this.rocks[i % 3].list.push({
        x: b ? b.x + Math.cos(b.a) * along - Math.sin(b.a) * across : rnd() * W,
        z: b ? b.z + Math.sin(b.a) * along + Math.cos(b.a) * across : rnd() * H,
        y: -(4 + s * 1.6 + rnd() * 20), s, a: rnd() * 6, b: rnd() * 6, spin: (rnd() - 0.5) * 0.5,
      });
    }

    for (const w of [...this.wrecks, ...this.traffic]) { this.group.remove(w.mesh); w.mesh.geometry.dispose(); }
    this.wrecks = [];
    this.traffic = [];
    this.hub = hub;
    this.models = templates.size;
    const hulks = HULKS.filter((k) => templates.has(k));
    const haulers = HAULERS.filter((k) => templates.has(k));

    for (let i = 0; i < 3 && hulks.length; i++) {
      const mesh = new THREE.Mesh(this._merged(templates, hulks[Math.floor(rnd() * hulks.length)], 0.55, rnd), this.wreckMat);
      const b = belts[i * 2 + 1];
      mesh.position.set(b.x, -11 - rnd() * 5, b.z);
      mesh.rotation.set((rnd() - 0.5) * 0.9, rnd() * 6, (rnd() - 0.5) * 0.9);
      mesh.scale.setScalar(4.2 + rnd() * 2);
      this.group.add(mesh);
      this.wrecks.push({ mesh, spark: rnd() * 3 });
    }

    // Haulers follow lanes between the station, the gates and the sector edge
    const stops = m.portals.map((p) => ({ x: p.x * this.k, z: p.y * this.k }));
    if (hub) stops.unshift(hub);
    while (stops.length < 3) stops.push({ x: rnd() * W, z: rnd() < 0.5 ? -20 : H + 20 });
    const geos = haulers.map((key) => this._merged(templates, key, 0, rnd));
    for (let i = 0; i < 9 && haulers.length; i++) {
      const from = hub && i < 5 ? hub : stops[Math.floor(rnd() * stops.length)];
      const others = stops.filter((s) => s !== from);
      const to = others[Math.floor(rnd() * others.length)];
      const mesh = new THREE.Mesh(geos[i % geos.length], this.hullMat);
      mesh.scale.setScalar(0.62 + rnd() * 0.3);
      this.group.add(mesh);
      const len = Math.hypot(to.x - from.x, to.z - from.z);
      this.traffic.push({ mesh, from, to, len, t: rnd(), dir: rnd() < 0.5 ? 1 : -1, v: 3.2 + rnd() * 2.4, side: 3 + rnd() * 5, y: -6 - rnd() * 4 });
    }
  }

  /** Moves what is close to the camera and writes lamps and exhaust into the shared effect batch. */
  update(dt, now, focus, fx) {
    const d = this.dummy;
    const near = (x, z) => Math.abs(x - focus.x) < NEAR && Math.abs(z - focus.z) < NEAR * 0.8;
    for (const r of this.rocks) {
      let n = 0;
      for (const o of r.list) {
        if (!near(o.x, o.z)) continue;
        d.position.set(o.x, o.y, o.z);
        d.rotation.set(o.a + now * o.spin, o.b + now * o.spin * 0.7, 0);
        d.scale.setScalar(o.s);
        d.updateMatrix();
        r.mesh.setMatrixAt(n++, d.matrix);
      }
      r.mesh.count = n;
      r.mesh.instanceMatrix.needsUpdate = true;
    }
    const k = this.k;
    for (const w of this.wrecks) {
      const p = w.mesh.position;
      w.mesh.visible = near(p.x, p.z);
      if (!w.mesh.visible) continue;
      w.mesh.rotation.y += dt * 0.012;
      // A short circuit now and then
      const f = Math.sin(now * 0.7 + w.spark * 9);
      if (f > 0.86) fx.dot((p.x + Math.sin(w.spark) * 2) / k, (p.z + Math.cos(w.spark) * 2) / k, 34 + Math.random() * 40, [1, 0.62, 0.3], Math.random() * 0.8, p.y + 2);
    }
    for (const c of this.traffic) {
      c.t += (c.dir * c.v * dt) / c.len;
      if (c.t > 1 || c.t < 0) { c.dir = -c.dir; c.t = Math.max(0, Math.min(1, c.t)); }
      const dx = (c.to.x - c.from.x) / c.len;
      const dz = (c.to.z - c.from.z) / c.len;
      // Opposite directions keep to opposite sides of the lane
      const x = c.from.x + dx * c.t * c.len - dz * c.side * c.dir;
      const z = c.from.z + dz * c.t * c.len + dx * c.side * c.dir;
      const fade = Math.min(1, c.t * c.len / 7, (1 - c.t) * c.len / 7); // comes and goes at the gates
      const show = near(x, z) && fade > 0.02;
      c.mesh.visible = show;
      if (!show) continue;
      const ang = Math.atan2(dz * c.dir, dx * c.dir);
      c.mesh.position.set(x, c.y, z);
      c.mesh.rotation.set(0, -ang - Math.PI / 2, 0);
      if (!c.base) c.base = c.mesh.scale.x;
      c.mesh.scale.setScalar(c.base * fade);
      const bx = (x - Math.cos(ang) * 1.3 * c.base) / k;
      const bz = (z - Math.sin(ang) * 1.3 * c.base) / k;
      fx.beam(bx - Math.cos(ang) * 95, bz - Math.sin(ang) * 95, bx, bz, 2, 9, [0.45, 0.75, 1], 0, 0.55 * fade, c.y);
      fx.dot(bx, bz, 15, [0.6, 0.85, 1], 0.7 * fade, c.y);
      if ((now * 1.3 + c.side) % 1 < 0.16) fx.dot(x / k, z / k, 15, c.dir > 0 ? [1, 0.25, 0.2] : [0.3, 1, 0.45], 0.9, c.y + 0.8);
    }
  }
}
