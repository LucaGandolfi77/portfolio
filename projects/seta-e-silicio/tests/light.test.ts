import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHAPTERS } from "../src/data/story";
import { BAKED, LIGHT_VOLUME, lampsOf, lightKey, lightScene } from "../src/world/lightscene";

/** Dimensioni di un WebP (VP8 o VP8L). */
function webpSize(file: string): [number, number] {
  const b = readFileSync(file);
  const kind = b.toString("ascii", 12, 16);
  if (kind === "VP8L") {
    const bits = b.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  if (kind === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

describe("luce precalcolata", () => {
  it.each(BAKED.map((id) => [id]))("%s: è aggiornata alla disposizione (altrimenti `npm run light`)", (id) => {
    const chapter = CHAPTERS.find((entry) => entry.id === id)!;
    const meta = JSON.parse(readFileSync(`public/light/${id}.json`, "utf8")) as { key: string; ground: number; volume: number };
    expect(meta.key).toBe(lightKey(lightScene(chapter)));
    expect(meta.ground).toBeGreaterThan(0);
    expect(meta.volume).toBeGreaterThan(0);
    const [nx, ny, nz] = LIGHT_VOLUME.size;
    expect(webpSize(`public/light/${id}-volume.webp`)).toEqual([nx * ny, nz * 6]);
    expect(webpSize(`public/light/${id}-ground.webp`)).toEqual([1024, 512]);
  });

  it("i file sono nell'elenco che resta disponibile senza rete", () => {
    const sw = readFileSync("public/sw.js", "utf8");
    for (const id of BAKED) {
      for (const file of [`light/${id}.json`, `light/${id}-ground.webp`, `light/${id}-volume.webp`]) {
        expect(existsSync(`public/${file}`)).toBe(true);
        expect(sw).toContain(`"./${file}"`);
      }
    }
  });

  it("ogni lampada sta sopra il selciato e dentro il volume calcolato", () => {
    for (const { id } of CHAPTERS) {
      for (const lamp of lampsOf(id)) {
        [lamp.x, lamp.y, lamp.z].forEach((value, axis) => {
          const min = LIGHT_VOLUME.min[axis];
          expect(value).toBeGreaterThan(min);
          expect(value).toBeLessThan(min + LIGHT_VOLUME.step[axis] * (LIGHT_VOLUME.size[axis] - 1));
        });
      }
    }
  });
});
