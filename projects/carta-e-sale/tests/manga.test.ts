import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { CHAPTERS, ENDINGS } from "../src/data/story";
import { loadMode, saveMode } from "../src/game/save";
import {
  CHAPTER_PLATES,
  ENDING_PLATES,
  INSERT_PLATES,
  MANGA_PLATE_FILES,
  TITLE_PLATE,
  plateAnchor,
  plateForChapter
} from "../src/manga/plates";
import {
  SPRITE_CHARACTERS,
  SPRITE_MOODS,
  isSpriteCharacter,
  mangaAsset,
  moodForNode,
  spriteFile
} from "../src/manga/sprites";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = join(ROOT, "public");

function assetPath(relative: string): string {
  return join(PUBLIC, relative);
}

/** Legge dimensioni da un WebP lossy (VP8) o esteso (VP8X). */
function webpSize(file: string): { width: number; height: number; animated: boolean } {
  const buf = readFileSync(file);
  expect(buf.toString("ascii", 0, 4), `${file} RIFF`).toBe("RIFF");
  expect(buf.toString("ascii", 8, 12), `${file} WEBP`).toBe("WEBP");
  const chunk = buf.toString("ascii", 12, 16);
  if (chunk === "VP8 ") {
    expect(buf[23]).toBe(0x9d);
    expect(buf[24]).toBe(0x01);
    expect(buf[25]).toBe(0x2a);
    return {
      width: buf.readUInt16LE(26) & 0x3fff,
      height: buf.readUInt16LE(28) & 0x3fff,
      animated: false
    };
  }
  if (chunk === "VP8X") {
    const flags = buf[20];
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { width, height, animated: Boolean(flags & 0x02) };
  }
  throw new Error(`unsupported WebP chunk ${chunk} in ${file}`);
}

describe("manga edition — plates and hotspots", () => {
  it("maps every chapter hotspot to a point inside its plate", () => {
    let mapped = 0;
    for (const chapter of CHAPTERS) {
      const plate = plateForChapter(chapter.id);
      expect(plate.file).toBe(`manga/plate-${chapter.id}.webp`);
      const anchors = Object.entries(plate.anchors);
      for (const hotspot of chapter.hotspots) {
        const anchor = plateAnchor(chapter.id, hotspot.id);
        expect(anchor, `${chapter.id}/${hotspot.id} missing anchor`).not.toBeNull();
        expect(anchor!.x).toBeGreaterThanOrEqual(4);
        expect(anchor!.x).toBeLessThanOrEqual(96);
        expect(anchor!.y).toBeGreaterThanOrEqual(4);
        expect(anchor!.y).toBeLessThanOrEqual(96);
        mapped += 1;
      }
      // gli hotspot della tavola non si sovrappongono (distanza minima in %)
      for (let i = 0; i < anchors.length; i += 1) {
        for (let j = i + 1; j < anchors.length; j += 1) {
          const a = anchors[i][1];
          const b = anchors[j][1];
          expect(Math.hypot(a.x - b.x, a.y - b.y), `${chapter.id} anchor ${i}/${j}`).toBeGreaterThanOrEqual(6);
        }
      }
      expect(anchors.length).toBe(chapter.hotspots.length);
    }
    expect(mapped).toBe(20);
    expect(plateAnchor("bassaMarea", "non-esiste")).toBeNull();
  });

  it("ships every ink plate at 1280x720 within the payload budget", () => {
    expect(MANGA_PLATE_FILES.length).toBe(13);
    expect(MANGA_PLATE_FILES).toContain(TITLE_PLATE);
    for (const file of Object.values(INSERT_PLATES)) expect(MANGA_PLATE_FILES).toContain(file);
    for (const id of Object.keys(ENDINGS)) expect(ENDING_PLATES[id as keyof typeof ENDING_PLATES]).toBeTruthy();
    let total = 0;
    for (const file of MANGA_PLATE_FILES) {
      const full = assetPath(file);
      expect(existsSync(full), `${file} exists`).toBe(true);
      const size = statSync(full).size;
      total += size;
      expect(size, `${file} size`).toBeGreaterThan(30_000);
      expect(size, `${file} size`).toBeLessThan(320_000);
      const dims = webpSize(full);
      expect(dims.width, `${file} width`).toBe(1280);
      expect(dims.height, `${file} height`).toBe(720);
      expect(dims.animated, `${file} static`).toBe(false);
    }
    expect(CHAPTER_PLATES.bassaMarea.sfx?.length).toBeGreaterThan(0);
    expect(total).toBeLessThan(2_900_000);
  });
});

