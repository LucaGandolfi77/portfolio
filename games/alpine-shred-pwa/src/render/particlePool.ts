import * as THREE from 'three';

const POOL_SIZE = 720;

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  gravity: number;
  grain: Grain;
}

/** 0 = powder puff that swells and thins out, 1 = hard bright grain (crystals, sparks). */
type Grain = 0 | 1;

/**
 * Strict object-pooled particles rendered as soft sprites in a single Points draw call.
 * Handles snow carving spray, big-air landing snow bursts, boost frost, and rail sparks
 * with zero per-frame allocations.
 */
export class ParticlePool {
  public readonly mesh: THREE.Points;
  private readonly material: THREE.ShaderMaterial;
  private readonly position = new THREE.BufferAttribute(new Float32Array(POOL_SIZE * 3), 3);
  private readonly tint = new THREE.BufferAttribute(new Float32Array(POOL_SIZE * 3), 3);
  /** size (m), opacity, grain, rotation */
  private readonly look = new THREE.BufferAttribute(new Float32Array(POOL_SIZE * 4), 4);
  private readonly slots: ParticleSlot[] = [];
  private cursor = 0;

  private readonly colorSnow = new THREE.Color(0xf0f8ff);
  private readonly colorSpark = new THREE.Color(3.0, 1.5, 0.35);
  private readonly colorBoost = new THREE.Color(0x5ff2ff);

