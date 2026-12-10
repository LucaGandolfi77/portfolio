import * as THREE from 'three';
import { FogOfWar } from '../engine/FogOfWar';
import { MapData } from '../types/rts';

/**
 * GPU-accelerated low-poly terrain mesh with vertex biome coloration
 * and direct Fog of War DataTexture sampling inside the fragment shader.
 */
export class TerrainRenderer {
  public readonly mesh: THREE.Mesh;
  public readonly fogTexture: THREE.DataTexture;
  private readonly material: THREE.MeshLambertMaterial;

  constructor(map: MapData, fog: FogOfWar) {
    this.fogTexture = new THREE.DataTexture(fog.textureData, fog.width, fog.height, THREE.RGBAFormat);
    this.fogTexture.magFilter = THREE.LinearFilter;
    this.fogTexture.minFilter = THREE.LinearFilter;
    this.fogTexture.wrapS = THREE.ClampToEdgeWrapping;
    this.fogTexture.wrapT = THREE.ClampToEdgeWrapping;
    this.fogTexture.needsUpdate = true;

    const geo = this.buildTerrainGeometry(map);
    this.material = new THREE.MeshLambertMaterial({
      vertexColors: true
    });

    const fogTex = this.fogTexture;
    const mapSize = map.width;

    this.material.onBeforeCompile = (shader) => {
      shader.uniforms.uFogTex = { value: fogTex };
      shader.uniforms.uMapSize = { value: mapSize };

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vWorldPos;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec4 wp = modelMatrix * vec4(transformed, 1.0);
          vWorldPos = wp.xyz;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D uFogTex;
          uniform float uMapSize;
          varying vec3 vWorldPos;`
        )
        .replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>
          vec2 fogUv = clamp(vWorldPos.xz / uMapSize, 0.002, 0.998);
          float fogVal = texture2D(uFogTex, fogUv).r;
          // Subtle tile grid hint for crisp AoE tactical readability
          vec2 tileFrac = fract(vWorldPos.xz);
          float gridLine = smoothstep(0.03, 0.0, min(tileFrac.x, tileFrac.y));
          gl_FragColor.rgb *= (1.0 - gridLine * 0.035);
          // 3-state Fog of War shading: Unexplored (dark), Shrouded (cool dusk), Visible (full sun)
          vec3 shroudTint = gl_FragColor.rgb * vec3(0.42, 0.45, 0.54);
          vec3 lit = mix(shroudTint, gl_FragColor.rgb, smoothstep(0.46, 0.95, fogVal));
          gl_FragColor.rgb = mix(vec3(0.03, 0.035, 0.045), lit, smoothstep(0.05, 0.44, fogVal));`
        );
    };

    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.receiveShadow = true;
    this.mesh.name = 'TerrainMesh';
  }

  public rebuild(map: MapData): void {
    this.mesh.geometry.dispose();
    this.mesh.geometry = this.buildTerrainGeometry(map);
  }

  public syncFog(fog: FogOfWar): void {
    if (fog.dirty) {
      this.fogTexture.needsUpdate = true;
      fog.dirty = false;
    }
  }

  private buildTerrainGeometry(map: MapData): THREE.BufferGeometry {
    const segs = map.width;
    const geo = new THREE.PlaneGeometry(map.width, map.height, segs, segs);
    geo.rotateX(-Math.PI / 2);
    // Shift so tile (0,0) spans [0..1] in X and Z
    geo.translate(map.width / 2, 0, map.height / 2);

    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const color = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const tx = Math.max(0, Math.min(map.width - 1, Math.floor(vx)));
      const tz = Math.max(0, Math.min(map.height - 1, Math.floor(vz)));
      const idx = tz * map.width + tx;

      const h = map.heights[idx];
      pos.setY(i, h);

      const biome = map.biomes[idx];
      const jitter = ((Math.sin(vx * 12.9898 + vz * 78.233) * 43758.5453) % 1) * 0.035;

      if (biome === 1) {
        // Lush meadow green
        color.setRGB(0.32 + jitter, 0.56 + jitter, 0.24 + jitter * 0.5);
      } else if (biome === 2) {
        // Warm packed earth near TC
        color.setRGB(0.56 + jitter, 0.47 + jitter, 0.31 + jitter);
      } else if (biome === 3) {
        // Rocky gold-rich plateau
        color.setRGB(0.49 + jitter, 0.48 + jitter, 0.38 + jitter);
      } else {
        // Classic medieval grassland
        color.setRGB(0.38 + jitter, 0.52 + jitter, 0.23 + jitter * 0.5);
      }

      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.fogTexture.dispose();
  }
}
