/**
 * Breaks any ship or creature model into solid pieces, for wrecks and for destroyed units.
 * Pieces are cut once per model and then shared.
 */
import * as THREE from '../../_vendor/three.module.js';

const cache = new Map();
const V = new THREE.Vector3();

/** Pieces of a model: [{ geo, x, y, z, r }], centred on themselves, colours baked into the vertices. */
export function pieces(key, template, count = 6) {
  if (cache.has(key)) return cache.get(key);
  const root = template.scene;
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const bins = Array.from({ length: count }, () => ({ pos: [], col: [] }));
  const tris = [];
  let reach = 0.1;
  root.traverse((o) => {
    if (!o.isMesh || /^Thruster/.test(o.name)) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    const p = g.attributes.position;
    const m = inv.clone().multiply(o.matrixWorld);
    const c = o.material.color || new THREE.Color(0x888888);
    for (let i = 0; i + 2 < p.count; i += 3) {
      const t = [];
      for (let k = 0; k < 3; k++) { V.fromBufferAttribute(p, i + k).applyMatrix4(m); t.push(V.x, V.y, V.z); }
      const cx = (t[0] + t[3] + t[6]) / 3;
      const cz = (t[2] + t[5] + t[8]) / 3;
      reach = Math.max(reach, Math.hypot(cx, cz));
      tris.push([t, cx, cz, c]);
    }
  });
  for (const [t, cx, cz, c] of tris) {
    // One piece from the core, the others are uneven wedges around it
    const jag = Math.sin(cx * 9.1 + cz * 5.3) * 0.22;
    const turn = ((Math.atan2(cz, cx) + jag) / (Math.PI * 2) + 1) % 1;
    const bin = Math.hypot(cx, cz) < reach * (0.24 + jag * 0.3) ? 0 : 1 + Math.floor(turn * (count - 1)) % (count - 1);
    bins[bin].pos.push(...t);
    for (let k = 0; k < 3; k++) bins[bin].col.push(c.r, c.g, c.b);
  }
  const out = [];
  for (const b of bins) {
    if (b.pos.length < 27) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    geo.computeBoundingBox();
    const mid = geo.boundingBox.getCenter(new THREE.Vector3());
    geo.translate(-mid.x, -mid.y, -mid.z);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    out.push({ geo, x: mid.x, y: mid.y, z: mid.z, r: geo.boundingSphere.radius });
  }
  cache.set(key, out);
  return out;
}

const MAX_PIECES = 42;
const SHARDS = 90;

/** Flying remains of destroyed units: a fixed pool, so a big battle never allocates. */
export class Remains {
  constructor(scene, scale) {
    this.k = scale;
    this.hot = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.6, side: THREE.DoubleSide, emissive: 0xff5a1a, emissiveIntensity: 0.25 });
    this.cold = this.hot.clone();
    this.cold.emissiveIntensity = 0;
    this.pool = [];
    for (let i = 0; i < MAX_PIECES; i++) {
      const mesh = new THREE.Mesh(undefined, this.hot);
      mesh.visible = false;
      scene.add(mesh);
      this.pool.push({ mesh, life: 0, max: 1, v: new THREE.Vector3(), spin: new THREE.Vector3(), scale: 1, trail: 0 });
    }
    this.next = 0;
    // Small plates that fly off when a hull is hit
    this.shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.16), new THREE.MeshStandardMaterial({ metalness: 0.5, roughness: 0.5 }), SHARDS);
    this.shards.frustumCulled = false;
    this.shards.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sh = Array.from({ length: SHARDS }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, s: 1 }));
    this.shNext = 0;
    for (let i = 0; i < SHARDS; i++) this.shards.setColorAt(i, new THREE.Color(0x888888));
    this.shards.count = 0;
    scene.add(this.shards);
    this.dummy = new THREE.Object3D();
    this.colour = new THREE.Color();
  }

  /** Splits a unit where it stood, with its heading, speed and size. */
  burst(key, template, obj, vx, vy, power = 1) {
    obj.updateMatrixWorld(true);
    for (const pc of pieces(key, template)) {
      const p = this.pool[this.next];
      this.next = (this.next + 1) % MAX_PIECES;
      const m = p.mesh;
      m.geometry = pc.geo;
      m.material = this.hot;
      m.position.set(pc.x, pc.y, pc.z).applyMatrix4(obj.matrixWorld);
      m.quaternion.copy(obj.quaternion);
      p.scale = obj.scale.x;
      m.scale.setScalar(p.scale);
      m.visible = true;
      const out = V.set(m.position.x - obj.position.x, 0, m.position.z - obj.position.z);
      if (out.lengthSq() < 0.01) out.set(Math.random() - 0.5, 0, Math.random() - 0.5);
      out.normalize().multiplyScalar((2.4 + Math.random() * 3.4) * power);
      p.v.set(out.x + vx * this.k * 0.5, (Math.random() - 0.62) * 3, out.z + vy * this.k * 0.5);
      p.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(4.5);
      p.max = p.life = 1.7 + Math.random() * 1.1;
    }
  }

  chips(x, y, ang, color, n) {
    for (let i = 0; i < n; i++) {
      const id = this.shNext;
      this.shNext = (id + 1) % SHARDS;
      const s = this.sh[id];
      const a = ang + (Math.random() - 0.5) * 2;
      const sp = 3 + Math.random() * 6;
      Object.assign(s, { x: x * this.k, y: 0.4, z: y * this.k, vx: Math.cos(a) * sp, vy: Math.random() * 3 - 1, vz: Math.sin(a) * sp, a: Math.random() * 6, s: 0.5 + Math.random() * 1.1 });
      s.max = s.life = 0.6 + Math.random() * 0.6;
      this.shards.setColorAt(id, this.colour.set(color));
      this.shards.instanceColor.needsUpdate = true;
    }
  }

  update(dt, fx) {
    const drag = Math.exp(-0.75 * dt);
    for (const p of this.pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      const m = p.mesh;
      if (p.life <= 0) { m.visible = false; continue; }
      p.v.multiplyScalar(drag);
      m.position.addScaledVector(p.v, dt);
      m.rotation.x += p.spin.x * dt;
      m.rotation.y += p.spin.y * dt;
      m.rotation.z += p.spin.z * dt;
      const t = p.life / p.max;
      if (t < 0.55) m.material = this.cold;
      m.scale.setScalar(p.scale * Math.min(1, t * 3.2));
      p.trail -= dt;
      if (t > 0.4 && p.trail <= 0) {
        p.trail = 0.05;
        fx.burst(m.position.x / this.k, m.position.z / this.k, Math.random() < 0.6 ? 0xff7a2a : 0xffc27a, 1, 26, 5, 0.5);
      }
    }
    let top = 0;
    for (let i = 0; i < SHARDS; i++) {
      const s = this.sh[i];
      if (s.life > 0) {
        s.life -= dt;
        s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.a += dt * 11;
        top = i + 1;
      }
      this.dummy.position.set(s.x, s.y, s.z);
      this.dummy.rotation.set(s.a, s.a * 0.7, 0);
      this.dummy.scale.setScalar(s.life > 0 ? s.s * Math.min(1, (s.life / s.max) * 2) : 0);
      this.dummy.updateMatrix();
      this.shards.setMatrixAt(i, this.dummy.matrix);
    }
    this.shards.count = top;
    if (top) this.shards.instanceMatrix.needsUpdate = true;
  }

  clear() {
    for (const p of this.pool) { p.life = 0; p.mesh.visible = false; }
    for (const s of this.sh) s.life = 0;
  }
}
