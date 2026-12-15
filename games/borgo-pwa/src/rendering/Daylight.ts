import { MathUtils, Vector3 } from 'three';

// Artistic orbit aligned with the game's dawn and dusk, not astronomical time.
// The night arc returns to the east without a jump at midnight.
export function daylight(hour: number, season: number, direction: Vector3) {
  const h = ((hour % 24) + 24) % 24;
  const day = h >= 6 && h < 20;
  const arc = day ? (h-6)/14 : ((h+4)%24)/10;
  const altitude = .09 + Math.sin(Math.PI*arc) * (day ? [ .87,1.08,.72,.48 ][season] ?? .87 : .54);
  const bearing = (day ? 0 : Math.PI) + Math.PI*arc;
  direction.set(Math.cos(bearing)*Math.cos(altitude), Math.sin(altitude),
    Math.sin(bearing)*Math.cos(altitude));
  return day ? MathUtils.smoothstep(altitude,.19,.92) : 0;
}
