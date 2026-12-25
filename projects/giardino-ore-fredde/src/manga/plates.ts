import type { ChapterId, EndingId } from "../data/types";

/**
 * EDIZIONE MANGA — tavole dei capitoli, inserti e finali.
 * Ogni hotspot di src/data/story.ts è ancorato a un punto visivo della tavola
 * (percentuali 0..100); MangaStage mostra gli eventuali mancanti in una fila
 * di cartigli in basso.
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
  file: string;
  anchors: Record<string, PlateAnchor>;
  sfx?: PlateSfx[];
}

export const TITLE_PLATE = "manga/plate-title.webp";

export const CHAPTER_PLATES: Record<ChapterId, PlateDef> = {
  ultimaEstate: {
    id: "ultimaEstate",
    file: "manga/plate-ultimaEstate.webp",
    anchors: {
      serra: { x: 30, y: 50 },
      pero: { x: 58, y: 36 },
      sami: { x: 86, y: 64 },
      mira: { x: 64, y: 64 }
    },
    sfx: [
      { text: "FRUSCIO", x: 78, y: 20, rotate: -8 },
      { text: "BZZZ…", x: 16, y: 34, rotate: 6 }
    ]
  },
  vendemmiaApi: {
    id: "vendemmiaApi",
    file: "manga/plate-vendemmiaApi.webp",
    anchors: {
      arnie: { x: 64, y: 52 },
      rosa: { x: 26, y: 68 },
      teo: { x: 88, y: 72 },
      cassetta: { x: 44, y: 64 }
    },
    sfx: [
      { text: "BZZZ", x: 74, y: 24, rotate: -10 },
      { text: "TIC…", x: 20, y: 30, rotate: 6 }
    ]
  },
  oraFredda: {
    id: "oraFredda",
    file: "manga/plate-oraFredda.webp",
    anchors: {
      serra: { x: 32, y: 46 },
      panchina: { x: 24, y: 66 },
      pero: { x: 56, y: 36 },
      funicolare: { x: 86, y: 64 }
    },
    sfx: [
      { text: "FRUSCIO", x: 16, y: 24, rotate: -10 },
      { text: "TOC", x: 62, y: 84, rotate: 5 }
    ]
  },
  primaGelata: {
    id: "primaGelata",
    file: "manga/plate-primaGelata.webp",
    anchors: {
      serra: { x: 30, y: 48 },
      arnie: { x: 68, y: 58 },
      panchina: { x: 24, y: 66 },
      pero: { x: 58, y: 36 }
    },
    sfx: [
      { text: "CRIK…", x: 78, y: 24, rotate: 6 },
      { text: "SSSS…", x: 20, y: 30, rotate: -8 }
    ]
  },
  disgelo: {
    id: "disgelo",
    file: "manga/plate-disgelo.webp",
    anchors: {
      serra: { x: 28, y: 48 },
      arnie: { x: 66, y: 58 },
      panchina: { x: 24, y: 68 },
      pero: { x: 58, y: 34 },
      funicolare: { x: 86, y: 64 }
    },
    sfx: [
      { text: "FRUSCIO", x: 74, y: 22, rotate: -6 },
      { text: "CIP", x: 22, y: 34, rotate: 8 }
    ]
  }
};

export const ENDING_PLATES: Record<EndingId, string> = {
  open: "manga/plate-ending-open.webp",
  rest: "manga/plate-ending-rest.webp",
  sown: "manga/plate-ending-sown.webp"
};

export const INSERT_PLATES: Record<"cups" | "seeds" | "hives" | "frost", string> = {
  cups: "manga/plate-insert-tazze.webp",
  seeds: "manga/plate-insert-semi.webp",
  hives: "manga/plate-insert-arnie.webp",
  frost: "manga/plate-insert-gelo.webp"
};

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
