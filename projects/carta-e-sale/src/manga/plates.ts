import type { ChapterId, EndingId } from "../data/types";

/**
 * EDIZIONE MANGA — tavole dei capitoli, inserti e finali.
 *
 * Ogni hotspot di src/data/story.ts è ancorato a un punto visivo della tavola
 * (percentuali 0..100 del riquadro, con area toccabile minima di 44px gestita
 * dal CSS). Se un hotspot non fosse mappato, MangaStage lo mostra in una fila
 * di cartigli in basso: la storia resta sempre giocabile.
 */
export interface PlateAnchor {
  x: number;
  y: number;
}

export interface PlateSfx {
  text: string;
  x: number;
  y: number;
  rotate: number;
}

export interface PlateDef {
  id: string;
  /** Percorso relativo a public/ (senza slash iniziale). */
  file: string;
  /** hotspot id → punto della tavola in percentuale */
  anchors: Record<string, PlateAnchor>;
  sfx?: PlateSfx[];
}

export const TITLE_PLATE = "manga/plate-title.webp";

export const CHAPTER_PLATES: Record<ChapterId, PlateDef> = {
  bassaMarea: {
    id: "bassaMarea",
    file: "manga/plate-bassaMarea.webp",
    anchors: {
      faro: { x: 48, y: 28 },
      casa: { x: 23, y: 52 },
      ada: { x: 32, y: 65 },
      lia: { x: 52, y: 74 }
    },
    sfx: [
      { text: "CRAA", x: 76, y: 20, rotate: -10 },
      { text: "TOC TOC", x: 36, y: 83, rotate: 5 }
    ]
  },
  paese: {
    id: "paese",
    file: "manga/plate-paese.webp",
    anchors: {
      rina: { x: 16, y: 56 },
      barattoli: { x: 10, y: 72 },
      nino: { x: 68, y: 56 },
      elia: { x: 50, y: 73 },
      lia: { x: 40, y: 66 }
    },
    sfx: [
      { text: "CRAA", x: 30, y: 17, rotate: 8 },
      { text: "TIC TAC", x: 82, y: 36, rotate: -6 }
    ]
  },
  temporale: {
    id: "temporale",
    file: "manga/plate-temporale.webp",
    anchors: {
      ada: { x: 30, y: 65 },
      lia: { x: 45, y: 68 },
      nino: { x: 66, y: 68 },
      lanterna: { x: 46, y: 20 },
      giornale: { x: 18, y: 82 }
    },
    sfx: [
      { text: "SSSSS…", x: 18, y: 24, rotate: -12 },
      { text: "TUUU", x: 72, y: 16, rotate: 8 }
    ]
  },
  tavola: {
    id: "tavola",
    file: "manga/plate-tavola.webp",
    anchors: {
      tavola: { x: 56, y: 60 },
      ada: { x: 32, y: 68 },
      lia: { x: 44, y: 65 },
      elia: { x: 72, y: 68 },
      mensola: { x: 14, y: 72 }
    },
    sfx: [
      { text: "FLAASH", x: 59, y: 36, rotate: -8 },
      { text: "TOC", x: 33, y: 82, rotate: 6 }
    ]
  },
  ultimaGuardia: {
    id: "ultimaGuardia",
    file: "manga/plate-ultimaGuardia.webp",
    anchors: {
      ada: { x: 42, y: 66 },
      lia: { x: 62, y: 63 },
      elia: { x: 70, y: 69 },
      ultima: { x: 50, y: 57 }
    },
    sfx: [
      { text: "TOC TOC TOC", x: 34, y: 82, rotate: 5 },
      { text: "FLAASH", x: 64, y: 26, rotate: -8 }
    ]
  }
};

export const ENDING_PLATES: Record<EndingId, string> = {
  archive: "manga/plate-ending-archive.webp",
  release: "manga/plate-ending-release.webp",
  community: "manga/plate-ending-community.webp"
};

export const INSERT_PLATES: Record<"jars" | "lens" | "fortune" | "lantern", string> = {
  jars: "manga/plate-insert-barattoli.webp",
  lens: "manga/plate-insert-lente.webp",
  fortune: "manga/plate-insert-fortuna.webp",
  lantern: "manga/plate-insert-lanterna.webp"
};

/** Tutte le tavole prodotte da blender/render_manga.py + manga_ink.py. */
export const MANGA_PLATE_FILES: string[] = [
  TITLE_PLATE,
  ...Object.values(CHAPTER_PLATES).map((plate) => plate.file),
  ...Object.values(INSERT_PLATES),
  ...Object.values(ENDING_PLATES)
];

export function plateForChapter(id: ChapterId): PlateDef {
  return CHAPTER_PLATES[id];
}

export function plateAnchor(chapter: ChapterId, hotspotId: string): PlateAnchor | null {
  return CHAPTER_PLATES[chapter]?.anchors[hotspotId] ?? null;
}
