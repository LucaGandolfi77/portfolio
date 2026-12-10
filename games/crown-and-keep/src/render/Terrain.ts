import * as THREE from 'three';
import { GRID_SIZE, TILE_SIZE, WORLD_SIZE } from '../core/config';
import type { SkirmishMap } from '../core/types';
import { clamp } from '../core/math';
import { createFogTexture, createTerrainMaterial, type TerrainUniforms } from './materials';

const GRASS = new THREE.Color(0x5d8a4b).convertSRGBToLinear();
const GRASS_LIGHT = new THREE.Color(0x7fa45f).convertSRGBToLinear();
const GRASS_DRY = new THREE.Color(0x979b5b).convertSRGBToLinear();
const DIRT = new THREE.Color(0x9b825b).convertSRGBToLinear();
const DIRT_DARK = new THREE.Color(0x7c674c).convertSRGBToLinear();
const FOREST_FLOOR = new THREE.Color(0x4b6a3f).convertSRGBToLinear();
const ROCK = new THREE.Color(0x5b564a).convertSRGBToLinear();

function hash(x: number, z: number, seed: number): number {
  let h = seed ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

export class Terrain {
  readonly mesh: THREE.Mesh;
  readonly uniforms: TerrainUniforms;
  private readonly map: SkirmishMap;
  private readonly fogData: Uint8Array;
  private readonly fogTexture: THREE.DataTexture;
  private lastFogVersion = -1;
  private readonly heights: Float32Array;

  constructor(map: SkirmishMap, scene: THREE.Scene) {
    this.map = map;
    const fog = createFogTexture(GRID_SIZE);
    this.fogData = fog.data;
    this.fogTexture = fog.texture;
    this.heights = map.heights;
    const { material, uniforms } = createTerrainMaterial(this.fogTexture, WORLD_SIZE);
    this.uniforms = uniforms;
    const geometry = this.buildGeometry();
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.receiveShadow = false;
    this.mesh.castShadow = false;
    this.mesh.name = 'terrain';
    scene.add(this.mesh);
  }

  private heightAtTile(tx: number, tz: number): number {
    const x = clamp(tx, 0, GRID_SIZE - 1);
    const z = clamp(tz, 0, GRID_SIZE - 1);
    return this.heights[z * GRID_SIZE + x] ?? 0;
  }

  heightAtWorld(x: number, z: number): number {
    const tx = (x + WORLD_SIZE / 2) / TILE_SIZE;
    const tz = (z + WORLD_SIZE / 2) / TILE_SIZE;
    const x0 = Math.floor(tx);
    const z0 = Math.floor(tz);
    const fx = tx - x0;
    const fz = tz - z0;
    const h00 = this.heightAtTile(x0, z0);
    const h10 = this.heightAtTile(x0 + 1, z0);
    const h01 = this.heightAtTile(x0, z0 + 1);
    const h11 = this.heightAtTile(x0 + 1, z0 + 1);
    return h00 * (1 - fx) * (1 - fz) + h10 * fx * (1 - fz) + h01 * (1 - fx) * fz + h11 * fx * fz;
  }

  heightAtTileCenter(tx: number, tz: number): number {
    return this.heightAtWorld(tx * TILE_SIZE - WORLD_SIZE / 2 + TILE_SIZE / 2, tz * TILE_SIZE - WORLD_SIZE / 2 + TILE_SIZE / 2);
  }

  private buildGeometry(): THREE.BufferGeometry {
    const segments = GRID_SIZE;
    const line = segments + 1;
    const positions: number[] = [];
    const colors: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const seed = this.map.seed;
    const half = WORLD_SIZE / 2;

    for (let z = 0; z <= segments; z++) {
      for (let x = 0; x <= segments; x++) {
        const tx = clamp(x, 0, segments - 1);
        const tz = clamp(z, 0, segments - 1);
        let height = 0;
        let weight = 0;
        for (const [ox, oz] of [
          [tx - 1, tz - 1],
          [tx, tz - 1],
          [tx - 1, tz],
          [tx, tz],
        ]) {
          if (ox < 0 || oz < 0 || ox >= segments || oz >= segments) continue;
          height += this.heightAtTile(ox, oz);
          weight++;
        }
        height = weight > 0 ? height / weight : 0;
        const sceneX = x * TILE_SIZE - half;
        const sceneZ = z * TILE_SIZE - half;
        positions.push(sceneX, height, sceneZ);
        uvs.push(x / segments, z / segments);
        const terrain = this.map.terrain[tz * segments + tx] ?? 0;
        const noise = hash(x, z, seed) * 0.22 + hash(Math.floor(x / 4), Math.floor(z / 4), seed + 99) * 0.18;
        let base = GRASS.clone().lerp(GRASS_LIGHT, noise);
        if (terrain === 1) base.lerp(GRASS_DRY, 0.6);
        else if (terrain === 2) base = DIRT.clone().lerp(DIRT_DARK, noise * 0.8);
        const nearTrees = hash(Math.floor(x / 3), Math.floor(z / 3), seed + 33);
        if (nearTrees > 0.78 && terrain === 0) base.lerp(FOREST_FLOOR, 0.3);
        const edge = Math.min(x, z, segments - x, segments - z);
        if (edge < 2) base.lerp(ROCK, 0.25);
        colors.push(base.r, base.g, base.b);
      }
    }

    for (let z = 0; z < segments; z++) {
      for (let x = 0; x < segments; x++) {
        const a = z * line + x;
        const b = a + 1;
        const c = a + line;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    // Add a chunky diorama skirt around the island.
    const skirtTop = positions.length / 3;
    const perimeter: Array<[number, number, number, number]> = [];
    for (let x = 0; x < segments; x++) perimeter.push([x, 0, x + 1, 0]);
    for (let z = 0; z < segments; z++) perimeter.push([segments, z, segments, z + 1]);
    for (let x = segments; x > 0; x--) perimeter.push([x, segments, x - 1, segments]);
    for (let z = segments; z > 0; z--) perimeter.push([0, z, 0, z - 1]);
    for (const [ax, az, bx, bz] of perimeter) {
      const axWorld = ax * TILE_SIZE - half;
      const azWorld = az * TILE_SIZE - half;
      const bxWorld = bx * TILE_SIZE - half;
      const bzWorld = bz * TILE_SIZE - half;
      const ay = this.heightAtTile(clamp(ax, 0, segments - 1), clamp(az, 0, segments - 1));
      const by = this.heightAtTile(clamp(bx, 0, segments - 1), clamp(bz, 0, segments - 1));
      const depth = 2.6;
      const index = positions.length / 3;
      positions.push(axWorld, ay, azWorld, bxWorld, by, bzWorld, bxWorld, by - depth, bzWorld, axWorld, ay - depth, azWorld);
      const rock = ROCK.clone().multiplyScalar(0.8 + hash(ax, az, seed) * 0.35);
      for (let i = 0; i < 4; i++) colors.push(rock.r, rock.g, rock.b);
      uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      indices.push(index, index + 1, index + 2, index, index + 2, index + 3);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  }

  updateFog(worldFog: Uint8Array, version: number): boolean {
    if (version === this.lastFogVersion) return false;
    this.lastFogVersion = version;
    for (let i = 0; i < this.fogData.length; i++) {
      const state = worldFog[i] ?? 0;
      this.fogData[i] = state === 2 ? 255 : state === 1 ? 118 : 6;
    }
    this.fogTexture.needsUpdate = true;
    return true;
  }

  fogStateAt(x: number, z: number): number {
    const tx = clamp(Math.floor(x), 0, GRID_SIZE - 1);
    const tz = clamp(Math.floor(z), 0, GRID_SIZE - 1);
    return this.fogData[tz * GRID_SIZE + tx] ?? 0;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.fogTexture.dispose();
    this.mesh.removeFromParent();
  }
}
