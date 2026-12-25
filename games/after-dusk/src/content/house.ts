import type { World } from '../sim/world';
import type { T2 } from '../sim/types';
/** what stands in Emma's house on every night unless the night moves it */
export function home(w: World, o: { wall?: boolean; coat?: [number, number, number]; lamps?: string[] } = {}): void {
  const c = o.coat ?? [.70, 11.45, 0]; w.put('coat', 'coatrack', c[0], 0, c[1], c[2]);
  if (o.wall !== false) { w.put('panel', 'panel', 0, 0, .03, 0); w.place.blocks.set('panel', [-.6, -.2, .6, .06, 2.7]); w.place.door('d_beyond').locked = true; }
  w.place.door('d_study').locked = !w.flags.has('study'); only(w, o.lamps ?? []);
}
export function only(w: World, lamps: string[]): void { for (const [k, l] of w.place.lamps) { l.on = lamps.includes(k) || k === 'yardlamp'; l.level = l.on ? 1 : 0; l.broken = false; } }
export const look = (w: World, spot: string, label: T2, ...think: T2[]): void => { let i = 0; w.offer(spot, label, (q) => q.think(think[Math.min(i++, think.length - 1)]), { kind: 'look', quiet: true }); };
/** true while Emma has this point near the middle of her sight */
export const facing = (w: World, x: number, z: number, half = .35): boolean => { const e = w.emma, dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz) || 1; return (-Math.sin(e.yaw) * dx - Math.cos(e.yaw) * dz) / d > Math.cos(half); };
