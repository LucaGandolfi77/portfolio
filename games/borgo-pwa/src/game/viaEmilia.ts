/* The Via Emilia through the centre today is Via Cavour and Via Berenini (from
   OpenStreetMap). The Roman scene lays its Via Emilia along +x, with the bridge
   over the Stirone at x = ROMAN_RIVER_X. Via Ponte Romano marks where the old
   bridge stood, so that is where the two roads are pinned together: walking
   along one is walking along the other, metre for metre. */

type P = { x: number; z: number };

export const VIA_EMILIA: readonly P[] = [
  { x: -342.4, z: -118.9 }, { x: -310.2, z: -104 }, { x: -277.2, z: -93 }, { x: -206.1, z: -65 },
  { x: -135.2, z: -36.6 }, { x: -21.9, z: 6.4 }, { x: 94.4, z: 54.5 }, { x: 200.5, z: 101.8 }
];
/** Where Via Ponte Romano meets the Via Emilia. */
export const PONTE_ROMANO: P = { x: -148.6, z: -69.7 };
/** Scene-relative x of the Roman bridge (HistoricalWorld: -radius × 0.64 with radius 76). */
export const ROMAN_RIVER_X = -76 * 0.64;
/** The Roman scene is walkable to ±76 m; keep a margin. */
export const ROMAN_HALF = 72;
/** How far from the road centre line the mirror still counts as "on the Via Emilia". */
export const EMILIA_REACH = 12;
const ROMAN_LANE = 3;

interface Foot { s: number; lateral: number; angle: number; distance: number }

/** Nearest point on the road: arc length, signed side offset and the road's heading. */
export function emiliaFoot(p: P): Foot {
  let best: Foot = { s: 0, lateral: 0, angle: 0, distance: Infinity };
  let s0 = 0;
  for (let i = 0; i < VIA_EMILIA.length - 1; i++) {
    const a = VIA_EMILIA[i], b = VIA_EMILIA[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (len * len)));
    const fx = a.x + dx * t, fz = a.z + dz * t;
    const distance = Math.hypot(p.x - fx, p.z - fz);
    if (distance < best.distance) {
      const ux = dx / len, uz = dz / len;
      best = { s: s0 + t * len, lateral: (p.x - fx) * -uz + (p.z - fz) * ux, angle: Math.atan2(dz, dx), distance };
    }
    s0 += len;
  }
  return best;
}

/** A point at arc length s, pushed sideways by `lateral`. */
export function emiliaPoint(s: number, lateral = 0): P & { angle: number } {
  let rest = s;
  for (let i = 0; i < VIA_EMILIA.length - 1; i++) {
    const a = VIA_EMILIA[i], b = VIA_EMILIA[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    if (rest <= len || i === VIA_EMILIA.length - 2) {
      const t = Math.max(0, Math.min(1, rest / len)), ux = dx / len, uz = dz / len;
      return { x: a.x + dx * t - uz * lateral, z: a.z + dz * t + ux * lateral, angle: Math.atan2(dz, dx) };
    }
    rest -= len;
  }
  return { ...VIA_EMILIA[0], angle: 0 };
}

const BRIDGE_S = emiliaFoot(PONTE_ROMANO).s;

export interface Placement { x: number; z: number; facing: number; yaw: number }

/** Today's Via Emilia → the Roman one (scene-relative x/z), or null if off the mapped stretch. */
export function toRoman(p: P, facing: number, yaw: number): Placement | null {
  const foot = emiliaFoot(p);
  if (foot.distance > EMILIA_REACH) return null;
  const x = ROMAN_RIVER_X + (foot.s - BRIDGE_S);
  if (Math.abs(x) > ROMAN_HALF) return null;
  const z = Math.max(-ROMAN_LANE, Math.min(ROMAN_LANE, foot.lateral));
  return { x, z, facing: facing + foot.angle, yaw: yaw + foot.angle };
}

/** The Roman road (scene-relative) → today's Via Emilia, or null when away from the road. */
export function fromRoman(p: P, facing: number, yaw: number): Placement | null {
  if (Math.abs(p.z) > 6 || Math.abs(p.x) > ROMAN_HALF + 4) return null;
  const point = emiliaPoint(BRIDGE_S + (p.x - ROMAN_RIVER_X), Math.max(-ROMAN_LANE, Math.min(ROMAN_LANE, p.z)));
  return { x: point.x, z: point.z, facing: facing - point.angle, yaw: yaw - point.angle };
}

export function onMappedEmilia(p: P): boolean {
  return toRoman(p, 0, 0) !== null;
}
