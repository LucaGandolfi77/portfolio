import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PUB = join(ROOT, "public");

function webpSize(file: string): { width: number; height: number } {
  const b = readFileSync(file);
  expect(b.toString("ascii", 0, 4)).toBe("RIFF");
  expect(b.toString("ascii", 8, 12)).toBe("WEBP");
  const chunk = b.toString("ascii", 12, 16);
  if (chunk === "VP8X") {
    return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
  }
  if (chunk === "VP8L") {
    const bits = b.readUInt32LE(21);
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
  }
  // lossy "VP8 ": dimensions after start code 9d 01 2a at offset 23
  const w = b.readUInt16LE(26) & 0x3fff;
  const h = b.readUInt16LE(28) & 0x3fff;
  return { width: w, height: h };
}

function pngSize(file: string): { width: number; height: number } {
  const b = readFileSync(file);
  expect(b.toString("ascii", 1, 4)).toBe("PNG");
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

const BACKDROPS = ["title", "notte1", "notte2", "notte3", "notte4", "notte5"];
const ENVS = ["sereno", "notte", "tempesta", "alba"];

describe("art and PWA assets", () => {
  it("ships all Cycles backdrops at 1280x720 and mobile variants at 960x540", () => {
    for (const name of BACKDROPS) {
      const full = join(PUB, "art", `backdrop-${name}.webp`);
      const small = join(PUB, "art", `backdrop-${name}-sm.webp`);
      expect(existsSync(full), full).toBe(true);
      expect(existsSync(small), small).toBe(true);
      expect(webpSize(full)).toEqual({ width: 1280, height: 720 });
      expect(webpSize(small)).toEqual({ width: 960, height: 540 });
      const size = statSync(full).size;
      expect(size).toBeGreaterThan(70_000);
      expect(size).toBeLessThan(900_000);
      expect(statSync(small).size).toBeLessThan(size);
    }
  });

  it("ships the four environment maps and generated ground textures", () => {
    for (const env of ENVS) {
      const file = join(PUB, "art", `env-${env}.webp`);
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size).toBeGreaterThan(1500);
      expect(statSync(file).size).toBeLessThan(250_000);
    }
    for (const extra of ["ground-detail.webp", "ground-normal.webp"]) {
      expect(existsSync(join(PUB, "art", extra)), extra).toBe(true);
    }
  });

  it("ships icons and the Open Graph image generated from icon.svg", () => {
    expect(pngSize(join(PUB, "icons", "icon-192.png"))).toEqual({ width: 192, height: 192 });
    expect(pngSize(join(PUB, "icons", "icon-512.png"))).toEqual({ width: 512, height: 512 });
    expect(pngSize(join(PUB, "icons", "icon-maskable-512.png"))).toEqual({ width: 512, height: 512 });
    expect(pngSize(join(PUB, "icons", "apple-touch-icon.png"))).toEqual({ width: 180, height: 180 });
    expect(pngSize(join(PUB, "icons", "og-1200x630.png"))).toEqual({ width: 1200, height: 630 });
    expect(readFileSync(join(PUB, "icon.svg"), "utf8")).toContain("<svg");
  });

  it("keeps the whole public payload light enough for offline mobile", () => {
    const files = [
      ...BACKDROPS.flatMap((n) => [`art/backdrop-${n}.webp`, `art/backdrop-${n}-sm.webp`]),
      ...ENVS.map((n) => `art/env-${n}.webp`),
      "models/kit-punto-linea.glb"
    ];
    const total = files.reduce((sum, f) => sum + statSync(join(PUB, f)).size, 0);
    expect(total).toBeGreaterThan(2 * 1024 * 1024);
    expect(total).toBeLessThan(9 * 1024 * 1024);
  });
});
