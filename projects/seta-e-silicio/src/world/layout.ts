import type { Chapter, ChapterId, CharacterId } from "../data/types";
import type { Bounds, Point, Solid } from "./collision";

/**
 * Disposizione dei cinque capitoli: un solo elenco di oggetti da cui nascono
 * sia ciò che si vede (world.ts) sia ciò che ferma i corpi (`solidsFor`).
 * Spostare un oggetto qui sposta anche il suo ingombro. Il modulo non importa
 * Three: lo leggono anche i test, che confrontano gli ingombri con i triangoli
 * veri dei modelli (tests/collision.test.ts).
 */
export type PropKind =
  | "house" | "wallSide" | "parapet" | "loom" | "teaTable" | "photo" | "teaHouse" | "calligraphyTable" | "clinic"
  | "deliveryBike" | "labPavilion" | "gardenWall" | "terminal" | "koiPond" | "willow" | "bamboo" | "bush"
  | "lanternPost" | "lanternPole" | "stoneLantern" | "banner" | "umbrella";

export interface Placement {
  kind: PropKind;
  x: number;
  z: number;
  rot?: number;
  scale?: number;
}

type Local = Omit<Solid, "from" | "rot"> & { rot?: number };
const box = (hw: number, hd: number, y1: number, x = 0, z = 0, y0 = 0): Local => ({ x, z, hw, hd, y0, y1 });
const disc = (r: number, y1: number, x = 0, z = 0, y0 = 0): Local => ({ x, z, r, y0, y1 });
const canopy = (r: number, y0: number, y1: number): Local => ({ x: 0, z: 0, r, y0, y1, only: "camera" });

/** Ingombro di ogni oggetto nel suo riferimento (metri, prima di scala e rotazione). */
export const FOOTPRINTS: Record<PropKind, Local[]> = {
  house: [box(2.64, 2.3, 3.4), box(0.75, 0.25, 0.5, 0, 2.45), { ...box(3.2, 2.75, 5.6, 0, 0, 3), only: "camera" }],
  wallSide: [box(0.28, 6.55, 2.7)],
  parapet: [box(8.5, 0.24, 0.85)],
  loom: [box(1.2, 0.56, 1.9), box(1.14, 0.22, 0.7, 0, 0.74)],
  teaTable: [disc(0.62, 0.8), disc(0.24, 0.5, -0.98, 0.1), disc(0.24, 0.5, 0.98, -0.1)],
  photo: [box(0.62, 0.2, 1.95)],
  teaHouse: [box(3.55, 2.5, 3.3), box(1.12, 0.32, 0.3, 0, 2.5), { ...box(4.1, 2.75, 4.7, 0, 0, 3.1), only: "camera" }],
  calligraphyTable: [box(1.24, 0.6, 1.05)],
  clinic: [box(2.4, 1.9, 3.8), box(0.1, 0.25, 3.8, 2.4, 1.15), box(2.62, 0.35, 3.4, 0, 1.98), box(0.7, 0.4, 0.2, 0.6, 2.05)],
  deliveryBike: [box(0.86, 0.3, 1.12)],
  labPavilion: [box(4.12, 3.12, 4)],
  gardenWall: [box(3.92, 0.34, 2.8)],
  terminal: [disc(0.72, 1.7)],
  koiPond: [disc(3.2, 0.4)],
  willow: [disc(0.46, 2.4), canopy(1.9, 2.3, 4.6)],
  bamboo: [disc(0.84, 5)],
  bush: [disc(0.6, 1.1)],
  lanternPost: [disc(0.29, 2.6), { ...box(0.45, 0.2, 2.6, 0.5, 0, 1.8), only: "camera" }],
  lanternPole: [disc(0.21, 3.5)],
  stoneLantern: [disc(0.38, 1.7)],
  banner: [disc(0.29, 3.3), { ...box(0.35, 0.08, 3.3, 0.62, 0, 0.9) }],
  umbrella: [disc(0.62, 0.9)]
};

const p = (kind: PropKind, x: number, z: number, rot = 0, scale = 1): Placement => ({ kind, x, z, rot, scale });
const Q = Math.PI / 2;

/** Case del quartiere attorno alla scena: chiudono l'orizzonte oltre i passanti. */
const QUARTER: Placement[] = [
  ...[-19.2, -12.6, -5.8, 1.2, 8.0, 14.8].map((x, i) => p("house", x, 22.4 + (i % 2) * 0.5, Math.PI + (i - 2.5) * 0.02, 1 + (i % 3) * 0.05)),
  ...[-0.6, 6.6, 13.8].flatMap((z, i) => [p("house", -25.4 - (i % 2) * 0.6, z, Q + 0.03, 1.04), p("house", 25.4 + (i % 2) * 0.6, z + 0.6, -Q + 0.02, 1)]),
  p("willow", -20.8, 3.0, 0.5, 1.15), p("willow", 21.2, 10.6, 1.9, 1.1), p("willow", -9.2, 17.6, 1.2, 1.05), p("willow", 11.4, 17.8, 0.2, 1.12),
  p("bamboo", -20.4, 11.0), p("bamboo", 20.8, 3.4), p("bamboo", 4.6, 18.4)
];

