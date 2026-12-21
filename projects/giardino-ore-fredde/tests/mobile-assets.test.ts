import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { textureTierPlan } from "../src/world/kit";
import { QUALITY_PROFILES } from "../src/world/quality";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("mobile weight (textures and backdrops)", () => {
  it("plans kit texture tiers: full on high, half-size on medium, no normals on low", () => {
    expect(textureTierPlan("high")).toEqual({ normal: true, scale: 1 });
    expect(textureTierPlan("medium")).toEqual({ normal: true, scale: 0.5 });
    expect(textureTierPlan("low")).toEqual({ normal: false, scale: 0.5 });
    expect(QUALITY_PROFILES.medium.pixelRatioCap).toBeLessThan(QUALITY_PROFILES.high.pixelRatioCap);
    expect(QUALITY_PROFILES.low.post).toBe(false);
  });

  it("ships 960x540 mobile backdrops smaller than the 1280x720 originals", () => {
    for (const kind of ["ultimaEstate", "vendemmiaApi", "oraFredda", "primaGelata", "disgelo"]) {
      const large = join(ROOT, "public", "art", `backdrop-${kind}.webp`);
      const small = join(ROOT, "public", "art", `backdrop-${kind}-sm.webp`);
      const largeSize = statSync(large).size;
      const smallSize = statSync(small).size;
      expect(largeSize).toBeGreaterThan(20_000);
      expect(smallSize).toBeGreaterThan(8_000);
      expect(smallSize).toBeLessThan(largeSize);
      expect(readFileSync(small).subarray(0, 4).toString("ascii")).toBe("RIFF");
    }
  });

  it("keeps the kit GLB under 3 MB while the texture tiers save VRAM", () => {
    expect(statSync(join(ROOT, "public", "models", "kit-giardino-ore-fredde.glb")).size).toBeLessThan(3_000_000);
  });
});