  constructor() {
    const geo = new THREE.BufferGeometry();
    for (const attr of [this.position, this.tint, this.look]) attr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.position);
    geo.setAttribute('color', this.tint);
    geo.setAttribute('aLook', this.look);
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      uniforms: { uScale: { value: 600 } },
      vertexShader: /* glsl */ `
        attribute vec4 aLook;
        uniform float uScale;
        varying vec4 vLook;
        varying vec3 vTint;
        void main() {
          vLook = aLook;
          vTint = color;
          vec4 mv = modelViewMatrix * vec4( position, 1.0 );
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aLook.y > 0.001 ? clamp( aLook.x * uScale * projectionMatrix[1][1] / -mv.z, 1.5, 220.0 ) : 0.0;
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 vLook;
        varying vec3 vTint;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float c = cos( vLook.w ), s = sin( vLook.w );
          p = vec2( c * p.x - s * p.y, s * p.x + c * p.y );
          float r = length( p );
          // Broken edge: reads as powder, not as a disc
          float lobes = 0.16 * sin( atan( p.y, p.x ) * 5.0 + vLook.w * 3.0 ) + 0.10 * sin( p.x * 7.0 + p.y * 5.0 );
          float puff = pow( max( 0.0, 1.0 - r * ( 1.0 + lobes ) ), 1.35 );
          float grain = smoothstep( 1.0, 0.45, r );
          float a = mix( puff, grain, vLook.z ) * vLook.y;
          if ( a < 0.004 ) discard;
          // Powder is darker underneath, where its own body blocks the light
          float shade = mix( 0.86 + 0.14 * ( 1.0 - gl_PointCoord.y ), 1.0, vLook.z );
          gl_FragColor = vec4( vTint * shade, a );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    this.mesh = new THREE.Points(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;

    for (let i = 0; i < POOL_SIZE; i++) {
      this.slots.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.5,
        size: 1,
        gravity: 14,
        grain: 0
      });
    }
  }

  /** Powder takes the light of the preset; `pixelHeight` is the drawing buffer height. */
  public setLight(hex: number): void {
    this.colorSnow.setHex(hex);
  }

  public setViewport(pixelHeight: number): void {
    this.material.uniforms.uScale!.value = pixelHeight * 0.5;
  }

  private spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    gravity: number,
    color: THREE.Color,
    grain: Grain = 0
  ): void {
    const idx = this.cursor;
    this.cursor = (this.cursor + 1) % POOL_SIZE;
    const s = this.slots[idx]!;
    s.active = true;
    s.x = x;
    s.y = y;
    s.z = z;
    s.vx = vx;
    s.vy = vy;
    s.vz = vz;
    s.age = 0;
    s.life = life;
    s.size = size;
    s.gravity = gravity;
    s.grain = grain;
    this.tint.setXYZ(idx, color.r, color.g, color.b);
    this.tint.needsUpdate = true;
    this.look.setW(idx, Math.random() * 6.28);
  }

  public emitCarveSpray(
    x: number,
    y: number,
    z: number,
    heading: number,
    carveLean: number,
    intensity: number,
    boosting: boolean
  ): void {
    const count = boosting ? 7 : intensity > 0.55 ? 6 : 4;
    const sideDir = carveLean >= 0 ? -1 : 1;
    const rightX = Math.cos(heading);
    const rightZ = Math.sin(heading);
    const col = boosting ? this.colorBoost : this.colorSnow;

    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 2.2;
      const eject = (2.4 + intensity * 5.2) * sideDir;
      this.spawn(
        x + (Math.random() - 0.5) * 0.45,
        y + 0.12,
        z + (Math.random() - 0.5) * 0.45,
        rightX * eject + spread,
        1.6 + Math.random() * 2.8 * (0.4 + intensity),
        rightZ * eject + spread,
        0.34 + Math.random() * 0.34,
        i % 3 === 0 ? 0.07 + Math.random() * 0.06 : 0.30 + Math.random() * 0.50 * (0.5 + intensity),
        i % 3 === 0 ? 12.0 : 7.0,
        col,
        i % 3 === 0 ? 1 : 0
      );
    }
  }

  public emitLandingBurst(x: number, y: number, z: number, power: number): void {
    const count = Math.min(56, Math.round(22 + power * 30));
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 2.2 + Math.random() * (4.2 + power * 4.5);
      this.spawn(
        x + Math.cos(ang) * 0.35,
        y + 0.15,
        z + Math.sin(ang) * 0.35,
        Math.cos(ang) * spd,
        2.2 + Math.random() * (3.8 + power * 2.4),
        Math.sin(ang) * spd,
        0.42 + Math.random() * 0.4,
        i % 4 === 0 ? 0.08 + Math.random() * 0.07 : 0.55 + Math.random() * 0.75,
        i % 4 === 0 ? 15.0 : 9.0,
        this.colorSnow,
        i % 4 === 0 ? 1 : 0
      );
    }
  }

  public emitRailSparks(x: number, y: number, z: number, vx: number, vz: number): void {
    for (let i = 0; i < 3; i++) {
      this.spawn(
        x + (Math.random() - 0.5) * 0.18,
        y + 0.06,
        z + (Math.random() - 0.5) * 0.18,
        -vx * 0.22 + (Math.random() - 0.5) * 4.5,
        1.8 + Math.random() * 3.2,
        -vz * 0.22 + (Math.random() - 0.5) * 4.5,
        0.22 + Math.random() * 0.18,
        0.05 + Math.random() * 0.05,
        18.0,
        this.colorSpark,
        1
      );
    }
  }

  public update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < POOL_SIZE; i++) {
      const s = this.slots[i]!;
      if (!s.active) continue;
      dirty = true;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        this.look.setY(i, 0);
        continue;
      }

      s.vy -= s.gravity * dt;
      const drag = s.grain === 0 ? 1 - Math.min(0.9, dt * 2.6) : 1;
      s.vx *= drag;
      s.vz *= drag;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;

      const t = s.age / s.life;
      this.position.setXYZ(i, s.x, s.y, s.z);
      // Powder swells as it thins out, grains just fade
      this.look.setX(i, s.grain === 0 ? s.size * (0.45 + t * 1.25) : s.size);
      this.look.setY(i, s.grain === 0 ? 0.62 * (1 - t) * Math.min(1, t * 9) : 1 - t * t);
      this.look.setZ(i, s.grain);
    }

    if (dirty) {
      this.position.needsUpdate = true;
      this.look.needsUpdate = true;
    }
  }

  public clear(): void {
    for (let i = 0; i < POOL_SIZE; i++) {
      this.slots[i]!.active = false;
      this.look.setY(i, 0);
    }
    this.look.needsUpdate = true;
  }
}
