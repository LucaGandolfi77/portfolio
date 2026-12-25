import { describe, expect, it } from "vitest";
import {
  QUALITY_PROFILES,
  collectHardwareInfo,
  detectTier,
  isIOS,
  isMobileDevice,
  maxPixelRatio,
  nextQualityChoice,
  resolveProfile,
  type HardwareInfo
} from "../src/world/quality";

function hardware(overrides: Partial<HardwareInfo> = {}): HardwareInfo {
  return {
    cores: 8,
    memory: 8,
    softwareGL: false,
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131 Safari/537.36",
    platform: "MacIntel",
    maxTouchPoints: 0,
    coarsePointer: false,
    shortSide: 900,
    saveData: false,
    ...overrides
  };
}

const IPHONE = hardware({
  cores: 6,
  memory: null,
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  platform: "iPhone",
  maxTouchPoints: 5,
  coarsePointer: true,
  shortSide: 390
});

describe("quality profiles", () => {
  it("detects iPhone / iPadOS / Android as mobile medium tier", () => {
    expect(isIOS(IPHONE)).toBe(true);
    expect(detectTier(IPHONE)).toBe("medium");
    const ipad = hardware({
      memory: null,
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15",
      platform: "MacIntel",
      maxTouchPoints: 5,
      coarsePointer: true,
      shortSide: 820
    });
    expect(isIOS(ipad)).toBe(true);
    expect(detectTier(ipad)).toBe("medium");
    const android = hardware({
      cores: 8,
      memory: 8,
      userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36",
      platform: "Linux armv8l",
      maxTouchPoints: 5,
      coarsePointer: true,
      shortSide: 412
    });
    expect(isMobileDevice(android)).toBe(true);
    expect(detectTier(android)).toBe("medium");
  });

  it("keeps desktop on the high tier", () => {
    expect(detectTier(hardware())).toBe("high");
  });

  it("drops to low on weak hardware, save-data or software GL", () => {
    expect(detectTier(hardware({ cores: 2 }))).toBe("low");
    expect(detectTier(hardware({ memory: 2 }))).toBe("low");
    expect(detectTier(hardware({ saveData: true }))).toBe("low");
    expect(detectTier(hardware({ softwareGL: true, cores: 16 }))).toBe("low");
    expect(detectTier(hardware({ cores: 4 }))).toBe("medium");
    expect(detectTier(hardware({ memory: 4 }))).toBe("medium");
  });

  it("resolves auto and manual overrides, forcing low on software GL", () => {
    expect(resolveProfile("auto", IPHONE).tier).toBe("medium");
    expect(resolveProfile("high", IPHONE)).toBe(QUALITY_PROFILES.high);
    expect(resolveProfile("low", hardware()).tier).toBe("low");
    expect(resolveProfile("high", hardware({ softwareGL: true })).tier).toBe("low");
    expect(resolveProfile("auto", hardware()).tier).toBe("high");
  });

  it("defines coherent profiles for mobile and desktop", () => {
    const medium = QUALITY_PROFILES.medium;
    expect(medium.post).toBe(false);
    expect(medium.reflectiveWater).toBe(false);
    expect(medium.antialias).toBe(false);
    expect(medium.shadows).toBe("pcf");
    expect(medium.shadowMapSize).toBeLessThan(QUALITY_PROFILES.high.shadowMapSize);
    expect(medium.particleScale).toBeLessThan(1);
    expect(medium.environment).toBe(true);
    expect(QUALITY_PROFILES.high.post).toBe(true);
    expect(QUALITY_PROFILES.high.reflectiveWater).toBe(true);
    expect(QUALITY_PROFILES.low.shadows).toBe("none");
    expect(QUALITY_PROFILES.low.environment).toBe(false);
    expect(QUALITY_PROFILES.low.envResolution).toBe(0);
  });

  it("caps pixel ratio by profile and total pixel budget", () => {
    const medium = QUALITY_PROFILES.medium;
    const low = QUALITY_PROFILES.low;
    const high = QUALITY_PROFILES.high;
    expect(maxPixelRatio(medium, 3, 390, 844)).toBeCloseTo(1.6, 5);
    expect(maxPixelRatio(low, 3, 390, 844)).toBe(1);
    // iPad size: area cap below the 1.6 cap
    expect(maxPixelRatio(medium, 2, 1024, 768)).toBeLessThan(1.6);
    // 1080p retina: high capped by the 4.2 MP budget, not the raw DPR 2
    const ratio = maxPixelRatio(high, 2, 1920, 1080);
    expect(ratio).toBeLessThan(2);
    expect(1920 * 1080 * ratio * ratio).toBeLessThanOrEqual(4_200_000 + 1);
    // small CSS window keeps the full cap
    expect(maxPixelRatio(high, 2, 800, 600)).toBe(2);
  });

  it("cycles the manual choice and collects safe defaults without window", () => {
    expect(nextQualityChoice("auto")).toBe("high");
    expect(nextQualityChoice("high")).toBe("medium");
    expect(nextQualityChoice("medium")).toBe("low");
    expect(nextQualityChoice("low")).toBe("auto");
    const info = collectHardwareInfo(false);
    expect(info.cores).toBeGreaterThan(0);
    expect(info.softwareGL).toBe(false);
  });
});
