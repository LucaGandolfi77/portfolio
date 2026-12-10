import * as THREE from 'three';
import { RockArchCollider } from '../types/game';

/**
 * Tactical Canyon & Volcanic Archipelago Map
 * - Triangle budget: ~15,200 tris total (strictly < 20,000 tris for 60 FPS mobile)
 * - Fast bilinear heightmap collision sampling + analytic rock arch volumes
 * - Terrain Masking line-of-sight raymarcher to break missile & radar locks behind peaks
 */
export class CanyonMap {
  public readonly group = new THREE.Group();
  public readonly mapHalfSize = 1800; // 3600m x 3600m arena
  public readonly seaLevel = 0;
  public readonly maxCeiling = 680;
  public readonly arches: RockArchCollider[] = [];

  private readonly gridSegments = 80; // 80x80x2 = 12,800 triangles for terrain
  private readonly heightField: Float32Array;
  private readonly gridStride: number;
  private readonly cellSize: number;

  // Reusable scratch vector to keep terrain LoS checks allocation-free
  private readonly tmpSample = new THREE.Vector3();

  constructor() {
    this.gridStride = this.gridSegments + 1;
    this.heightField = new Float32Array(this.gridStride * this.gridStride);
    this.cellSize = (this.mapHalfSize * 2) / this.gridSegments;

    this.buildSkyDome();
    this.buildTerrain();
    this.buildOcean();
    this.buildRockArches();
    this.buildBillboardClouds();
  }

  /** Deterministic multi-octave procedural height function sculpted for canyon dogfights */
  private evaluateProceduralHeight(x: number, z: number): number {
    // Sinuous central river/canyon trench running along Z axis
    const canyonCenter = Math.sin(z * 0.0022) * 340 + Math.cos(z * 0.0011) * 140;
    const distFromCanyon = Math.abs(x - canyonCenter);

    // Cross-gorge corridor running along X axis for multi-route flanking
    const crossCenter = Math.cos(x * 0.0021) * 260;
    const distFromCross = Math.abs(z - crossCenter);

    const corridorFactor = Math.min(
      THREE.MathUtils.smoothstep(distFromCanyon, 115, 360),
      THREE.MathUtils.smoothstep(distFromCross, 130, 380)
    );

    // Layered ridges & volcanic peaks
    const n1 = Math.sin(x * 0.0031 + 0.7) * Math.cos(z * 0.0029 - 0.4);
    const n2 = Math.sin(x * 0.0068 - z * 0.0054) * 0.55;
    const n3 = Math.cos(x * 0.013 + z * 0.011) * 0.22;
    const ridge = 1.0 - Math.abs(Math.sin(x * 0.0024 - z * 0.0019));

    let height = (n1 * 0.5 + 0.5) * 195 + n2 * 70 + n3 * 34 + Math.pow(ridge, 2.2) * 170;

    // Dramatic stepped mesa plateaus for iconic canyon silhouettes
    const terrace = Math.floor(height / 58) * 58 + (height % 58) * 0.42;
    height = THREE.MathUtils.lerp(height, terrace, 0.48);

    // Carve canyon floor & ocean channels
    height *= 0.14 + 0.86 * corridorFactor;

    // Sculpt 4 iconic volcanic island spires around mid-arena for terrain masking cover
    const spires = [
      { x: -480, z: -420, r: 290, h: 310 },
      { x:  520, z:  360, r: 310, h: 335 },
      { x: -560, z:  540, r: 270, h: 280 },
      { x:  490, z: -560, r: 285, h: 295 }
    ];
    for (let i = 0; i < spires.length; i++) {
      const s = spires[i];
      const dx = x - s.x;
      const dz = z - s.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < s.r) {
        const t = 1 - d / s.r;
        height += t * t * s.h;
      }
    }

    // Taper smoothly down into open archipelago sea near map borders
    const edgeDist = Math.max(Math.abs(x), Math.abs(z));
    const islandMask = 1.0 - THREE.MathUtils.smoothstep(edgeDist, 1280, 1740);
    height = height * islandMask - (1.0 - islandMask) * 26;

    // Keep central canyon floor slightly above or at shallow river level
    if (distFromCanyon < 110) {
      height = Math.min(height, -6);
    }

