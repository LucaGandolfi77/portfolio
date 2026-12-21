import { describe, expect, it } from "vitest";
import { reelFrames } from "../src/ui/finalReel";
import { STRINGS } from "../src/data/strings";

describe("final red reel script", () => {
  it("projects four frames for the Aurora ending and three for the burnt frame", () => {
    const aurora = reelFrames("aurora");
    expect(aurora.map((frame) => frame.scene)).toEqual(["piaFulvio", "ninoFather", "liliana", "town1968"]);
    const burnt = reelFrames("bruciato");
    expect(burnt.map((frame) => frame.scene)).toEqual(["piaFulvio", "ninoFather", "burn"]);
    for (const frame of [...aurora, ...burnt]) {
      expect(frame.durationMs).toBeGreaterThanOrEqual(2000);
      expect(STRINGS.it[frame.captionKey].trim().length).toBeGreaterThan(0);
      expect(STRINGS.en[frame.captionKey].trim().length).toBeGreaterThan(0);
    }
  });

  it("keeps each frame caption distinct within its outcome", () => {
    for (const outcome of ["aurora", "bruciato"] as const) {
      const keys = reelFrames(outcome).map((frame) => frame.captionKey);
      expect(new Set(keys).size).toBe(keys.length);
    }
    expect(reelFrames("bruciato")[1].captionKey).toBe("finalReelBurn2");
    expect(reelFrames("bruciato")[2].captionKey).toBe("finalReelBurn3");
  });

  it("gives both outcomes the lullaby and a tag line in both languages", () => {
    for (const key of ["finalReelAuroraTag", "finalReelBurnTag", "finalReelSkip", "finalReelNext", "finalReelDone"] as const) {
      expect(STRINGS.it[key].trim().length).toBeGreaterThan(0);
      expect(STRINGS.en[key].trim().length).toBeGreaterThan(0);
    }
  });
});
