import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Guardia anti-drift kit ↔ codice: i nodi del GLB devono corrispondere
 * esattamente alle factory di props.ts e alle parti di characters.ts.
 */
const GLB = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "public",
  "models",
  "kit-punta-sale.glb"
);

interface GlbMaterial {
  name?: string;
  pbrMetallicRoughness?: {
    baseColorTexture?: { index: number };
    baseColorFactor?: number[];
  };
  normalTexture?: { index: number };
}

interface GlbJson {
  nodes: Array<{ name?: string }>;
  materials: GlbMaterial[];
  images?: Array<{ name?: string }>;
  textures?: unknown[];
  accessors: Array<{ count: number }>;
  meshes: Array<{
    primitives: Array<{ attributes?: Record<string, number>; indices: number; material?: number }>;
  }>;
}

function readGlb(): GlbJson {
  const buf = readFileSync(GLB);
  expect(buf.toString("ascii", 0, 4)).toBe("glTF");
  const jsonLength = buf.readUInt32LE(12);
  expect(buf.toString("ascii", 16, 20)).toBe("JSON");
  return JSON.parse(buf.toString("utf8", 20, 20 + jsonLength)) as GlbJson;
}

const PROP_NAMES = [
  "lighthouse",
  "keeperHouse",
  "lensWorkshop",
  "shop",
  "pier",
  "gozzo",
  "fortune",
  "saltPan",
  "bench",
  "netRack",
  "crates",
  "jarShelf",
  "lantern",
  "lampPost",
  "rocks",
  "seaGrass",
  "gulls",
  "driftwood",
  "clothesline",
  "buoys",
  "signpost",
  "tidePools"
];

const CHAR_IDS = ["vittoria", "ada", "rina", "elia", "nino", "lia"];
const CHAR_PARTS = ["torso", "head", "arm", "leg"];
const CHAR_NAMES = CHAR_IDS.flatMap((id) =>
  CHAR_PARTS.map((part) => `char-${id}-${part}`)
).concat("char-vittoria-satchel", "char-lia-torch");

describe("Blender kit (kit-punta-sale.glb)", () => {
  const glb = readGlb();
  const nodeNames = glb.nodes.map((node) => node.name).filter(Boolean) as string[];

  it("contains exactly the prop and character-part nodes the code looks up", () => {
    expect([...nodeNames].sort()).toEqual([...PROP_NAMES, ...CHAR_NAMES].sort());
  });

  it("keeps the retintable material names", () => {
    const materialNames = glb.materials.map((material) => material.name);
    for (const name of [
      "accent",
      "wall",
      "roof",
      "stone",
      "foliage",
      "cloth",
      "cloth2",
      "skin",
      "hair",
      "pants",
      "lamp_glow",
      "salt"
    ]) {
      expect(materialNames).toContain(name);
    }
  });

  it("carries baked AO in COLOR_0 on every primitive", () => {
    const primitives = glb.meshes.flatMap((mesh) => mesh.primitives);
    expect(primitives.length).toBeGreaterThan(0);
    for (const primitive of primitives) {
      expect(primitive.attributes?.COLOR_0).toBeTypeOf("number");
    }
  });

  it("carries box-projected UVs and the PBR detail/normal texture families", () => {
    const primitives = glb.meshes.flatMap((mesh) => mesh.primitives);
    for (const primitive of primitives) {
      expect(primitive.attributes?.TEXCOORD_0).toBeTypeOf("number");
    }
    const images = (glb.images ?? []).map((image) => image.name ?? "");
    expect(glb.textures?.length ?? 0).toBeGreaterThanOrEqual(12);
    for (const family of ["plaster", "stone", "roof", "wood", "fabric", "paper"]) {
      expect(images).toContain(`detail_${family}`);
      expect(images).toContain(`normal_${family}`);
    }
  });

  it("stays within the mobile-friendly triangle and size budget", () => {
    const tris = glb.meshes
      .flatMap((mesh) => mesh.primitives)
      .reduce((sum, primitive) => sum + glb.accessors[primitive.indices].count / 3, 0);
    expect(tris).toBeGreaterThanOrEqual(60_000);
    expect(tris).toBeLessThanOrEqual(140_000);
    expect(readFileSync(GLB).length).toBeLessThan(3_000_000);
  });

  it("keeps the refined island materials (terracotta, copper, brass, glass lenses)", () => {
    const materialNames = glb.materials.map((material) => material.name);
    for (const name of ["terracotta", "copper", "brass", "glass_lens", "paint_blue", "salt"]) {
      expect(materialNames).toContain(name);
    }
  });

  it("keeps the retintable base colours as factors on textured materials", () => {
    for (const name of ["accent", "wall", "roof", "stone", "cloth", "cloth2", "pants", "wood"]) {
      const material = glb.materials.find((entry) => entry.name === name);
      expect(material, name).toBeDefined();
      const pbr = material?.pbrMetallicRoughness;
      expect(pbr?.baseColorFactor, name).toBeDefined();
      expect(pbr?.baseColorTexture, name).toBeDefined();
      expect(material?.normalTexture, name).toBeDefined();
    }
  });
});
