import type { ChapterId, CharacterId, StoryNode } from "../data/types";

/**
 * EDIZIONE MANGA — ritratti dei personaggi e helper asset.
 * Sprite resi da Blender (blender/render_manga.py) e passati all'inchiostro
 * (blender/manga_ink.py): due pose/umori per ciascuno dei cinque personaggi.
 */
export type SpriteMood = "neutral" | "warm";

export const SPRITE_CHARACTERS: CharacterId[] = ["nella", "sami", "rosa", "mira", "teo"];
export const SPRITE_MOODS: SpriteMood[] = ["neutral", "warm"];

export function mangaAsset(path: string): string {
  const base = (import.meta.env.BASE_URL || "./").replace(/\/?$/, "/");
  const relative = `${base}${path.replace(/^\/+/, "")}`;
  if (typeof document !== "undefined" && document.baseURI) {
    try {
      return new URL(relative, document.baseURI).href;
    } catch {
      return relative;
    }
  }
  return relative;
}

export function isSpriteCharacter(id: CharacterId): boolean {
  return SPRITE_CHARACTERS.includes(id);
}

export function spriteFile(character: CharacterId, mood: SpriteMood): string {
  return `manga/sprites/sprite-${character}-${mood}.webp`;
}

export function spriteUrl(character: CharacterId, mood: SpriteMood): string {
  return mangaAsset(spriteFile(character, mood));
}

/** Sceglie l'umore dello sprite in base al momento narrativo del nodo. */
export function moodForNode(node: StoryNode | null, chapter: ChapterId): SpriteMood {
  if (!node) return "neutral";
  if (chapter === "primaGelata" || chapter === "disgelo") return "warm";
  const text = `${node.text.it} ${node.text.en}`.toLowerCase();
  if (/(sorris|grazie|tè|caldo|fior|abbracc|love|smile|thank|warm|bloom|tea)/.test(text)) {
    return "warm";
  }
  return "neutral";
}
