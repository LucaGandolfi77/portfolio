import type { T2, ZoneId } from '../sim/types';
import type { World } from '../sim/world';
export interface Beat {
  id: string; at: number; goal?: T2; place?: [ZoneId, string]; card?: T2;
  enter?: (w: World) => void; step?: (w: World, dt: number) => void; arrive?: (w: World, z: ZoneId) => void; curtain?: (w: World, id: string) => void; missed?: (w: World, call: string) => void; hung?: (w: World, call: string) => void; everywhere?: (w: World) => void;
}
export interface Night { n: number; title: T2; zone: ZoneId; spawn: string; rain: number; after?: T2; beats: Beat[]; tags: Partial<Record<ZoneId, Record<string, string>>>; furnish?: Partial<Record<ZoneId, (w: World) => void>>; dress?: (w: World) => void; dial?: (w: World, who: string) => string | null }
