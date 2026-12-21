import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Guardia anti-drift kit ↔ codice: i nodi del GLB devono corrispondere
 * esattamente alle factory di props.ts e alle parti di characters.ts.
 * Se si rinomina una factory o un nodo senza aggiornare l'altra parte,
 * il runtime ricadrebbe in silenzio sul procedurale: qui si rompe il test.
 */
const GLB = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "public",
  "models",
  "kit-aurora.glb"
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
  meshes: Array<{
    primitives: Array<{ attributes?: Record<string, number>; material?: number }>;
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
  "cinemaFacade",
  "marqueeSign",
  "ticketBooth",
  "streetLamp",
  "fountain",
  "bicycle",
  "posterBoard",
  "bench",
  "planeTree",
  "churchTower",
  "distantHouses",
  "projector",
  "reelCabinet",
  "filmReel",
  "boothWindow",
  "deskLamp",
  "screenFrame",
  "piano",
  "seatRow",
  "wallClock",
  "crate"
];

const CHAR_IDS = ["ada", "ettore", "nino", "pia", "mimo"];
const CHAR_PARTS = ["torso", "head", "arm", "leg"];
const CHAR_NAMES = CHAR_IDS.flatMap((id) =>
  CHAR_PARTS.map((part) => `char-${id}-${part}`)
);
const LETTER_NAMES = [..."AURORA"].map((char, index) => `letter-${index}-${char}`);

const ART = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "art");
const RUNTIME_ART = [
  "floor-wood-detail.webp",
  "floor-wood-normal.webp",
  "floor-wood-rough.webp",
  "floor-carpet-detail.webp",
  "floor-carpet-normal.webp",
  "floor-carpet-rough.webp",
  "floor-cobble-detail.webp",
  "floor-cobble-normal.webp",
  "floor-cobble-rough.webp",
  "orm-metal.webp",
  "orm-wood.webp",
  "orm-velvet.webp",
  "orm-leather.webp",
  "decal-poster-aurora.webp",
  "decal-poster-ultimo.webp",
  "decal-poster-pellicola.webp",
  "decal-board-bacheca.webp",
  "decal-sign-biglietti.webp",
  "decal-label-aurora.webp",
  "decal-ticket.webp",
  "decal-sheet-music.webp",
  "decal-clock-face.webp",
  "decal-projector-plate.webp",
  "decal-grime.webp"
];

describe("runtime art guard", () => {
  it("ships dedicated floors, roughness maps and printed decals", () => {
    for (const file of RUNTIME_ART) {
      expect(existsSync(join(ART, file)), file).toBe(true);
    }
  });
});

describe("Blender kit (kit-aurora.glb)", () => {
  const glb = readGlb();
  const nodeNames = glb.nodes.map((node) => node.name).filter(Boolean) as string[];

  it("contains exactly the prop and character-part nodes the code looks up", () => {
    expect([...nodeNames].sort()).toEqual([...PROP_NAMES, ...CHAR_NAMES, ...LETTER_NAMES].sort());
  });

  it("keeps the retintable material names", () => {
    const materialNames = glb.materials.map((material) => material.name);
    for (const name of [
      "accent",
      "accent_glow",
      "wall",
      "roof",
      "stone",
      "foliage",
      "cloth",
      "cloth2",
      "skin",
      "hair",
      "pants",
      "velvet",
      "brass",
      "neon",
      "screen_glow"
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

  it("keeps the retintable base colours as factors on textured materials", () => {
    for (const name of ["accent", "wall", "roof", "stone", "cloth", "cloth2", "pants", "velvet"]) {
      const material = glb.materials.find((entry) => entry.name === name);
      expect(material, name).toBeDefined();
      const pbr = material?.pbrMetallicRoughness;
      expect(pbr?.baseColorFactor, name).toBeDefined();
      expect(pbr?.baseColorTexture, name).toBeDefined();
      expect(material?.normalTexture, name).toBeDefined();
    }
  });
});
