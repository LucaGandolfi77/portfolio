/** The land: meadow, worn earth, rock faces, banks and water, all from one mesh and one small noise texture. */
import {
  BufferAttribute, BufferGeometry, DataTexture, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, RepeatWrapping, RGBAFormat, ShaderMaterial, Sphere, UnsignedByteType, Vector3,
} from 'three';
import { GRID_SIZE, TILE_SIZE } from '../../core/config';
import { WATER_LEVEL, groundHeight } from '../../core/map';
import { clamp } from '../../core/math';
import type { SkirmishMap } from '../../core/types';
import { COMMON, KEEP_GLOW, LIGHT, globals } from './shading';

const CHUNK = 8;
const NOISE = 256;

/** Tileable value noise: R broad patches, G fine grain, B blades, A stones. */
function noiseTexture(): DataTexture {
  const lattice = (period: number, seed: number) => {
    const grid = new Float32Array(period * period);
    let s = seed * 7919 + 13;
    for (let i = 0; i < grid.length; i++) {
      s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
      grid[i] = (s >> 8) / 0x7fffff;
    }
    return (x: number, y: number) => {
      const fx = (x / NOISE) * period;
      const fy = (y / NOISE) * period;
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      let u = fx - x0;
      let v = fy - y0;
      u = u * u * (3 - 2 * u);
      v = v * v * (3 - 2 * v);
      const at = (a: number, b: number) => grid[((b + period) % period) * period + ((a + period) % period)]!;
      const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * u;
      const low = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * u;
      return top + (low - top) * v;
    };
  };
  const broad = [4, 8, 16, 32].map((p, i) => lattice(p, i + 1));
  const fine = [32, 64, 128].map((p, i) => lattice(p, i + 11));
  const long = lattice(128, 21);
  const cells: [number, number][] = [];
  const C = 14;
  const jitter = lattice(C * 2, 31);
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) cells.push([((x + 0.2 + 0.6 * jitter(x * 9.1, y * 9.1)) / C) * NOISE, ((y + 0.2 + 0.6 * jitter(y * 17.3 + 5, x * 13.7)) / C) * NOISE]);
  const data = new Uint8Array(NOISE * NOISE * 4);
  for (let y = 0; y < NOISE; y++)
    for (let x = 0; x < NOISE; x++) {
      const o = (y * NOISE + x) * 4;
      data[o] = 255 * (broad[0]!(x, y) * 0.45 + broad[1]!(x, y) * 0.28 + broad[2]!(x, y) * 0.17 + broad[3]!(x, y) * 0.1);
      data[o + 1] = 255 * (fine[0]!(x, y) * 0.4 + fine[1]!(x, y) * 0.35 + fine[2]!(x, y) * 0.25);
      data[o + 2] = 255 * long(x * 1, (y * 0.25) % NOISE);
      let a = 1e9;
      let b = 1e9;
      const cx = Math.floor((x / NOISE) * C);
      const cy = Math.floor((y / NOISE) * C);
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const cell = cells[((cy + j + C) % C) * C + ((cx + i + C) % C)]!;
          let dx = Math.abs(cell[0] - x);
          let dy = Math.abs(cell[1] - y);
          dx = Math.min(dx, NOISE - dx);
          dy = Math.min(dy, NOISE - dy);
          const d = Math.hypot(dx, dy);
          if (d < a) {
            b = a;
            a = d;
          } else if (d < b) b = d;
        }
      data[o + 3] = 255 * clamp((b - a) / 9, 0, 1);
    }
  const texture = new DataTexture(data, NOISE, NOISE, RGBAFormat, UnsignedByteType);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