    return height;
  }

  private buildTerrain(): void {
    const size = this.mapHalfSize * 2;
    const geom = new THREE.PlaneGeometry(size, size, this.gridSegments, this.gridSegments);
    geom.rotateX(-Math.PI / 2);

    const pos = geom.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const color = new THREE.Color();

    for (let iz = 0; iz <= this.gridSegments; iz++) {
      for (let ix = 0; ix <= this.gridSegments; ix++) {
        const idx = iz * this.gridStride + ix;
        const x = pos.getX(idx);
        const z = pos.getZ(idx);
        const h = this.evaluateProceduralHeight(x, z);

        this.heightField[idx] = h;
        pos.setY(idx, h);

        // High-visibility sandstone / red-rock / volcanic basalt elevation palette
        if (h < 4) {
          color.setRGB(0.68, 0.58, 0.42); // Sandy canyon shoals
        } else if (h < 75) {
          const t = (h - 4) / 71;
          color.setRGB(
            THREE.MathUtils.lerp(0.66, 0.62, t),
            THREE.MathUtils.lerp(0.45, 0.34, t),
            THREE.MathUtils.lerp(0.30, 0.24, t)
          );
        } else if (h < 220) {
          const t = (h - 75) / 145;
          color.setRGB(
            THREE.MathUtils.lerp(0.62, 0.44, t),
            THREE.MathUtils.lerp(0.34, 0.30, t),
            THREE.MathUtils.lerp(0.24, 0.27, t)
          );
        } else {
          const t = Math.min(1, (h - 220) / 140);
          color.setRGB(
            THREE.MathUtils.lerp(0.44, 0.56, t),
            THREE.MathUtils.lerp(0.30, 0.52, t),
            THREE.MathUtils.lerp(0.27, 0.50, t)
          );
        }

        // Subtle slope variation adds crisp faceted clarity without heavy textures
        const jitter = ((ix * 17 + iz * 31) % 7 - 3) * 0.008;
        colors[idx * 3] = THREE.MathUtils.clamp(color.r + jitter, 0, 1);
        colors[idx * 3 + 1] = THREE.MathUtils.clamp(color.g + jitter, 0, 1);
        colors[idx * 3 + 2] = THREE.MathUtils.clamp(color.b + jitter, 0, 1);
      }
    }

    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.computeVertexNormals();

    const mat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      flatShading: true
    });

    const mesh = new THREE.Mesh(geom, mat);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    this.group.add(mesh);
  }

  private buildOcean(): void {
    const waterGeom = new THREE.PlaneGeometry(this.mapHalfSize * 3.5, this.mapHalfSize * 3.5, 1, 1);
    waterGeom.rotateX(-Math.PI / 2);

    const waterMat = new THREE.MeshPhongMaterial({
      color: 0x0d5c78,
      emissive: 0x041d2b,
      specular: 0x7dd8ff,
      shininess: 55,
      transparent: true,
      opacity: 0.92
    });

    const water = new THREE.Mesh(waterGeom, waterMat);
    water.position.y = this.seaLevel;
    water.matrixAutoUpdate = false;
    water.updateMatrix();
    this.group.add(water);
  }

  /** Builds 3 iconic fly-through natural canyon rock arches with analytic collision volumes */
  private buildRockArches(): void {
    const specs = [
      { x: 18,   z: -240, yaw: 0.15,  span: 95,  height: 112, thick: 22 },
      { x: -165, z:  460, yaw: -0.45, span: 105, height: 125, thick: 24 },
      { x: 265,  z:  110, yaw: 1.25,  span: 88,  height: 104, thick: 20 }
    ];

    const archMat = new THREE.MeshLambertMaterial({
      color: 0x9c553b,
      flatShading: true
    });

    for (const spec of specs) {
      const baseY = Math.max(-5, this.getTerrainHeight(spec.x, spec.z) - 8);
      const archGroup = new THREE.Group();
      archGroup.position.set(spec.x, baseY, spec.z);
      archGroup.rotation.y = spec.yaw;

      // Low-poly half-torus arch bridge (~240 tris per arch -> ~720 tris total!)
      const torusGeom = new THREE.TorusGeometry(spec.span, spec.thick, 7, 14, Math.PI);
      torusGeom.scale(1.0, spec.height / spec.span, 1.15);
      const archMesh = new THREE.Mesh(torusGeom, archMat);
      archGroup.add(archMesh);

      // Anchoring rock abutments
      const pillarGeom = new THREE.CylinderGeometry(spec.thick * 0.95, spec.thick * 1.45, 50, 7);
      const leftPillar = new THREE.Mesh(pillarGeom, archMat);
      leftPillar.position.set(-spec.span, -22, 0);
      const rightPillar = new THREE.Mesh(pillarGeom, archMat);
      rightPillar.position.set(spec.span, -22, 0);
      archGroup.add(leftPillar, rightPillar);

      archGroup.updateMatrixWorld(true);
      this.group.add(archGroup);

      // Build lightweight sphere chain along the solid rock arc for fast collision & LoS blocking
      const spheres: Array<{ center: THREE.Vector3; radius: number }> = [];
      const steps = 11;
      for (let i = 0; i <= steps; i++) {
        const theta = (i / steps) * Math.PI;
        const localPos = new THREE.Vector3(
          Math.cos(theta) * spec.span,
          Math.sin(theta) * spec.height,
          0
        );
        localPos.applyAxisAngle(new THREE.Vector3(0, 1, 0), spec.yaw);
        localPos.add(new THREE.Vector3(spec.x, baseY, spec.z));
        spheres.push({ center: localPos, radius: spec.thick * 0.92 });
      }

      this.arches.push({
        center: new THREE.Vector3(spec.x, baseY + spec.height * 0.5, spec.z),
        yaw: spec.yaw,
        spanHalfWidth: spec.span,
        archHeight: spec.height,
        pillarRadius: spec.thick,
        beamThickness: spec.thick,
        spheres
      });
    }
  }

  /** Lightweight atmospheric scattering sky dome shader (single draw call) */
  private buildSkyDome(): void {
    const skyGeom = new THREE.SphereGeometry(3600, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.58, 0.44, -0.68).normalize() },
        uZenithColor: { value: new THREE.Color(0x0b3a6e) },
        uHorizonColor: { value: new THREE.Color(0x88c9e8) },
        uGroundHaze: { value: new THREE.Color(0xd9b89c) }
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uGroundHaze;
        varying vec3 vWorldDir;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;
          vec3 col = mix(uHorizonColor, uZenithColor, pow(clamp(h, 0.0, 1.0), 0.58));
          if (h < 0.0) {
            col = mix(uHorizonColor, uGroundHaze, clamp(-h * 4.0, 0.0, 1.0));
          }
          float sunDot = max(dot(dir, uSunDir), 0.0);
          col += vec3(1.0, 0.88, 0.68) * pow(sunDot, 12.0) * 0.35;
          col += vec3(1.0, 0.96, 0.85) * smoothstep(0.9965, 0.9994, sunDot) * 1.4;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const sky = new THREE.Mesh(skyGeom, skyMat);
    sky.frustumCulled = false;
    this.group.add(sky);
  }

  /** Lightweight cloud deck using a single InstancedMesh with a procedural soft puff texture */
  private buildBillboardClouds(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
      grad.addColorStop(0, 'rgba(255, 252, 246, 0.65)');
      grad.addColorStop(0.55, 'rgba(235, 244, 255, 0.32)');
      grad.addColorStop(1, 'rgba(235, 244, 255, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
    }

    const tex = new THREE.CanvasTexture(canvas);
    const cloudGeom = new THREE.PlaneGeometry(1, 1);
    const cloudMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const count = 44;
    const clouds = new THREE.InstancedMesh(cloudGeom, cloudMat, count);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 5) * 0.37;
      const radius = 380 + ((i * 271) % 1350);
      const y = 410 + ((i * 83) % 210);
      dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      dummy.rotation.set(Math.PI / 2, 0, angle);
      const scaleX = 240 + ((i * 47) % 220);
      const scaleY = 140 + ((i * 31) % 120);
      dummy.scale.set(scaleX, scaleY, 1);
      dummy.updateMatrix();
      clouds.setMatrixAt(i, dummy.matrix);
    }

    clouds.instanceMatrix.needsUpdate = true;
    clouds.frustumCulled = false;
    this.group.add(clouds);
  }

  /** Fast O(1) bilinear heightmap lookup (no raycasting or allocations) */
  public getTerrainHeight(x: number, z: number): number {
    const half = this.mapHalfSize;
    const fx = THREE.MathUtils.clamp((x + half) / this.cellSize, 0, this.gridSegments - 0.001);
    const fz = THREE.MathUtils.clamp((z + half) / this.cellSize, 0, this.gridSegments - 0.001);

    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;

    const i00 = iz * this.gridStride + ix;
    const i10 = i00 + 1;
    const i01 = i00 + this.gridStride;
    const i11 = i01 + 1;

    const h0 = this.heightField[i00] * (1 - tx) + this.heightField[i10] * tx;
    const h1 = this.heightField[i01] * (1 - tx) + this.heightField[i11] * tx;
    return h0 * (1 - tz) + h1 * tz;
  }

  /** Fast terrain + sea + rock arch collision test */
  public checkCollision(pos: THREE.Vector3, radius: number): boolean {
    const floor = Math.max(this.seaLevel, this.getTerrainHeight(pos.x, pos.z));
    if (pos.y - radius <= floor) {
      return true;
    }

    for (let i = 0; i < this.arches.length; i++) {
      const arch = this.arches[i];
      if (pos.distanceToSquared(arch.center) > 220 * 220) continue;
      for (let j = 0; j < arch.spheres.length; j++) {
        const s = arch.spheres[j];
        const r = s.radius + radius;
        if (pos.distanceToSquared(s.center) <= r * r) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Terrain Masking check: marches along segment A -> B against canyon terrain
   * and rock arch colliders. Returns false if rock blocks line-of-sight!
   */
  public hasLineOfSight(from: THREE.Vector3, to: THREE.Vector3): boolean {
    const dist = from.distanceTo(to);
    if (dist < 15) return true;

    const steps = Math.min(24, Math.max(6, Math.ceil(dist / 55)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      this.tmpSample.lerpVectors(from, to, t);
      const groundH = this.getTerrainHeight(this.tmpSample.x, this.tmpSample.z);
      if (this.tmpSample.y < groundH + 3.0) {
        return false;
      }

      for (let a = 0; a < this.arches.length; a++) {
        const arch = this.arches[a];
        if (this.tmpSample.distanceToSquared(arch.center) > 200 * 200) continue;
        for (let s = 0; s < arch.spheres.length; s++) {
          const sph = arch.spheres[s];
          if (this.tmpSample.distanceToSquared(sph.center) <= sph.radius * sph.radius) {
            return false;
          }
        }
      }
    }
    return true;
  }
}
