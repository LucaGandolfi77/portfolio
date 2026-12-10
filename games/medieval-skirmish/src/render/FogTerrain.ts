import * as THREE from 'three';
import { VISIBILITY } from '../core/constants';
import type { GridMap, Quality } from '../core/types';
import type { ShaderLike } from './TeamColorMaterial';

const TERRAIN_COLORS: readonly number[] = [
  0x6f8f45, // 0 grass
  0x476e34, // 1 dark grass
  0x99794c, // 2 dirt
  0x39657a, // 3 water
];

/** Ground mesh with baked heights/colours and a fog-of-war shader overlay. */
export class FogTerrain {
  readonly mesh: THREE.Mesh;

  private readonly mapSize: number;
  private readonly gridSize: number;
  private readonly tileSize: number;
  private readonly data: Uint8Array;
  private readonly texture: THREE.DataTexture;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.MeshLambertMaterial;
  private shader: ShaderLike | null = null;

  constructor(mapSize: number, grid: GridMap, quality: Quality) {
    this.mapSize = mapSize;
    this.gridSize = grid.size;
    this.tileSize = mapSize / Math.max(1, grid.size);

    const segments = quality === 'low' ? 64 : quality === 'medium' ? 80 : 96;
    this.geometry = new THREE.PlaneGeometry(mapSize, mapSize, segments, segments);
    this.geometry.rotateX(-Math.PI / 2);
    this.geometry.translate(mapSize * 0.5, 0, mapSize * 0.5);

    const position = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    const colors = new Float32Array(position.count * 3);
    const tint = new THREE.Color();
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      const terrain = this.sample(grid.terrain, x, z);
      let height = this.sample(grid.heights, x, z);
      if (terrain === 3) height = Math.min(height, -0.12);
      position.setY(i, height);
      tint.setHex(TERRAIN_COLORS[terrain] ?? TERRAIN_COLORS[0]);
      colors[i * 3] = tint.r;
      colors[i * 3 + 1] = tint.g;
      colors[i * 3 + 2] = tint.b;
    }
    this.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.geometry.computeVertexNormals();

    const texSize = Math.max(2, grid.size);
    this.data = new Uint8Array(texSize * texSize * 4);
    for (let i = 0; i < texSize * texSize; i++) {
      this.data[i * 4] = 0;
      this.data[i * 4 + 1] = 0;
      this.data[i * 4 + 2] = 0;
      this.data[i * 4 + 3] = 255;
    }
    this.texture = new THREE.DataTexture(this.data, texSize, texSize, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.texture.generateMipmaps = false;
    this.texture.needsUpdate = true;

    this.material = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
    this.material.onBeforeCompile = (raw: unknown): void => {
      const shader = raw as ShaderLike;
      shader.uniforms.uFog = { value: this.texture };
      shader.uniforms.uMapSize = { value: this.mapSize };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vFogWorld;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvFogWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform sampler2D uFog;\nuniform float uMapSize;\nvarying vec3 vFogWorld;',
        )
        .replace(
          '#include <color_fragment>',
          [
            '#include <color_fragment>',
            'vec2 fogUv = clamp(vFogWorld.xz / uMapSize, 0.0, 1.0);',
            'float fogValue = texture2D(uFog, fogUv).r;',
            'float dark = 1.0 - smoothstep(0.18, 0.32, fogValue);',
            'float dim = 1.0 - smoothstep(0.52, 0.66, fogValue);',
            'diffuseColor.rgb *= mix(1.0, 0.42, dim) * mix(1.0, 0.045, dark);',
          ].join('\n'),
        );
      this.shader = shader;
    };
    this.material.customProgramCacheKey = (): string => 'medieval-skirmish-fog-v1';

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.receiveShadow = quality === 'high';
    this.mesh.frustumCulled = false;
  }

  private sample(data: Float32Array | Uint8Array, x: number, z: number): number {
    const gx = Math.min(this.gridSize - 1, Math.max(0, Math.floor(x / this.tileSize)));
    const gz = Math.min(this.gridSize - 1, Math.max(0, Math.floor(z / this.tileSize)));
    return data[gz * this.gridSize + gx] ?? 0;
  }

  /** Rebuild fog bytes from the simulation arrays (buffers are reused). */
  update(visible: Uint8Array, explored: Uint8Array): void {
    const count = Math.min(this.data.length / 4, this.gridSize * this.gridSize);
    for (let i = 0; i < count; i++) {
      let byte = 0;
      if (i < explored.length && explored[i]) {
        const vis = i < visible.length ? visible[i] : VISIBILITY.HIDDEN;
        byte = vis >= VISIBILITY.VISIBLE ? 255 : vis >= VISIBILITY.SHROUDED ? 128 : 0;
      }
      const o = i * 4;
      this.data[o] = byte;
      this.data[o + 1] = byte;
      this.data[o + 2] = byte;
      this.data[o + 3] = 255;
    }
    this.texture.needsUpdate = true;
    // Also refresh the uniform in case the material was recompiled.
    if (this.shader && this.shader.uniforms.uFog) this.shader.uniforms.uFog.value = this.texture;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  }
}
