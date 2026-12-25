import type { ChapterId, CharacterId, StoryNode } from "../data/types";

/**
 * EDIZIONE MANGA — ritratti dei personaggi e helper asset.
 *
 * Gli sprite sono PNG resi da Blender (blender/render_manga.py) e passati
 * all'inchiostro (blender/manga_ink.py): due pose/umori per ciascuno dei sei
 * personaggi. Ada non ha parole: il suo balloon resta muto (gestito via CSS).
 */
export type SpriteMood = "neutral" | "warm";

export const SPRITE_CHARACTERS: CharacterId[] = ["vittoria", "ada", "rina", "elia", "nino", "lia"];
export const SPRITE_MOODS: SpriteMood[] = ["neutral", "warm"];

/** URL assoluto di un asset manga, risolto rispetto a document.baseURI. */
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
  if (chapter === "tavola" || chapter === "ultimaGuardia") return "warm";
  const text = `${node.text.it} ${node.text.en}`.toLowerCase();
  if (/(sorris|grazie|ciao|abbracc|stringe la mano|love|smile|thank|hello|warm|gentle)/.test(text)) {
    return "warm";
  }
  return "neutral";
}
