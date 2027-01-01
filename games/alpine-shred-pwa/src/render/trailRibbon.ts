import * as THREE from 'three';
import { GearType } from '../types';

const MAX_POINTS = 150;

interface TrailRibbon {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  positions: Float32Array;
  colors: Float32Array;
  head: number;
  count: number;
  lastX: number;
  lastY: number;
  lastZ: number;
  hasLast: boolean;
}

/**
 * Dynamic Carved Snow Trail Ribbon with strict zero-GC ring buffer.
 * Renders 1 wide track for Snowboard or 2 crisp parallel tracks for Twin-Tip Skis,
 * fading cleanly with distance. The shader sculpts a groove across the ribbon: shaded
 * wall, sunlit wall and two raised lips, with the light of the active preset.
 */
export class SnowTrailSystem {
  public readonly group = new THREE.Group();
  private readonly ribbons: [TrailRibbon, TrailRibbon];
  private readonly material: THREE.ShaderMaterial;
  private gear: GearType = 'snowboard';

  constructor() {
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0, 1, 0) },
        uLit: { value: new THREE.Color(0xffffff) },
        uShade: { value: new THREE.Color(0x86aed6) }
      },
      // aCut = (right.x, right.z, depth of the cut, age)
      vertexShader: /* glsl */ `
        attribute vec4 aCut;
        attribute float aSide;
        varying vec4 vCut;
        varying float vSide;
        varying vec2 vXZ;
        void main() {
          vCut = aCut;
          vSide = aSide;
          vXZ = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        uniform vec3 uLit;
        uniform vec3 uShade;
        varying vec4 vCut;
        varying float vSide;
        varying vec2 vXZ;
        void main() {
          float x = abs( vSide );
          // Cross-section: flat bed, steep wall, rounded lip outside
          float wall = smoothstep( 0.42, 0.62, x ) * ( 1.0 - smoothstep( 0.66, 0.78, x ) );
          float lip = smoothstep( 0.68, 0.82, x ) * ( 1.0 - smoothstep( 0.84, 1.0, x ) );
          float tilt = ( lip * 0.8 - wall * 1.7 ) * sign( vSide );
          vec3 right = vec3( vCut.x, 0.0, vCut.y );
          float chatter = sin( dot( vXZ, vec2( 5.1, 7.7 ) ) ) * 0.06;
          vec3 n = normalize( vec3( 0.0, 1.0, 0.0 ) + right * ( tilt + chatter ) );
          float sun = clamp( dot( n, uSunDir ) / max( 0.25, uSunDir.y ), 0.0, 1.35 );
          vec3 c = mix( uShade, uLit, clamp( sun * 0.95 - ( 1.0 - lip ) * 0.16, 0.0, 1.2 ) );
          float bed = 1.0 - smoothstep( 0.55, 0.75, x );
          float a = max( bed * ( 0.46 + 0.22 * vCut.z ), max( wall * 0.92, lip * 0.75 ) );
          a *= ( 1.0 - smoothstep( 0.93, 1.0, x ) ) * smoothstep( 0.0, 0.35, vCut.w );
          gl_FragColor = vec4( c, a );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });

    this.ribbons = [this.createRibbon(), this.createRibbon()];
    this.group.add(this.ribbons[0].mesh, this.ribbons[1].mesh);
  }

  private createRibbon(): TrailRibbon {
    const vertCount = MAX_POINTS * 2;
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 4);
    const sides = new Float32Array(vertCount);
    for (let i = 0; i < vertCount; i++) sides[i] = i % 2 === 0 ? -1 : 1;
    const indices = new Uint16Array((MAX_POINTS - 1) * 6);

    for (let i = 0; i < MAX_POINTS - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      const idx = i * 6;
      indices[idx] = a;
      indices[idx + 1] = c;
      indices[idx + 2] = b;
      indices[idx + 3] = b;
      indices[idx + 4] = c;
      indices[idx + 5] = d;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aCut', new THREE.BufferAttribute(colors, 4));
    geometry.setAttribute('aSide', new THREE.BufferAttribute(sides, 1));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.setDrawRange(0, 0);

    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.frustumCulled = false;

    return {
      mesh,
      geometry,
      positions,
      colors,
      head: 0,
      count: 0,
      lastX: 0,
      lastY: 0,
      lastZ: 0,
      hasLast: false
    };
  }

  public setLight(sunDir: THREE.Vector3, lit: number, shade: number): void {
    const u = this.material.uniforms;
    u.uSunDir!.value.copy(sunDir);
    u.uLit!.value.setHex(lit);
    u.uShade!.value.setHex(shade);
  }

  public setGear(gear: GearType): void {
    this.gear = gear;
    this.ribbons[1].mesh.visible = gear === 'skis';
    this.clear();
  }

  public clear(): void {
    for (const r of this.ribbons) {
      r.head = 0;
      r.count = 0;
      r.hasLast = false;
      r.geometry.setDrawRange(0, 0);
    }
  }

  public breakTrail(): void {
    for (const r of this.ribbons) {
      r.hasLast = false;
    }
  }

  /**
   * Append snow contact samples when rider is grounded.
   * Uses heading right-vector to stamp 1 snowboard track or 2 parallel ski tracks.
   */
  public recordSample(x: number, y: number, z: number, heading: number, edgeIntensity: number): void {
    const rightX = Math.cos(heading);
    const rightZ = Math.sin(heading);

    if (this.gear === 'snowboard') {
      this.ribbons[1].mesh.visible = false;
      const halfW = 0.27 + edgeIntensity * 0.13;
      this.pushToRibbon(this.ribbons[0], x, y + 0.055, z, rightX, rightZ, halfW, edgeIntensity);
    } else {
      this.ribbons[1].mesh.visible = true;
      const skiSep = 0.16;
      const halfW = 0.115 + edgeIntensity * 0.04;
      this.pushToRibbon(
        this.ribbons[0],
        x - rightX * skiSep,
        y + 0.055,
        z - rightZ * skiSep,
        rightX,
        rightZ,
        halfW,
        edgeIntensity
      );
      this.pushToRibbon(
        this.ribbons[1],
        x + rightX * skiSep,
        y + 0.055,
        z + rightZ * skiSep,
        rightX,
        rightZ,
        halfW,
        edgeIntensity
      );
    }
  }

  private pushToRibbon(
    r: TrailRibbon,
    x: number,
    y: number,
    z: number,
    rightX: number,
    rightZ: number,
    halfW: number,
    edgeIntensity: number
  ): void {
    if (r.hasLast) {
      const dx = x - r.lastX;
      const dz = z - r.lastZ;
      if (dx * dx + dz * dz < 0.42) return;
      // If gap is huge (after jump/wipeout), insert a degenerate bridge so no stretched triangle appears
      if (dx * dx + dz * dz > 16.0) {
        this.shiftAndInsert(r, x, y, z, 0, 0, 0, 0);
      }
    } else if (r.count > 0) {
      this.shiftAndInsert(r, r.lastX, r.lastY, r.lastZ, 0, 0, 0, 0);
      this.shiftAndInsert(r, x, y, z, 0, 0, 0, 0);
    }

    r.lastX = x;
    r.lastY = y;
    r.lastZ = z;
    r.hasLast = true;

    this.shiftAndInsert(r, x, y, z, rightX, rightZ, halfW, edgeIntensity);
  }

  private shiftAndInsert(
    r: TrailRibbon,
    x: number,
    y: number,
    z: number,
    rightX: number,
    rightZ: number,
    halfW: number,
    edgeIntensity: number
  ): void {
    const pos = r.positions;
    const col = r.colors;

    let i = r.count;
    if (r.count < MAX_POINTS) {
      r.count++;
    } else {
      // Shift one pair of vertices in the typed arrays (fast native memmove)
      i = MAX_POINTS - 1;
      pos.copyWithin(0, 6);
      col.copyWithin(0, 8);
    }
    this.writePair(pos, i, x, y, z, rightX, rightZ, halfW);
    for (let k = 0; k < 2; k++) {
      const c = i * 8 + k * 4;
      col[c] = rightX;
      col[c + 1] = rightZ;
      col[c + 2] = edgeIntensity;
    }
    const n = r.count;
    for (let j = 0; j < n; j++) {
      const age = j / Math.max(1, n - 1); // 0 = oldest tail, 1 = freshest under the board
      col[j * 8 + 3] = age;
      col[j * 8 + 7] = age;
    }

    (r.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (r.geometry.attributes.aCut as THREE.BufferAttribute).needsUpdate = true;
    r.geometry.setDrawRange(0, Math.max(0, (r.count - 1) * 6));
  }

  private writePair(
    pos: Float32Array,
    index: number,
    x: number,
    y: number,
    z: number,
    rightX: number,
    rightZ: number,
    halfW: number
  ): void {
    const base = index * 6;
    pos[base] = x - rightX * halfW;
    pos[base + 1] = y;
    pos[base + 2] = z - rightZ * halfW;

    pos[base + 3] = x + rightX * halfW;
    pos[base + 4] = y;
    pos[base + 5] = z + rightZ * halfW;
  }
}