const GROUND_VERT = `${COMMON}
attribute vec4 aMix;
varying vec3 vP;
varying vec3 vN;
varying vec4 vMix;
void main() {
  vP = position;
  vN = normal;
  vMix = aMix;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;

const GROUND_FRAG = `${COMMON}${LIGHT}
uniform sampler2D uNoise;
uniform sampler2D uWear;
varying vec3 vP;
varying vec3 vN;
varying vec4 vMix;
void main() {
  vec4 far = texture(uNoise, vP.xz * 0.021);
  vec4 mid = texture(uNoise, vP.xz * 0.093 + 0.37);
  vec4 near = texture(uNoise, vP.xz * 0.41);
  vec3 N = normalize(vN);
  float lush = clamp(vMix.w * 0.8 + (far.r - 0.5) * 1.4, 0.0, 1.0);
  vec3 dry = toLin(vec3(0.50, 0.53, 0.30)), fresh = toLin(vec3(0.33, 0.45, 0.23));
  vec3 grass = mix(dry, fresh, lush) * (0.66 + 0.68 * mix(mid.g, near.g, 0.55));
  grass = mix(grass, grass * vec3(1.16, 1.06, 0.88), smoothstep(0.55, 0.80, mid.r));
  // clover in broad patches, tired grass between them, and flowers that vanish into the green from far away
  float clover = smoothstep(0.56, 0.70, mid.g * 0.6 + far.g * 0.5) * lush;
  grass = mix(grass, toLin(vec3(0.24, 0.40, 0.20)) * (0.7 + 0.6 * near.g), clover * 0.55);
  grass = mix(grass, toLin(vec3(0.60, 0.56, 0.33)) * (0.7 + 0.55 * near.b), smoothstep(0.60, 0.74, far.b * 0.35 + mid.b * 0.25 + (1.0 - lush) * 0.42) * 0.6);
  if (uAir.w > 0.5) {
    vec4 tiny = texture(uNoise, vP.xz * 0.77 + 0.13);
    float bloom = smoothstep(0.70, 0.76, tiny.g) * smoothstep(0.46, 0.58, far.r * 0.5 + mid.r * 0.5) * (1.0 - uAir.y);
    vec3 petal = mix(vec3(0.86, 0.82, 0.70), mix(vec3(0.80, 0.58, 0.12), vec3(0.56, 0.30, 0.56), step(0.5, mid.b)), step(0.5, far.g));
    grass = mix(grass * (0.90 + 0.22 * tiny.b), petal, bloom * 0.75);
  }
  vec2 wear = texture(uWear, vP.xz / uWorldSize).rg;
  float dirt = smoothstep(0.36, 0.60, max(vMix.x, wear.r) + (mid.g - 0.5) * 0.55 + (near.g - 0.5) * 0.35);
  vec3 soil = mix(toLin(vec3(0.44, 0.34, 0.23)), toLin(vec3(0.60, 0.49, 0.34)), near.g * 0.6 + mid.r * 0.5);
  soil *= 0.90 + 0.18 * smoothstep(0.35, 0.7, near.b);
  soil *= 0.92 + 0.12 * smoothstep(0.0, 0.3, mid.a);
  float rock = smoothstep(0.35, 0.62, vMix.y + (mid.g - 0.5) * 0.5);
  vec2 face = abs(N.x) > abs(N.z) ? vP.zy : vP.xy;
  vec4 crag = texture(uNoise, face * vec2(0.16, 0.10));
  vec3 stone = toLin(vec3(0.56, 0.52, 0.46)) * (0.55 + 0.7 * crag.g) * (0.72 + 0.34 * smoothstep(0.05, 0.4, crag.a));
  stone *= 0.9 + 0.16 * sin(vP.y * 7.0 + crag.r * 9.0);
  float sand = smoothstep(0.30, 0.62, vMix.z + (mid.g - 0.5) * 0.4);
  vec3 bank = toLin(vec3(0.68, 0.59, 0.43)) * (0.75 + 0.45 * near.g);
  float under = smoothstep(-0.30, -0.75, vP.y);
  // pebbles in the trodden earth; longer, darker grass along its edge
  soil = mix(soil, toLin(vec3(0.66, 0.62, 0.55)) * (0.8 + 0.4 * mid.g), smoothstep(0.62, 0.86, near.a) * smoothstep(0.52, 0.66, mid.g) * 0.55);
  grass *= 1.0 - 0.30 * smoothstep(0.02, 0.30, dirt);
  vec3 c = mix(grass, soil, dirt);
  c = mix(c, bank, sand * (1.0 - 0.5 * dirt));
  c = mix(c, stone, rock);
  c *= 1.0 - 0.5 * under;
  c *= 1.0 - 0.30 * smoothstep(-0.18, -0.40, vP.y) * (1.0 - under);
  float flatness = smoothstep(0.93, 0.99, vN.y);
  float puddle = uAir.x * flatness * smoothstep(0.60, 0.76, far.g * 0.40 + mid.r * 0.40 + dirt * 0.14 + (near.g - 0.5) * 0.05) * (1.0 - rock) * (1.0 - under);
  c *= 1.0 - 0.34 * uAir.x * (1.0 - under);
  float drift = uAir.y * smoothstep(0.62, 0.90, vN.y + (mid.g - 0.5) * 0.25) * smoothstep(-0.32, -0.12, vP.y);
  drift *= 1.0 - 0.72 * smoothstep(0.25, 0.75, wear.r + dirt * 0.35 + (near.g - 0.5) * 0.5);
  c = mix(c, vec3(0.66, 0.71, 0.79) * (0.90 + 0.16 * near.g), drift * (0.80 + 0.20 * mid.r));
  N = normalize(N + vec3(near.g - 0.5, 0.0, near.b - 0.5) * 0.35 * (1.0 - rock));
  float cloud = mix(0.80, 1.0, smoothstep(0.36, 0.56, texture(uNoise, vP.xz * 0.0062 + uTime * vec2(0.0021, 0.0013)).r));
  float edge = smoothstep(0.0, 14.0, min(min(vP.x, uWorldSize - vP.x), min(vP.z, uWorldSize - vP.z)) + 14.0);
  vec3 lit = surface(c, 0.0, N, vP, 1.0 - 0.22 * wear.g, sunLight(vP, normalize(vN)) * cloud, mix(0.95, 0.62, uAir.x));
  if (puddle > 0.0) {
    vec3 up = normalize(vec3(0.10 * sin(uTime * 5.0 + near.r * 60.0 + vP.x * 7.0), 1.0, 0.10 * cos(uTime * 4.3 + near.a * 50.0 + vP.z * 7.0)));
    vec3 V = normalize(uCam - vP);
    float glint = pow(max(dot(up, normalize(V + uSun)), 0.0), 60.0);
    lit = mix(lit, uSky * (0.34 + 0.55 * pow(1.0 - max(dot(up, V), 0.0), 3.0)) + uSunCol * glint * 0.4, puddle * 0.66);
  }
  vec2 f = fow(vP);
  vec3 seen = finish(lit * edge, vP, f);
  gl_FragColor = vec4(seen, glowing());
}`;

const WATER_VERT = `${COMMON}
attribute float aDepth;
varying vec3 vP;
varying float vDepth;
void main() {
  vP = position;
  vDepth = aDepth;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;

const WATER_FRAG = `${COMMON}${LIGHT}
uniform sampler2D uNoise;
varying vec3 vP;
varying float vDepth;
void main() {
  vec4 a = texture(uNoise, vP.xz * 0.060 + uTime * vec2(0.012, 0.007));
  vec4 b = texture(uNoise, vP.xz * 0.093 - uTime * vec2(0.009, 0.014) + 0.4);
  vec3 N = normalize(vec3((a.g + b.r - 1.0) * 0.55, 1.0, (a.r + b.g - 1.0) * 0.55));
  vec3 V = normalize(uCam - vP);
  float sh = sunLight(vP, vec3(0.0, 1.0, 0.0));
  float deep = smoothstep(0.02, 0.62, vDepth);
  vec3 c = mix(toLin(vec3(0.36, 0.55, 0.50)), toLin(vec3(0.10, 0.27, 0.33)), deep);
  c *= uSunCol * (0.45 + 0.35 * sh) + uSky * 0.7;
  float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
  c = mix(c, surround(reflect(-V, N), 0.12), 0.12 + fres * 0.7);
  float glint = pow(max(dot(N, normalize(V + uSun)), 0.0), 140.0) * sh;
  c += uSunCol * glint * 1.6;
  float lap = sin(vDepth * 34.0 - uTime * 1.6 + a.r * 6.0) * 0.5 + 0.5;
  float foam = (1.0 - smoothstep(0.02, 0.17, vDepth)) * smoothstep(0.35, 0.75, lap * 0.6 + b.g * 0.55);
  c = mix(c, vec3(0.80, 0.86, 0.84), foam * 0.8);
  float alpha = max(smoothstep(-0.02, 0.05, vDepth) * mix(0.42, 0.93, deep), foam * 0.8 * step(0.0, vDepth));
  gl_FragColor = vec4(finish(c, vP, fow(vP)), alpha);
}`;

export class Ground {
  readonly group = new Group();
  readonly noise = noiseTexture();
  private size = GRID_SIZE;
  private wearData = new Uint8Array(GRID_SIZE * GRID_SIZE * 16);
  private wear = new DataTexture(this.wearData, GRID_SIZE * 2, GRID_SIZE * 2, RGBAFormat, UnsignedByteType);
  private wearLevel = new Float32Array(GRID_SIZE * GRID_SIZE * 4);
  private readonly worn: { value: DataTexture };
  private readonly material: ShaderMaterial;
  private readonly waterMaterial: ShaderMaterial;
  private chunks = new Map<number, Mesh>();
  private map!: SkirmishMap;
  private steps = 2;

  constructor() {
    this.wear.magFilter = this.wear.minFilter = LinearFilter;
    const uniforms = { ...globals, uNoise: { value: this.noise }, uWear: (this.worn = { value: this.wear }) };
    this.material = new ShaderMaterial({ vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, uniforms });
    this.waterMaterial = new ShaderMaterial({ vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, uniforms, transparent: true, depthWrite: false, ...KEEP_GLOW });
  }

  get textureBytes(): number {
    return NOISE * NOISE * 4 * (4 / 3) + this.wearData.length;
  }

  setMap(map: SkirmishMap): void {
    this.clear();
    this.map = map;
    if (map.size !== this.size) {
      this.size = map.size;
      this.wear.dispose();
      this.wearData = new Uint8Array(this.size * this.size * 16);
      this.wearLevel = new Float32Array(this.size * this.size * 4);
      this.wear = new DataTexture(this.wearData, this.size * 2, this.size * 2, RGBAFormat, UnsignedByteType);
      this.wear.magFilter = this.wear.minFilter = LinearFilter;
      this.worn.value = this.wear;
    }
    this.steps = map.type === 'highland' ? 3 : 2;
    this.wearLevel.fill(0);
    this.wear.needsUpdate = true;
    for (let cz = -1; cz <= this.size / CHUNK; cz++) for (let cx = -1; cx <= this.size / CHUNK; cx++) this.buildChunk(cx, cz);
    this.buildWater();
  }

  /** Metres above zero at a point in world units. */
  height(x: number, z: number): number {
    return groundHeight(this.map, x / TILE_SIZE, z / TILE_SIZE);
  }

  private terrainAt(x: number, z: number): number {
    return this.map.terrain[clamp(Math.floor(z), 0, this.size - 1) * this.size + clamp(Math.floor(x), 0, this.size - 1)]!;
  }

  /** Smooth share of tiles of some kinds around a point. */
  private share(x: number, z: number, kinds: number): number {
    const fx = x - 0.5;
    const fz = z - 0.5;
    const x0 = Math.floor(fx);
    const z0 = Math.floor(fz);
    const u = fx - x0;
    const v = fz - z0;
    const at = (a: number, b: number) => (kinds >> this.terrainAt(a + 0.5, b + 0.5)) & 1;
    return (at(x0, z0) * (1 - u) + at(x0 + 1, z0) * u) * (1 - v) + (at(x0, z0 + 1) * (1 - u) + at(x0 + 1, z0 + 1) * u) * v;
  }

  private buildChunk(cx: number, cz: number): void {
    const n = CHUNK * this.steps;
    const side = n + 1;
    const position = new Float32Array(side * side * 3);
    const normal = new Float32Array(side * side * 3);
    const mix = new Uint8Array(side * side * 4);
    let low = 1e9;
    let high = -1e9;
    for (let j = 0; j < side; j++)
      for (let i = 0; i < side; i++) {
        const k = j * side + i;
        const tx = cx * CHUNK + i / this.steps;
        const tz = cz * CHUNK + j / this.steps;
        const y = groundHeight(this.map, tx, tz);
        const e = 0.22;
        const dx = groundHeight(this.map, tx + e, tz) - groundHeight(this.map, tx - e, tz);
        const dz = groundHeight(this.map, tx, tz + e) - groundHeight(this.map, tx, tz - e);
        const w = e * 2 * TILE_SIZE;
        const l = Math.hypot(dx, w, dz);
        position.set([tx * TILE_SIZE, y, tz * TILE_SIZE], k * 3);
        normal.set([-dx / l, w / l, -dz / l], k * 3);
        low = Math.min(low, y);
        high = Math.max(high, y);
        const slope = 1 - w / l;
        mix[k * 4] = 255 * Math.min(1, this.share(tx, tz, 1 << 2) + this.share(tx, tz, 1 << 6) * 0.75);
        mix[k * 4 + 1] = 255 * clamp(slope * 3.2 - 0.25, 0, 1);
        mix[k * 4 + 2] = 255 * clamp(this.share(tx, tz, (1 << 3) | (1 << 4)) * 1.7 + (y < WATER_LEVEL + 0.16 ? 0.5 : 0), 0, 1);
        mix[k * 4 + 3] = 255 * this.share(tx, tz, 1 << 1);
      }
    const index = new Uint16Array(n * n * 6);
    for (let j = 0, o = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const a = j * side + i;
        const b = a + 1;
        const c = a + side;
        const d = c + 1;
        // Split along the flatter diagonal so that cliffs keep a clean edge.
        const y = (v: number) => position[v * 3 + 1]!;
        if (Math.abs(y(a) - y(d)) <= Math.abs(y(b) - y(c))) index.set([a, c, d, a, d, b], o);
        else index.set([a, c, b, b, c, d], o);
        o += 6;
      }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(position, 3));
    geometry.setAttribute('normal', new BufferAttribute(normal, 3));
    geometry.setAttribute('aMix', new BufferAttribute(mix, 4, true));
    geometry.setIndex(new BufferAttribute(index, 1));
    const size = CHUNK * TILE_SIZE;
    geometry.boundingSphere = new Sphere(new Vector3((cx + 0.5) * size, (low + high) / 2, (cz + 0.5) * size), Math.hypot(size * 0.708, (high - low) / 2 + 0.1));
    const key = (cz + 1) * 100 + cx + 1;
    const old = this.chunks.get(key);
    if (old) {
      old.geometry.dispose();
      old.geometry = geometry;
      return;
    }
    const mesh = new Mesh(geometry, this.material);
    this.chunks.set(key, mesh);
    this.group.add(mesh);
  }

  /** Rebuilds the pieces of land around tiles that were levelled. */
  refresh(tiles: number[]): void {
    const seen = new Set<number>();
    for (const tile of tiles) {
      const tx = tile % this.size;
      const tz = Math.floor(tile / this.size);
      for (const x of [tx - 1, tx + 2]) for (const z of [tz - 1, tz + 2]) seen.add((Math.floor(z / CHUNK) + 1) * 100 + Math.floor(x / CHUNK) + 1);
    }
    for (const key of seen) this.buildChunk((key % 100) - 1, Math.floor(key / 100) - 1);
  }

  private buildWater(): void {
    const wet = (x: number, z: number) => {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((0b11000 >> this.terrainAt(x + dx + 0.5, z + dz + 0.5)) & 1) return true;
      return false;
    };
    const position: number[] = [];
    const depth: number[] = [];
    const index: number[] = [];
    const vertices = new Map<number, number>();
    const vertex = (i: number, j: number) => {
      const key = j * 1000 + i;
      let id = vertices.get(key);
      if (id === undefined) {
        id = depth.length;
        vertices.set(key, id);
        position.push((i / 2) * TILE_SIZE, WATER_LEVEL, (j / 2) * TILE_SIZE);
        depth.push(WATER_LEVEL - groundHeight(this.map, i / 2, j / 2));
      }
      return id;
    };
    for (let z = 0; z < this.size; z++)
      for (let x = 0; x < this.size; x++) {
        if (!wet(x, z)) continue;
        for (let j = 0; j < 2; j++)
          for (let i = 0; i < 2; i++) {
            const a = vertex(x * 2 + i, z * 2 + j);
            const b = vertex(x * 2 + i + 1, z * 2 + j);
            const c = vertex(x * 2 + i, z * 2 + j + 1);
            const d = vertex(x * 2 + i + 1, z * 2 + j + 1);
            index.push(a, c, b, b, c, d);
          }
      }
    if (!index.length) return;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    geometry.setAttribute('aDepth', new BufferAttribute(new Float32Array(depth), 1));
    geometry.setIndex(index);
    const mesh = new Mesh(geometry, this.waterMaterial);
    mesh.renderOrder = 2;
    this.group.add(mesh);
  }

  /** Feet and wheels wear the grass away; it grows back slowly. */
  tread(x: number, z: number, amount: number): void {
    const n = this.size * 2;
    const i = clamp(Math.floor(z), 0, n - 1) * n + clamp(Math.floor(x), 0, n - 1);
    this.wearLevel[i] = Math.min(0.72, this.wearLevel[i]! + amount);
  }

  /** `yards`: x, z, half size of the trodden ground around buildings (world units). */
  updateWear(yards: Array<[number, number, number]>, dt: number): void {
    const n = this.size * 2;
    const keep = 1 - dt * 0.004;
    for (let i = 0; i < n * n; i++) {
      this.wearLevel[i]! *= keep;
      this.wearData[i * 4] = this.wearLevel[i]! * 255;
      this.wearData[i * 4 + 1] = 0;
    }
    for (const [x, z, half] of yards) {
      const r = half + 1.6;
      for (let j = Math.max(0, Math.floor(z - r)); j < Math.min(n, z + r); j++)
        for (let i = Math.max(0, Math.floor(x - r)); i < Math.min(n, x + r); i++) {
          const d = Math.max(Math.abs(i + 0.5 - x), Math.abs(j + 0.5 - z)) - half;
          const o = (j * n + i) * 4;
          this.wearData[o] = Math.max(this.wearData[o]!, 255 * clamp(0.75 - d * 0.32, 0, 0.75));
          this.wearData[o + 1] = Math.max(this.wearData[o + 1]!, 255 * clamp(1 - Math.max(0, d) * 0.9, 0, 1));
        }
    }
    this.wear.needsUpdate = true;
  }

  private clear(): void {
    for (const child of this.group.children) (child as Mesh).geometry.dispose();
    this.group.clear();
    this.chunks.clear();
  }

  dispose(): void {
    this.clear();
    this.material.dispose();
    this.waterMaterial.dispose();
    this.noise.dispose();
    this.wear.dispose();
  }
}
