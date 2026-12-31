import type { Chapter, ChapterId } from "../data/types";
import { FAR_HOUSES, LANTERN_ROWS, LAYOUT, PAGODA, type FarHouse, type Placement } from "./layout";

/**
 * Ciò che serve a precalcolare la luce di un capitolo: gli oggetti fermi e le
 * lampade accese. Lo leggono Blender (scripts/bake-light.mjs → bake_light.py),
 * il gioco (aloni, riflessi) e il test che scopre una luce non più aggiornata.
 */
export interface Lamp {
  x: number;
  y: number;
  z: number;
  color: number;
  /** Intensità relativa e raggio della carta (metri). */
  power: number;
  radius: number;
}

/** Zona coperta dalle texture: terreno (x, z) e volume (x, y, z), in metri. */
export const LIGHT_GROUND = { minX: -20, maxX: 20, minZ: -5, maxZ: 15 } as const;
export const LIGHT_VOLUME = { min: [-28, 0.15, -20], step: [1, 1, 1], size: [57, 6, 45] } as const;

/** Capitoli con la luce precalcolata in public/light/. */
export const BAKED: readonly ChapterId[] = ["alba", "piazza", "giardino", "pioggia", "lanterne"];

const PAPERS = [0xe0714a, 0xf2b45e, 0xd9574a] as const;
const STRING_Y = 3.36;

export interface Span {
  x: number;
  y: number;
  from: number;
  to: number;
}

/** Tratti di filo fra un palo e il successivo. */
export const SPANS: Span[] = LANTERN_ROWS.flatMap(([x, ...stops]) =>
  stops.slice(1).map((to, i) => ({ x, y: STRING_Y, from: stops[i], to }))
);

/** Quota del filo a una frazione `t` del tratto: fa pancia al centro. */
export const sag = (span: Span, t: number): number => span.y - Math.sin(t * Math.PI) * Math.abs(span.to - span.from) * 0.05;

export const STRING_LAMPS: Lamp[] = SPANS.flatMap((span) => {
  const count = Math.max(2, Math.round(Math.abs(span.to - span.from) / 1.15));
  return Array.from({ length: count }, (_, i): Lamp => {
    const t = (i + 0.5) / count;
    return { x: span.x, y: sag(span, t) - 0.2, z: span.from + (span.to - span.from) * t, color: PAPERS[i % 3], power: 1, radius: 0.18 };
  });
});

/** Lampade degli oggetti di LAYOUT, nelle stesse posizioni dei modelli. */
function placedLamps(places: readonly Placement[]): Lamp[] {
  return places.flatMap((place): Lamp[] => {
    const rot = place.rot ?? 0;
    if (place.kind === "lanternPost") {
      return [{ x: place.x + Math.cos(rot) * 0.62, y: 2.12, z: place.z - Math.sin(rot) * 0.62, color: 0xf2b45e, power: 1.5, radius: 0.15 }];
    }
    if (place.kind === "stoneLantern") return [{ x: place.x, y: 1.145, z: place.z, color: 0xf2c15e, power: 0.5, radius: 0.1 }];
    return [];
  });
}

export function lampsOf(id: ChapterId): Lamp[] {
  return [...placedLamps(LAYOUT[id]), ...(id === "lanterne" ? STRING_LAMPS : [])];
}

/** Il sole di tutti i capitoli (di notte è la luna): da dove viene e dove guarda. */
export const SUN = { from: [11, 15, 13], to: [0, 0, 3] } as const;

/** Colore e forza del sole diretto, che resta in tempo reale con le sue ombre. */
export function sunOf({ palette, weather }: Chapter): { color: number; white: number; power: number } {
  if (weather === "night") return { color: 0xa9c4ee, white: 0, power: 0.95 };
  return { color: palette.sun, white: 0.42, power: weather === "rain" ? 1 : 2.1 };
}

export interface LightScene {
  id: ChapterId;
  ground: typeof LIGHT_GROUND;
  volume: typeof LIGHT_VOLUME;
  groundColor: number;
  sky: number;
  accent: number;
  places: Placement[];
  houses: readonly FarHouse[];
  pagoda: typeof PAGODA;
  lamps: Lamp[];
  /** Di giorno si calcola anche il sole che rimbalza; di notte la luna non conta. */
  sun?: { toward: number[]; color: number; white: number; power: number };
  water?: number;
}

export function lightScene(chapter: Chapter): LightScene {
  const { ground, sky, accent, water } = chapter.palette;
  const day = chapter.weather !== "night";
  return {
    id: chapter.id, ground: LIGHT_GROUND, volume: LIGHT_VOLUME, groundColor: ground, sky, accent,
    places: LAYOUT[chapter.id], houses: FAR_HOUSES, pagoda: PAGODA,
    // col sereno le lampade non illuminano niente
    lamps: chapter.weather === "clear" ? [] : lampsOf(chapter.id),
    ...(day && { sun: { toward: SUN.from.map((value, i) => value - SUN.to[i]), ...sunOf(chapter) }, water })
  };
}

/** Impronta della scena (FNV-1a): cambia se si sposta un oggetto o una lampada. */
export function lightKey(scene: LightScene): string {
  let hash = 0x811c9dc5;
  for (const char of JSON.stringify(scene)) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0;
  return hash.toString(16).padStart(8, "0");
}
