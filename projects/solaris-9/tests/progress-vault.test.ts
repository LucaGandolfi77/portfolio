import { describe, expect, it } from 'vitest';
import { ProgressStore } from '../src/core/progress-store';
import { LENTICULAR_CARDS } from '../src/data/lore-cards';
import type { PlatformBridge } from '../src/platform/native-bridge';

function createMemoryBridge(): PlatformBridge {
  const mem = new Map<string, string>();
  return {
    isNativeApp: false,
    hapticImpact: () => {},
    requestGyroPermission: async () => true,
    onOrientation: () => () => {},
    saveJson: async (k, d) => {
      mem.set(k, JSON.stringify(d));
    },
    loadJson: async <T>(k: string, fallback: T): Promise<T> => {
      const raw = mem.get(k);
      return raw ? (JSON.parse(raw) as T) : fallback;
    },
    sharePng: async () => {},
    setKeepAwake: async () => {},
    hasEntitlement: () => true,
  };
}

describe('ProgressStore & Lenticular Vault Persistence', () => {
  it('starts with 4 default unlocked lenticular cards', () => {
    const store = new ProgressStore(createMemoryBridge());
    const unlocked = LENTICULAR_CARDS.filter((c) => store.isCardUnlocked(c.id));
    expect(unlocked.length).toBe(4);
  });

  it('unlocks new lenticular card when scanning flora and persists across reload', async () => {
    const bridge = createMemoryBridge();
    const storeA = new ProgressStore(bridge);
    const newly = storeA.recordFloraScan('scan-terracotta-fern', 'card-05');
    expect(newly).toBe(true);
    expect(storeA.recordFloraScan('scan-terracotta-fern', 'card-05')).toBe(false);
    expect(storeA.isCardUnlocked('card-05')).toBe(true);

    const storeB = new ProgressStore(bridge);
    await storeB.load();
    expect(storeB.isCardUnlocked('card-05')).toBe(true);
    expect(storeB.getState().scannedFloraIds).toContain('scan-terracotta-fern');
  });

  it('unlocks all 16 cards when showcaseMode is enabled', () => {
    const store = new ProgressStore(createMemoryBridge());
    store.setShowcaseMode(true);
    const unlocked = LENTICULAR_CARDS.filter((c) => store.isCardUnlocked(c.id));
    expect(unlocked.length).toBe(16);
  });

  it('marks trailer watched and unlocks card-16, then resets cleanly', () => {
    const store = new ProgressStore(createMemoryBridge());
    store.markTrailerWatched();
    expect(store.getState().watchedTrailer).toBe(true);
    expect(store.isCardUnlocked('card-16')).toBe(true);
    store.reset();
    expect(store.getState().watchedTrailer).toBe(false);
    expect(store.isCardUnlocked('card-16')).toBe(false);
  });
});