describe("manga edition — sprites and moods", () => {
  it("ships two ink moods for each character within budget", () => {
    let total = 0;
    for (const character of SPRITE_CHARACTERS) {
      for (const mood of SPRITE_MOODS) {
        const relative = spriteFile(character, mood);
        expect(relative).toBe(`manga/sprites/sprite-${character}-${mood}.webp`);
        const full = assetPath(relative);
        expect(existsSync(full), `${relative} exists`).toBe(true);
        const size = statSync(full).size;
        total += size;
        expect(size, `${relative} size`).toBeGreaterThan(4_000);
        expect(size, `${relative} size`).toBeLessThan(60_000);
        const dims = webpSize(full);
        expect(dims.width).toBeGreaterThan(60);
        expect(dims.height).toBeGreaterThan(dims.width);
      }
    }
    expect(total).toBeLessThan(400_000);
    expect(isSpriteCharacter("narrator")).toBe(false);
    expect(isSpriteCharacter("vittoria")).toBe(true);
    expect(mangaAsset(spriteFile("ada", "warm"))).toContain("manga/sprites/sprite-ada-warm.webp");
  });

  it("picks warm moods for the last chapters and gentle lines", () => {
    const plain = {
      id: "x",
      speaker: "vittoria" as const,
      text: { it: "Mamma. Sono tornata.", en: "Mum. I'm back." }
    };
    expect(moodForNode(plain, "bassaMarea")).toBe("neutral");
    expect(moodForNode(plain, "paese")).toBe("neutral");
    expect(moodForNode(plain, "tavola")).toBe("warm");
    expect(moodForNode(plain, "ultimaGuardia")).toBe("warm");
    const gentle = {
      ...plain,
      text: { it: "Grazie, Lia.", en: "Thank you, Lia." }
    };
    expect(moodForNode(gentle, "bassaMarea")).toBe("warm");
    expect(moodForNode(null, "bassaMarea")).toBe("neutral");
  });

  it("keeps the total manga payload lighter than the 3D kit plus backdrops", () => {
    let mangaBytes = 0;
    const walk = (relative: string): void => {
      const full = assetPath(relative);
      if (!existsSync(full)) return;
      const stat = statSync(full);
      if (stat.isDirectory()) {
        for (const entry of readdir(relative)) walk(`${relative}/${entry}`);
      } else {
        mangaBytes += stat.size;
      }
    };
    walk("manga");
    expect(mangaBytes).toBeGreaterThan(1_000_000);
    expect(mangaBytes).toBeLessThan(3_000_000);
  });
});

function readdir(relative: string): string[] {
  return readdirSync(assetPath(relative));
}

describe("manga edition — preference and service worker", () => {
  const originalWindow = (globalThis as { window?: unknown }).window;

  afterEach(() => {
    if (originalWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = originalWindow;
  });

  it("defaults to 3D, ignores junk and persists the manga preference", () => {
    delete (globalThis as { window?: unknown }).window;
    expect(loadMode()).toBe("3d");
    expect(() => saveMode("manga")).not.toThrow();

    const store = new Map<string, string>();
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
        removeItem: (key: string) => void store.delete(key)
      }
    };
    expect(loadMode()).toBe("3d");
    saveMode("manga");
    expect(store.get("carta.mode.v1")).toBe("manga");
    expect(loadMode()).toBe("manga");
    store.set("carta.mode.v1", "sconosciuto");
    expect(loadMode()).toBe("3d");
    saveMode("3d");
    expect(loadMode()).toBe("3d");
  });

  it("warms the manga assets only on request, never the 3D kit by default", () => {
    const sw = readFileSync(join(PUBLIC, "sw.js"), "utf8");
    expect(sw).toContain('type === "warm-manga"');
    expect(sw).toContain('"./manga/manifest.json"');
    expect(sw).toContain('"./manga/plate-title.webp"');
    expect(sw).toContain("MANGA_CHARACTERS");
    expect(sw).not.toContain('LIGHT_ASSETS = [\n  "./manga');
  });
});
