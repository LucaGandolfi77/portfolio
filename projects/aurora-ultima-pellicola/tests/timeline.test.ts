import { describe, expect, it } from "vitest";
import {
  DAWN_DURATION_SECONDS,
  DAWN_MINUTES,
  REEL_START_MINUTES,
  chapterClock,
  formatClock,
  reelMinutes
} from "../src/data/timeline";

describe("timeline della notte", () => {
  it("segna l'ora giusta per ogni rullo", () => {
    expect(chapterClock("cabina")).toBe("23:40");
    expect(chapterClock("paese")).toBe("00:20");
    expect(chapterClock("biglietto")).toBe("01:05");
    expect(chapterClock("brucia")).toBe("03:10");
    expect(chapterClock("luce")).toBe("05:50");
  });

  it("formatta e normalizza le ore intorno alla mezzanotte", () => {
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(1420)).toBe("23:40");
    expect(formatClock(1440 + 65)).toBe("01:05");
    expect(formatClock(-20)).toBe("23:40");
  });

  it("fa avanzare l'alba solo nel rullo finale", () => {
    expect(reelMinutes("cabina", 80)).toBe(REEL_START_MINUTES.cabina);
    expect(reelMinutes("luce", 0)).toBe(REEL_START_MINUTES.luce);
    expect(reelMinutes("luce", DAWN_DURATION_SECONDS / 2)).toBeCloseTo(
      (REEL_START_MINUTES.luce + DAWN_MINUTES) / 2
    );
    expect(reelMinutes("luce", DAWN_DURATION_SECONDS)).toBe(DAWN_MINUTES);
    expect(reelMinutes("luce", DAWN_DURATION_SECONDS * 2)).toBe(DAWN_MINUTES);
    expect(chapterClock("luce", DAWN_DURATION_SECONDS)).toBe("06:20");
  });
});
