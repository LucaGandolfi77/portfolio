import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const GLB = join(ROOT, "public", "models", "kit-punto-linea.glb");

interface GlbJson {
  nodes: Array<{ name?: string; mesh?: number }>;
  meshes: Array<{ primitives: Array<{ attributes?: Record<string, number>; indices?: number; material?: number }> }>;
  materials: Array<{ name?: string; pbrMetallicRoughness?: { baseColorTexture?: unknown }; normalTexture?: unknown; emissiveFactor?: number[] }>;
  accessors: Array<{ count: number }>;
  images?: Array<{ mimeType?: string; name?: string }>;
  animations?: unknown[];
}

function readGlb(): { json: GlbJson; bytes: Buffer } {
  const buf = readFileSync(GLB);
  expect(buf.toString("ascii", 0, 4)).toBe("glTF");
  const version = buf.readUInt32LE(4);
  expect(version).toBe(2);
  const length = buf.readUInt32LE(8);
  expect(length).toBe(buf.length);
  const jsonLen = buf.readUInt32LE(12);
  expect(buf.toString("ascii", 16, 20)).toBe("JSON");
  return { json: JSON.parse(buf.toString("utf8", 20, 20 + jsonLen)), bytes: buf };
}

describe("Blender diorama kit", () => {
  const { json, bytes } = readGlb();
  const names = json.nodes.map((n) => n.name).filter(Boolean) as string[];

  it("ships every static and interactive diorama node", () => {
    for (const name of [
      "room-shell", "shelves", "radio-desk", "stove", "bed", "valise", "rug",
      "telegraph-key", "lamp-bulb", "valve-glow-1", "valve-glow-2", "valve-glow-3",
      "steam", "stove-glow", "briciola", "viola"
    ]) {
      expect(names, name).toContain(name);
    }
  });

  it("keeps the GLB within the mobile payload and triangle budget", () => {
    expect(bytes.length).toBeGreaterThan(400 * 1024);
    expect(bytes.length).toBeLessThan(2.6 * 1024 * 1024);
    const tris = json.meshes.reduce(
      (sum, mesh) => sum + mesh.primitives.reduce((s, p) => s + (p.indices !== undefined ? json.accessors[p.indices].count / 3 : 0), 0),
      0
    );
    expect(tris).toBeGreaterThan(25_000);
    expect(tris).toBeLessThan(60_000);
    expect(json.images?.length).toBeGreaterThanOrEqual(6);
    for (const image of json.images ?? []) expect(image.mimeType).toBe("image/png");
  });

  it("includes retintable and emissive materials plus baked AO vertex colours", () => {
    const mats = new Set(json.materials.map((m) => m.name));
    for (const name of ["wall", "wood", "wood_dark", "brass", "iron", "glass_window", "lamp_glow", "valve_glow", "fire_glow", "wool_red", "skin", "hair", "cat_fur", "steam"]) {
      expect(mats.has(name), name).toBe(true);
    }
    const lit = json.materials.filter((m) => m.emissiveFactor && m.emissiveFactor.some((v) => v > 0.1));
    expect(lit.length).toBeGreaterThanOrEqual(3);
    const withColor = json.meshes.flatMap((m) => m.primitives).filter((p) => p.attributes && "COLOR_0" in p.attributes);
    expect(withColor.length).toBeGreaterThanOrEqual(5);
    expect(json.materials.some((m) => m.pbrMetallicRoughness?.baseColorTexture && m.normalTexture)).toBe(true);
  });

  it("has no cameras, lights or stray animation clips", () => {
    expect(json.animations ?? []).toHaveLength(0);
    expect((json as unknown as { cameras?: unknown[] }).cameras ?? []).toHaveLength(0);
  });
});
