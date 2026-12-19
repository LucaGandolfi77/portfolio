import * as THREE from 'three';
import {
  ChunkFeatures,
  GameMode,
  KickerData,
  PropPlacement,
  RailSplineData,
  SlalomGateData,
  ZoneType
} from '../types';

export const CHUNK_LENGTH = 80;
export const CHUNK_WIDTH = 136;
export const SLOPESTYLE_FINISH_DIST = 2500;

/** Deterministic fast hash -> [0, 1) */
function hash2(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Analytical Mountain & Snow Park Heightfield.
 * Rider travels downhill along -Z (distance = -z).
 * All queries (getHeight, getNormal, getPisteCenterX) are strictly O(1).
 */
export class MountainTerrain {
  /** Smooth winding central piste centerline x(z) */
  public getPisteCenterX(z: number): number {
    const d = -z;
    return (
      Math.sin(d * 0.0062) * 26.0 +
      Math.sin(d * 0.0155 + 1.1) * 11.5 +
      Math.cos(d * 0.0028) * 14.0
    );
  }

  /** Analytical derivative d(centerX)/dz for aligning park features to the piste */
  public getPisteYaw(z: number): number {
    const eps = 1.5;
    const dx = this.getPisteCenterX(z - eps) - this.getPisteCenterX(z + eps);
    const dz = -2 * eps;
    return Math.atan2(dx, -dz); // 0 faces -Z
  }

  /** Curated repeating mountain zones every 320m */
  public getZone(z: number): ZoneType {
    const d = Math.max(0, -z);
    if (d < 160) return 'SNOW PARK';
    const cycle = Math.floor((d - 160) / 320) % 4;
    if (cycle === 0) return 'SLALOM CURVES';
    if (cycle === 1) return 'SNOW PARK';
    if (cycle === 2) return 'PINE GLADES';
    return 'CLIFF DROPS';
  }

  /**
   * Deterministic O(1) snow surface elevation y(x, z).
   * Guarantees jitter-free carving and zero physics mesh overhead.
   */
  public getHeight(x: number, z: number): number {
    const d = -z;
    // Steady alpine downhill pitch (~20.5 deg average) + macro rollers
    let y = -d * 0.365 + Math.sin(d * 0.024) * 2.6 + Math.cos(d * 0.011) * 3.8;

    // Natural cliff drop steps in the Cliff Drops zone (smoothly stepped ledges)
    const zone = this.getZone(z);
    if (zone === 'CLIFF DROPS') {
      const stepWave = Math.sin(d * 0.085);
      y += Math.tanh(stepWave * 3.2) * 2.1;
    }

    const centerX = this.getPisteCenterX(z);
    const dx = x - centerX;
    const absDx = Math.abs(dx);

    // Gentle banked piste bowl (keeps carving natural and legible)
    const pisteHalf = 19.5;
    if (absDx > pisteHalf) {
      const excess = absDx - pisteHalf;
      // Rolling snowfields rising into open alpine slopes (mountains stay visible)
      y += Math.min(30.0, excess * excess * 0.016 + excess * 0.26);
      // Soft natural ridges outside the piste
      y += Math.sin(x * 0.14 + z * 0.09) * Math.min(2.8, excess * 0.1);
    } else {
      // Subtle groomed half-pipe banking inside piste
      const u = dx / pisteHalf;
      y += u * u * 1.15;
    }

    // Subtle natural snow undulations across the run
    y += Math.sin(x * 0.08 + d * 0.045) * 0.42 + Math.cos(x * 0.13 - d * 0.03) * 0.25;

    return y;
  }

  /** O(1) central-difference surface normal (no heap allocation) */
  public getNormal(x: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    const e = 0.65;
    const hL = this.getHeight(x - e, z);
    const hR = this.getHeight(x + e, z);
    const hB = this.getHeight(x, z + e);
    const hF = this.getHeight(x, z - e);
    out.set(hL - hR, 2.0 * e, hF - hB).normalize();
    return out;
  }

  /** Evaluate rail spline world position & tangent at t in [0, 1] */
  public sampleRailPoint(rail: RailSplineData, t: number, outPos: THREE.Vector3, outTan?: THREE.Vector3): void {
    const clamped = Math.max(0, Math.min(1, t));
    const baseX = rail.startX + (rail.endX - rail.startX) * clamped;
    const curveX = Math.sin(clamped * Math.PI) * rail.curveAmp;
    const x = baseX + curveX;
    const z = rail.startZ + (rail.endZ - rail.startZ) * clamped;
    const groundY = this.getHeight(x, z);
    // Smooth entry/exit slightly lower at ends for forgiving lock-on
    const y = groundY + rail.heightAboveSnow;
    outPos.set(x, y, z);

    if (outTan) {
      const dt = 0.02;
      const t2 = Math.min(1, clamped + dt);
      const t1 = Math.max(0, clamped - dt);
      const x1 = rail.startX + (rail.endX - rail.startX) * t1 + Math.sin(t1 * Math.PI) * rail.curveAmp;
      const z1 = rail.startZ + (rail.endZ - rail.startZ) * t1;
      const y1 = this.getHeight(x1, z1) + rail.heightAboveSnow;

      const x2 = rail.startX + (rail.endX - rail.startX) * t2 + Math.sin(t2 * Math.PI) * rail.curveAmp;
      const z2 = rail.startZ + (rail.endZ - rail.startZ) * t2;
      const y2 = this.getHeight(x2, z2) + rail.heightAboveSnow;
      outTan.set(x2 - x1, y2 - y1, z2 - z1).normalize();
    }
  }

  /**
   * Evaluate kicker / tabletop ramp elevation boost at (x, z).
   * Returns { onRamp, rampHeight, lipFactor, launchPitch } in O(1).
   */
  public evaluateKicker(
    k: KickerData,
    x: number,
    z: number
  ): { onRamp: boolean; extraHeight: number; lipFactor: number; launchSlope: number } {
    const dx = x - k.x;
    const dz = z - k.z;
    const cosY = Math.cos(-k.yaw);
    const sinY = Math.sin(-k.yaw);
    const localX = dx * cosY - dz * sinY;
    // Forward is -Z, so localForward increases from -length/2 (entry) to +length/2 (lip)
    const localF = -(dx * sinY + dz * cosY);

    const halfW = k.width * 0.52;
    const halfL = k.length * 0.5;
    if (Math.abs(localX) > halfW || localF < -halfL || localF > halfL) {
      return { onRamp: false, extraHeight: 0, lipFactor: 0, launchSlope: 0 };
    }

    const u = (localF + halfL) / k.length; // 0 = entry, 1 = exit/lip
    if (k.kind === 'tabletop') {
      if (u < 0.34) {
        const t = u / 0.34;
        return {
          onRamp: true,
          extraHeight: k.height * Math.pow(t, 1.45),
          lipFactor: t > 0.72 ? (t - 0.72) / 0.28 : 0,
          launchSlope: 0.42
        };
      }
      if (u < 0.66) {
        return { onRamp: true, extraHeight: k.height, lipFactor: 0.25, launchSlope: 0.05 };
      }
      const t = 1 - (u - 0.66) / 0.34;
      return { onRamp: true, extraHeight: k.height * Math.max(0, t), lipFactor: 0, launchSlope: -0.25 };
    }

    // Big-air kicker & quarterpipe: curved upward transition peaking at u = 1
    const curve = Math.pow(u, 1.85);
    const lipFactor = u > 0.72 ? (u - 0.72) / 0.28 : 0;
    const launchSlope = k.kind === 'quarterpipe' ? 0.62 : 0.48;
    return {
      onRamp: true,
      extraHeight: k.height * curve,
      lipFactor,
      launchSlope
    };
  }

  /** Deterministically populate a chunk with snow park features, gates, trees, boulders & fences */
  public generateChunkFeatures(chunkIndex: number, mode: GameMode): ChunkFeatures {
    const zStart = -chunkIndex * CHUNK_LENGTH;
    const zEnd = -(chunkIndex + 1) * CHUNK_LENGTH;
    const zMid = (zStart + zEnd) * 0.5;
    const zone = this.getZone(zMid);

    const kickers: KickerData[] = [];
    const rails: RailSplineData[] = [];
    const gates: SlalomGateData[] = [];
    const trees: PropPlacement[] = [];
    const boulders: PropPlacement[] = [];
    const fences: PropPlacement[] = [];

    // Check Finish Arch for Slopestyle Run at 2,500m
    let hasFinishArch = false;
    let finishArchX = 0;
    let finishArchZ = -SLOPESTYLE_FINISH_DIST;
    if (mode === 'slopestyle' && zStart >= finishArchZ && zEnd < finishArchZ) {
      hasFinishArch = true;
      finishArchX = this.getPisteCenterX(finishArchZ);
    }

    // Keep the immediate spawn chunk clean so the rider drops in smoothly
    if (chunkIndex >= 1) {
      const r1 = hash2(chunkIndex, 11);
      const r2 = hash2(chunkIndex, 23);
      const r3 = hash2(chunkIndex, 37);

      // 1. Snow Park features (Kickers, Tabletops, Quarterpipes, Grind Rails & Funboxes)
      if (zone === 'SNOW PARK' || r1 > 0.42) {
        const kZ = zStart - 24 - r2 * 14;
        const laneOffset = (r3 - 0.5) * 14;
        const kX = this.getPisteCenterX(kZ) + laneOffset;
        const kind: KickerData['kind'] =
          zone === 'SNOW PARK'
            ? chunkIndex % 3 === 0
              ? 'tabletop'
              : chunkIndex % 3 === 1
                ? 'kicker'
                : 'quarterpipe'
            : 'kicker';
        kickers.push({
          id: `k_${chunkIndex}_0`,
          kind,
          x: kX,
          z: kZ,
          width: kind === 'tabletop' ? 7.6 : 7.2,
          length: kind === 'tabletop' ? 19.0 : 11.2,
          height: kind === 'quarterpipe' ? 3.8 : kind === 'tabletop' ? 2.6 : 3.2,
          yaw: this.getPisteYaw(kZ)
        });
      }

      // Pair kicker -> rail combo lines inside Snow Park and alternating chunks!
      if (zone === 'SNOW PARK' || r2 > 0.48) {
        const railStartZ = zStart - 46 - r1 * 8;
        const railLen = 17.5;
        const railEndZ = railStartZ - railLen;
        const sideOffset = (r1 > 0.5 ? 1 : -1) * (zone === 'SNOW PARK' ? 5.5 : 8.5);
        const startX = this.getPisteCenterX(railStartZ) + sideOffset;
        const endX = this.getPisteCenterX(railEndZ) + sideOffset * 0.85;
        const isFunbox = chunkIndex % 2 === 0 && zone === 'SNOW PARK';
        rails.push({
          id: `r_${chunkIndex}_0`,
          kind: isFunbox ? 'funbox' : 'rail',
          startX,
          startZ: railStartZ,
          endX,
          endZ: railEndZ,
          heightAboveSnow: isFunbox ? 1.02 : 1.08,
          curveAmp: isFunbox ? 0 : (r3 - 0.5) * 2.2,
          length: railLen
        });
      }

      // 2. Slalom Gates (featured heavily in Slalom Curves zone)
      if (zone === 'SLALOM CURVES') {
        for (let g = 0; g < 3; g++) {
          const gz = zStart - 14 - g * 24;
          const side = (chunkIndex * 3 + g) % 2 === 0 ? -1 : 1;
          const gx = this.getPisteCenterX(gz) + side * 6.8;
          gates.push({
            id: `g_${chunkIndex}_${g}`,
            x: gx,
            z: gz,
            width: 5.2,
            isRed: side < 0,
            passed: false
          });
        }
      }

      // Helper to avoid placing obstacles on top of kickers, rails, gates, or finish arch
      const isClearOfFeatures = (px: number, pz: number, minPad: number): boolean => {
        if (hasFinishArch && Math.abs(pz - finishArchZ) < 16) return false;
        for (const k of kickers) {
          if (Math.abs(px - k.x) < k.width * 0.7 + minPad && Math.abs(pz - k.z) < k.length * 0.7 + minPad) {
            return false;
          }
        }
        for (const r of rails) {
          const rx = (r.startX + r.endX) * 0.5;
          const rz = (r.startZ + r.endZ) * 0.5;
          if (Math.abs(px - rx) < 5.5 + minPad && Math.abs(pz - rz) < r.length * 0.65 + minPad) {
            return false;
          }
        }
        for (const g of gates) {
          if (Math.abs(px - g.x) < 4.5 + minPad && Math.abs(pz - g.z) < 4.5 + minPad) {
            return false;
          }
        }
        return true;
      };

      // 3. Snow-Laden Pine Trees (border forest + navigable Pine Glades)
      const treeCount = zone === 'PINE GLADES' ? 28 : 20;
      for (let i = 0; i < treeCount; i++) {
        const hA = hash2(chunkIndex * 41 + i, 3);
        const hB = hash2(chunkIndex * 41 + i, 7);
        const hC = hash2(chunkIndex * 41 + i, 13);
        const tz = zStart - hA * CHUNK_LENGTH;
        const centerX = this.getPisteCenterX(tz);

        let offset: number;
        if (zone === 'PINE GLADES' && i < 6) {
          // Navigable glade trees inside outer piste edges
          const side = i % 2 === 0 ? -1 : 1;
          offset = side * (6.5 + hB * 11.0);
        } else {
          // Dense alpine forest flanking both sides of the piste
          const side = i % 2 === 0 ? -1 : 1;
          offset = side * (18.0 + hB * 34.0);
        }

        const tx = centerX + offset;
        if (!isClearOfFeatures(tx, tz, 2.8)) continue;
        const scale = 0.85 + hC * 0.65;
        trees.push({
          x: tx,
          y: this.getHeight(tx, tz) - 0.15,
          z: tz,
          scale,
          rotY: hA * Math.PI * 2,
          radius: 1.05 * scale
        });
      }

      // 4. Alpine Boulders (concentrated in Cliff Drops + flanks)
      const boulderCount = zone === 'CLIFF DROPS' ? 10 : 6;
      for (let i = 0; i < boulderCount; i++) {
        const hA = hash2(chunkIndex * 67 + i, 19);
        const hB = hash2(chunkIndex * 67 + i, 29);
        const hC = hash2(chunkIndex * 67 + i, 43);
        const bz = zStart - hA * CHUNK_LENGTH;
        const centerX = this.getPisteCenterX(bz);
        const side = i % 2 === 0 ? -1 : 1;
        const minOff = zone === 'CLIFF DROPS' ? 9.5 : 16.5;
        const bx = centerX + side * (minOff + hB * 24.0);
        if (!isClearOfFeatures(bx, bz, 3.0)) continue;
        const scale = 0.85 + hC * 0.9;
        boulders.push({
          x: bx,
          y: this.getHeight(bx, bz) - 0.25,
          z: bz,
          scale,
          rotY: hB * Math.PI * 2,
          radius: 1.25 * scale
        });
      }

      // 5. High-Vis Piste Edge Fence Posts (guides high-speed readability on 6-inch screens)
      for (let i = 0; i < 6; i++) {
        const fz = zStart - (i + 0.5) * (CHUNK_LENGTH / 6);
        const centerX = this.getPisteCenterX(fz);
        for (const side of [-1, 1]) {
          const fx = centerX + side * 19.2;
          fences.push({
            x: fx,
            y: this.getHeight(fx, fz) - 0.05,
            z: fz,
            scale: 1,
            rotY: this.getPisteYaw(fz),
            radius: 0.35
          });
        }
      }
    }

    return {
      index: chunkIndex,
      zStart,
      zEnd,
      zone,
      kickers,
      rails,
      gates,
      trees,
      boulders,
      fences,
      hasFinishArch,
      finishArchX,
      finishArchZ
    };
  }
}
