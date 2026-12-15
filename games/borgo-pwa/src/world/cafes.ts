import * as THREE from 'three';
import { INTERIORS } from '../data/interiors';
import { FLOWERS, LETTERS, NPCS, TILES, VEHICLES } from '../data/town';
import { FIDENZA } from '../data/fidenza';
import type { CollisionWorld, Collider } from '../data/colliders';
import { BAR_DEHORS } from './models';
import { StreetDetails } from './village';

export function frontageAngle(id: string) {
  const spot = BAR_DEHORS.find((s) => s.id === id);
  if (spot) return Math.atan2(spot.frontX, spot.frontZ);
  return id === 'stazione' ? Math.atan2(-0.342, 0.94) : 0;
}

export type CafeTable = { id: string; x: number; z: number };
// Leave the striped awning, existing bistro seats and the entrance axis clear.
export function terraces(world: CollisionWorld, details: StreetDetails) {
  const tables: CafeTable[] = [];
  const obstacles: Collider[] = [];
  const keepClear = [
    ...NPCS,
    ...VEHICLES,
    ...TILES,
    ...FLOWERS,
    ...LETTERS,
    ...FIDENZA.trees,
    ...FIDENZA.furniture
  ];
  for (const shop of INTERIORS.filter((s) => s.isBar)) {
    const angle = frontageAngle(shop.id);
    const fx = Math.sin(angle),
      fz = Math.cos(angle);
    for (const side of [-1, 1]) {
      for (const [across, depth] of [
        [2.28, 2.4],
        [2.65, 2.95],
        [3.86, 1.42],
        [3.95, 0.35],
        [4.42, 2.8],
        [2.12, 3.8]
      ]) {
        const x = shop.exterior.x + fx * depth + fz * side * across;
        const z = shop.exterior.z + fz * depth - fx * side * across;
        const near = (p: { x: number; z: number }) => Math.hypot(p.x - x, p.z - z);
        if (
          !world.isFree(x, z, 1.24) ||
          tables.some((t) => near(t) < 2.54) ||
          keepClear.some((p) => near(p) < 1.49) ||
          INTERIORS.some((s) => !s.indoorOnly && near(s.exterior) < 2.93)
        )
          continue;
        if (!details.place('espresso', x, 0.03, z, angle)) break;
        tables.push({ id: shop.id, x, z });
        for (const offset of [-0.72, 0, 0.72])
          obstacles.push({
            kind: 'circle',
            x: x + fz * offset,
            z: z - fx * offset,
            r: offset === 0 ? 0.46 : 0.31
          });
        break;
      }
    }
  }
  return { tables, obstacles };
}

// One shared material per GLB. A late load inherits the current time of day.
export class ShopLights {
  private glass = new Set<THREE.MeshStandardMaterial>();
  private intensity = 0;
  register(root: THREE.Object3D) {
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.name.includes('glass_warm')) return;
      const mat = obj.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      mat.emissive.setHex(0xffad59);
      mat.emissiveIntensity = this.intensity;
      this.glass.add(mat);
    });
  }
  setDusk(dusk: number) {
    this.intensity = 1.36 * THREE.MathUtils.smoothstep(dusk, 0.18, 0.94);
    this.glass.forEach((mat) => (mat.emissiveIntensity = this.intensity));
  }
}
