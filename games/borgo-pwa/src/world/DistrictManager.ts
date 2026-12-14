import { ZONES } from '../data/town';
import type { ZoneSpec } from '../data/types';
import type { Point } from '../content/catalog';
export function districtAt(p: Point) {
  let best: ZoneSpec | null = null;
  let bestRatio = Infinity;
  for (const zone of ZONES) {
    const distance = Math.hypot(zone.x - p.x, zone.z - p.z);
    const ratio = distance / zone.r;
    if (ratio <= 1 && ratio < bestRatio) {
      best = zone;
      bestRatio = ratio;
    }
  }
  return best;
}
