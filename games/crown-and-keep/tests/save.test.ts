import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAVE_KEY } from '../src/core/config';
import { loadSave, saveGame, clearSave, loadSettings, saveSettings } from '../src/engine/persistence';
import { parseMapType } from '../src/core/map';
import { World, type WorldSave } from '../src/sim/World';
import { TestPathing, makeWorld, run } from './helpers';

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
  };
}

describe('World serialize / restore', () => {
  it('round-trips a mid-game state exactly', async () => {
    const a = makeWorld(31);
    const tc = a.getCompletedBuildings(0, 'towncenter')[0]!;
    const tree = a.findNearestResource(0, 'wood', tc.x, tc.z, 30)!;
    a.orderGather(a.getVillagers(0).map((v) => v.id), tree.id);
    a.queueUnit(tc.id, 'villager');
    await run(a, 70);
    const save = a.serialize();
    expect(save.version).toBe(2);

    const b = makeWorld(31);
    b.restore(JSON.parse(JSON.stringify(save)));
    expect(JSON.stringify(b.serialize())).toBe(JSON.stringify(save));
    expect(b.time).toBeCloseTo(a.time, 5);
    expect(b.getVillagers(0).length).toBe(a.getVillagers(0).length);
  });

  it('a restored world keeps simulating without errors', async () => {
    const a = makeWorld(32);
    await run(a, 40);
    const b = makeWorld(32);
    b.restore(JSON.parse(JSON.stringify(a.serialize())));
    await run(b, 30);
    expect(b.time).toBeGreaterThan(a.time);
    expect(b.gameOver).toBe(false);
  });

  it('ignores a save made for another seed', () => {
    const a = makeWorld(40);
    const b = makeWorld(41);
    const before = JSON.stringify(b.serialize());
    b.restore(a.serialize());
    expect(JSON.stringify(b.serialize())).toBe(before);
  });
});

describe('persistence (localStorage fallback)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
    vi.stubGlobal('indexedDB', undefined);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('saves, loads and clears the autosave', async () => {
    const w = makeWorld(50);
    expect(await loadSave()).toBeNull();
    expect(await saveGame(w.serialize())).toBe(true);
    const loaded = await loadSave();
    expect(loaded?.seed).toBe(50);
    await clearSave();
    expect(await loadSave()).toBeNull();
  });

  it('rejects corrupt or wrong-version saves instead of throwing', async () => {
    localStorage.setItem(SAVE_KEY, '{not json');
    expect(await loadSave()).toBeNull();
    localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 99 }));
    expect(await loadSave()).toBeNull();
  });

  it('settings survive a round trip and fall back to defaults', () => {
    const defaults = loadSettings();
    saveSettings({ ...defaults, sound: 0.25 });
    expect(loadSettings().sound).toBeCloseTo(0.25);
    localStorage.clear();
    expect(loadSettings()).toEqual(defaults);
  });
});

describe('a save made by 0.2.0', () => {
  const old = (): WorldSave => JSON.parse(readFileSync(new URL('./fixtures/save-0.2.0.json', import.meta.url), 'utf8'));

  it('opens with the same people, stores and time, and the match goes on', async () => {
    const save = old();
    expect(save.version).toBe(1);
    const w = new World(save.seed, new TestPathing(), { mapType: parseMapType(save.mapType) });
    w.restore(save);
    expect(w.time).toBe(save.time);
    expect(w.units).toHaveLength(save.units.length);
    expect(w.buildings).toHaveLength(save.buildings.length);
    expect(w.getBank(0).food).toBe(save.economies[0]!.food);
    await run(w, 120);
    expect(w.gameOver).toBe(false);
    expect(w.units.every((u) => Number.isFinite(u.x) && Number.isFinite(u.z) && u.hp > 0)).toBe(true);
  });
});
