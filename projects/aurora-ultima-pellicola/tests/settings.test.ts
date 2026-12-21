import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_AUDIO_VOLUMES,
  loadAudioVolumes,
  loadAutoAdvance,
  loadCaptions,
  normalizeAudioVolumes,
  saveAudioVolumes,
  saveAutoAdvance,
  saveCaptions
} from "../src/game/save";

function fakeStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => [...data.keys()][index] ?? null,
    removeItem: (key: string) => void data.delete(key),
    setItem: (key: string, value: string) => void data.set(key, String(value))
  };
}

describe("impostazioni audio e accessibilità", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("normalizza i volumi tra 0 e 1 con valori di riserva", () => {
    expect(normalizeAudioVolumes(undefined)).toEqual(DEFAULT_AUDIO_VOLUMES);
    expect(normalizeAudioVolumes({ master: 2, music: -1, ambience: "x", sfx: 0.4 })).toEqual({
      master: 1,
      music: 0,
      ambience: 1,
      sfx: 0.4
    });
  });

  it("salva e ricarica volumi, didascalie e avanzamento automatico", () => {
    vi.stubGlobal("window", { localStorage: fakeStorage() });
    expect(loadAudioVolumes()).toEqual(DEFAULT_AUDIO_VOLUMES);
    expect(loadCaptions()).toBe(false);
    expect(loadAutoAdvance()).toBe(false);

    saveAudioVolumes({ master: 0.5, music: 0.25, ambience: 0.75, sfx: 1 });
    saveCaptions(true);
    saveAutoAdvance(true);

    expect(loadAudioVolumes()).toEqual({ master: 0.5, music: 0.25, ambience: 0.75, sfx: 1 });
    expect(loadCaptions()).toBe(true);
    expect(loadAutoAdvance()).toBe(true);

    saveCaptions(false);
    saveAutoAdvance(false);
    expect(loadCaptions()).toBe(false);
    expect(loadAutoAdvance()).toBe(false);
  });
});
