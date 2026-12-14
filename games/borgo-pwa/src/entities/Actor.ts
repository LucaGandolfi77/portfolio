import type { Entity, Point } from '../content/catalog';

// A route is played at constant speed, reversing at its ends. No movement depends on frame count.
export function pose(entity: Entity, elapsed: number): Point & { heading: number; walking: boolean } {
  const idle = { x: entity.x, z: entity.z, heading: 0, walking: false };
  if (!entity.route?.length) return idle;
  const path = [entity, ...entity.route];
  const distances = entity.route.map((p, i) => Math.hypot(p.x - path[i].x, p.z - path[i].z));
  const length = distances.reduce((a, b) => a + b, 0);
  if (!length) return idle;
  let d = (elapsed * 1.6) % (length * 2);
  const reverse = d > length;
  if (reverse) d = 2 * length - d;
  for (const [i, span] of distances.entries()) {
    if (span && d <= span) {
      const a = path[i],
        b = path[i + 1];
      return {
        x: a.x + ((b.x - a.x) * d) / span,
        z: a.z + ((b.z - a.z) * d) / span,
        heading: Math.atan2(b.x - a.x, b.z - a.z) + (reverse ? Math.PI : 0),
        walking: true
      };
    }
    d -= span;
  }
  return idle;
}