const PLAZA: Placement[] = [
  ...QUARTER,
  p("clinic", -7.9, 7.3, Q),
  p("calligraphyTable", -5.4, 2.7, 0.2),
  p("teaHouse", 8.4, 6.3, -0.3),
  p("deliveryBike", 6.0, 1.6, -0.5),
  p("lanternPost", -7.4, 0.4),
  p("lanternPost", 9.6, 0.4, Math.PI),
  p("stoneLantern", -2.7, -3.6), p("stoneLantern", 2.7, -3.6), p("stoneLantern", -2.7, 4.6), p("stoneLantern", 2.7, 4.6),
  p("willow", -12, -2.4, 0.3, 1.1), p("willow", 9.6, -2.6, 1.1, 1.0), p("willow", 14.2, 1.4, 2.0, 0.92), p("willow", -14.4, 3.4, 0.8, 0.9),
  p("bush", -8.8, -2.6), p("bush", 6.4, -3.2), p("bush", 3.6, 8.6), p("bush", -4.2, 10.4),
  p("bamboo", 14.6, 9.8), p("bamboo", -13.2, 9.4),
  p("banner", 12.7, 2.6)
];

/** Fili di lanterne della festa: x del filo, poi le z dei pali che lo reggono. */
export const LANTERN_ROWS: ReadonlyArray<readonly [number, ...number[]]> = [
  [-3.9, -2.8, 2.6, 8.0],
  [4.0, -2.8, 1.9, 7.6]
];

export const LAYOUT: Record<ChapterId, Placement[]> = {
  alba: [
    ...QUARTER,
    p("wallSide", -8.3, 2.5), p("wallSide", 8.3, 2.5), p("parapet", 0, -3.7),
    p("loom", -3.4, 3.4, 0.25), p("teaTable", 3.0, 1.9), p("photo", -4.6, 0.6, 0.35),
    p("lanternPost", -7.3, 1.5), p("lanternPost", 7.3, 1.5, Math.PI),
    p("stoneLantern", -2.7, -2.7), p("stoneLantern", 2.7, -2.7), p("stoneLantern", -2.5, 6.2), p("stoneLantern", 2.5, 6.2),
    p("willow", -6.2, 7.0, 0.4, 1.0), p("bush", 6.9, 6.6), p("bush", -7.0, -2.4), p("bush", 7.0, -2.4), p("bush", 7.1, 4.2),
    p("willow", 13.2, 6.4, 1.2, 0.92), p("willow", -13.4, -1.8, 0.2, 1.1), p("bamboo", 11.2, -1.2), p("bamboo", -11, 4.6), p("banner", 10.4, 3.4)
  ],
  piazza: PLAZA,
  giardino: [
    ...QUARTER,
    p("koiPond", 6.0, -0.5), p("labPavilion", -6.7, 5.6, Q), p("terminal", -2.5, 7.4), p("loom", 6.2, 6.7, -0.25),
    p("gardenWall", -11.4, 5.6, Q),
    p("lanternPost", -7.4, -1.2), p("lanternPost", 9.6, 4.2, Math.PI),
    p("stoneLantern", -2.7, -3.6), p("stoneLantern", 2.6, -3.7), p("stoneLantern", -2.7, 4.4), p("stoneLantern", 2.7, 5.4),
    p("willow", -10.2, -2.6, 0.3, 1.1), p("willow", 10.4, -3.0, 1.3, 1.0), p("willow", 13.4, 6.4, 0.7, 0.9),
    p("bush", -5.4, -3.2), p("bush", 9.4, 8.8), p("bush", 3.6, 9.8), p("bamboo", 12.8, 1.4), p("bamboo", 11.6, 11.2), p("bamboo", -9.6, 11.4),
    p("banner", 11.6, 4.0)
  ],
  pioggia: [...PLAZA, p("umbrella", -3.4, -1.5, 0.6)],
  lanterne: [
    ...QUARTER,
    ...LANTERN_ROWS.flatMap(([x, ...zs]) => zs.map((z) => p("lanternPole", x, z))),
    p("loom", 0, 4.4, 0, 1.1), p("calligraphyTable", -5.7, 6.4, 0.3), p("gardenWall", 13.4, 4.5, -Q),
    p("lanternPost", -7.4, 1.5), p("lanternPost", 7.6, 1.2, Math.PI),
    p("stoneLantern", -2.7, -3.6), p("stoneLantern", 2.7, -3.6), p("stoneLantern", -3.0, 8.2), p("stoneLantern", 3.0, 8.2),
    p("willow", -12, -2.4, 0.3, 1.1), p("willow", -10.4, 8.8, 0.9, 0.95), p("willow", 9.8, -2.6, 1.2, 1.0),
    p("bush", -8.8, -2.6), p("bush", 6.8, -3.2), p("bush", 7.4, 8.6), p("bush", -8.0, 4.4),
    p("bamboo", 11.6, 9.8), p("bamboo", -13.6, 3.0), p("banner", 10.6, 1.8)
  ]
};

/** Case oltre il canale: guardano la scena da tutti i capitoli. */
export interface FarHouse {
  x: number;
  z: number;
  rot: number;
  width: number;
  depth: number;
  height: number;
}
export const FAR_HOUSES: readonly FarHouse[] = Array.from({ length: 6 }, (_, i) => ({
  x: -21 + i * 8.4, z: -15.5 - (i % 2) * 0.8, rot: (i - 2.5) * 0.03,
  width: 4.6 + (i % 2) * 0.8, depth: 4.2, height: 3.1 + (i % 3) * 0.35
}));
export const PAGODA = { x: 18, z: -21, scale: 1.1 } as const;

/** Argine e ponte: uguali in tutti i capitoli. Davanti all'argine non si passa. */
const CANAL: Solid = { from: "embankment", x: 0, z: -9.42, hw: 60, hd: 5, y0: 0, y1: 1.1 };
const BRIDGE: Solid = { from: "bridge", x: 0, z: -9, hw: 2.1, hd: 4.75, y0: 0, y1: 2.9 };

export function solidsOf(place: Placement): Solid[] {
  const s = place.scale ?? 1;
  const rot = place.rot ?? 0;
  const c = Math.cos(rot);
  const n = Math.sin(rot);
  return FOOTPRINTS[place.kind].map((local) => ({
    ...local,
    from: place.kind,
    x: place.x + (local.x * c + local.z * n) * s,
    z: place.z + (-local.x * n + local.z * c) * s,
    y0: local.y0 * s,
    y1: local.y1 * s,
    ...(local.r !== undefined
      ? { r: local.r * s }
      : { hw: (local.hw ?? 0) * s, hd: (local.hd ?? 0) * s, rot })
  }));
}

export function solidsFor(chapter: ChapterId): Solid[] {
  return [CANAL, BRIDGE, ...LAYOUT[chapter].flatMap(solidsOf)];
}

/* ------------------------------------------------------------------ passanti */

export type PasserId = "lin" | "bo" | "jia" | "rui";
export type BodyId = Exclude<CharacterId, "narrator"> | PasserId;

export interface Route {
  who: PasserId;
  speed: number;
  /** Tappe visitate in cerchio; fra l'una e l'altra il percorso evita gli ingombri. */
  stops: Point[];
}

const at = (x: number, z: number): Point => ({ x, z });

export const ROUTES: Record<ChapterId, Route[]> = {
  alba: [
    { who: "bo", speed: 0.85, stops: [at(-12, 10.2), at(0, 10.4), at(12.4, 10.2), at(10.2, 5.6), at(12.4, 10.2)] },
    { who: "lin", speed: 1.05, stops: [at(12, 11.3), at(-10.4, 11.3), at(-10.2, 8.2)] }
  ],
  piazza: [
    { who: "lin", speed: 1.1, stops: [at(-11.5, 0.8), at(11.8, -0.6), at(12, 0.4)] },
    { who: "bo", speed: 0.85, stops: [at(1.4, 10), at(1.4, -1.2), at(-9.6, -1), at(-1.4, 6.8)] },
    { who: "jia", speed: 1.2, stops: [at(12.8, 10.6), at(2, 6.4), at(3.4, -0.6), at(-1.2, 2.6)] }
  ],
  giardino: [
    { who: "jia", speed: 1.1, stops: [at(-1.2, 9.8), at(0.8, -3.2), at(-8.4, -1.8), at(0.4, 5.4)] },
    { who: "rui", speed: 0.8, stops: [at(9, 10), at(9.4, 5.6), at(1.4, 6.4), at(1.6, 10.2)] }
  ],
  pioggia: [
    { who: "rui", speed: 1.25, stops: [at(-11.5, 0.8), at(11.8, -0.6)] },
    { who: "lin", speed: 1.3, stops: [at(1.4, 9.4), at(1.4, 0.4), at(12, 0.6), at(2.2, 6.4)] }
  ],
  lanterne: [
    { who: "lin", speed: 0.8, stops: [at(-10, -0.8), at(10.8, -0.8)] },
    { who: "bo", speed: 0.75, stops: [at(10, 10), at(-6.4, 9.6), at(-9.6, 6.6), at(-1.5, 7.2)] },
    { who: "rui", speed: 0.9, stops: [at(9.4, 6.8), at(4.8, -1.8), at(-6.4, -1.6), at(-1.4, 0.4), at(6.4, 3.4)] }
  ]
};

/** I passanti possono allontanarsi un po' oltre i limiti di Mei. */
export function crowdBounds(chapter: Chapter): Bounds {
  const { minX, maxX, minZ, maxZ } = chapter.bounds;
  return { minX: minX - 5, maxX: maxX + 5, minZ, maxZ: maxZ + 3.5 };
}

/** Chi compare in un capitolo: i modelli da caricare prima di entrarci. */
export function bodiesOf(chapter: Chapter): BodyId[] {
  const actors = chapter.actors.map((actor) => actor.character).filter((id) => id !== "narrator") as BodyId[];
  return [...new Set<BodyId>(["mei", ...actors, ...ROUTES[chapter.id].map((route) => route.who)])];
}
