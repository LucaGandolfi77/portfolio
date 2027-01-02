import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHEATS, parseCheats } from '../src/core/cheats';
import { Feats } from '../src/core/feats';
import { loadSettings } from '../src/engine/persistence';
import { SETTINGS_KEY } from '../src/core/config';
import { World, type WorldSave } from '../src/sim/World';
import { TestPathing, makeWorld, run } from './helpers';

const again = (from: World): World => {
  const to = new World(from.seed, new TestPathing(), { mapType: from.map.type, powers: !!from.powerAt });
  to.restore(JSON.parse(JSON.stringify(from.serialize())) as WorldSave);
  return to;
};

describe('cheats', () => {
  it('are all off and leave no mark in an honest match', async () => {
    const w = makeWorld(3);
    await run(w, 5);
    expect(w.cheats.size).toBe(0);
    expect(w.cheated).toBe(false);
    expect('cheated' in w.serialize()).toBe(false);
    expect(again(w).cheated).toBe(false);
  });

  it('the mark survives turning them off, saving and loading', () => {
    const w = makeWorld(3);
    w.setCheat('guard', true);
    w.setCheat('guard', false);
    const back = again(w);
    expect(back.cheated).toBe(true);
    expect(back.cheats.size).toBe(0);
    // And a second round trip.
    expect(again(back).cheated).toBe(true);
    back.setCheat('train', true);
    expect([...again(back).cheats]).toEqual(['train']);
  });

  it('a save with cheats switched on counts as marked even without the mark', () => {
    const save = makeWorld(3).serialize();
    const w = makeWorld(3);
    w.restore({ ...save, cheats: ['power'] });
    expect(w.cheated).toBe(true);
    expect(parseCheats(['power', 'nonsense', 3])).toEqual(['power']);
    expect(parseCheats('power')).toEqual([]);
  });

  it('goods go to the stores without counting as gathered', () => {
    const w = makeWorld(3);
    const { food } = w.getBank(0);
    const theirs = w.getBank(1).food;
    expect(w.cheat('riches')).toBe(true);
    expect(w.getBank(0).food).toBe(food + 1000);
    expect(w.stats[0].gathered.food).toBe(0);
    expect(w.getBank(1).food).toBe(theirs);
    expect(w.cheated).toBe(true);
  });

  it('building and training are instant for the player only', async () => {
    const w = makeWorld(5);
    w.silenceAi();
    w.setCheat('build', true);
    w.setCheat('train', true);
    w.cheat('riches');
    for (const owner of [0, 1] as const) {
      const at = w.getStart(owner);
      const spot = w.findBuildSpot(owner, 'house', at.x + 3, at.z + 3)!;
      w.placeBuilding(owner, 'house', spot.tx, spot.tz, [], false);
      w.queueUnit(w.getCompletedBuildings(owner, 'towncenter')[0]!.id, 'villager');
    }
    const before = w.getVillagers(0).length;
    await run(w, 0.5);
    expect(w.countBuildings(0, 'house', true)).toBe(1);
    expect(w.countBuildings(1, 'house', true)).toBe(0);
    expect(w.getVillagers(0).length).toBe(before + 1);
    expect(w.getVillagers(1).length).toBe(before);
  });

  it('nobody falls on the player’s side, and the rival still does', () => {
    const w = makeWorld(5);
    w.setCheat('guard', true);
    const mine = w.getUnits(0)[0]!;
    const hall = w.getCompletedBuildings(0, 'towncenter')[0]!;
    w.damageUnit(mine, 9999, 1, null);
    w.damageBuilding(hall, 99999, 1, null);
    expect(mine.hp).toBe(mine.maxHp);
    expect(hall.hp).toBe(hall.maxHp);
    const theirs = w.getUnits(1)[0]!;
    w.damageUnit(theirs, 9999, 0, null);
    expect(theirs.phase).toBe('dead');
  });

  it('the power is ready again at once, the rival’s is not', () => {
    const w = new World(5, new TestPathing(), { powers: true });
    w.setCheat('power', true);
    for (let i = 0; i < 2; i++) expect(w.usePower(0, 20, 20)).toBe(true);
    expect(w.powerWait(0)).toBe(0);
    expect(w.powerWait(1)).toBeGreaterThan(0);
  });

  it('the land is uncovered, and the next Age comes only while there is one', () => {
    const w = makeWorld(5);
    const far = w.getStart(1);
    expect(w.isTileVisible(far.x, far.z)).toBe(false);
    w.setCheat('reveal', true);
    expect(w.isTileVisible(far.x, far.z)).toBe(true);
    expect([w.cheat('age'), w.cheat('age'), w.cheat('age')]).toEqual([true, true, false]);
    expect(w.getBank(0).age).toBe(3);
  });

  it('winning ends the match and says how', () => {
    const w = makeWorld(5);
    expect(w.cheat('win')).toBe(true);
    expect(w.summary).toMatchObject({ winner: 0, reason: 'cheat' });
    expect(w.cheated).toBe(true);
    expect(w.cheat('riches')).toBe(false);
  });

  it('the five switches are all there', () => expect(CHEATS).toHaveLength(5));
});

describe('settings about cheats and levels', () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('are off and as written for whoever comes from 0.7', () => {
    store.set(SETTINGS_KEY, JSON.stringify({ language: 'it', setup: { map: 'river', difficulty: 'brutal', rivals: [{ civ: 'elves', temper: 'guardian' }] } }));
    expect(loadSettings()).toMatchObject({ cheats: false, allMissions: false, campaignLevel: 'story', language: 'it', setup: { map: 'river', difficulty: 'brutal' } });
  });

  it('unknown values fall back, and missions open only together with the cheats', () => {
    store.set(SETTINGS_KEY, JSON.stringify({ campaignLevel: 'nightmare', allMissions: true }));
    expect(loadSettings()).toMatchObject({ campaignLevel: 'story', allMissions: false });
    store.set(SETTINGS_KEY, JSON.stringify({ campaignLevel: 'legend', cheats: true, allMissions: true }));
    expect(loadSettings()).toMatchObject({ campaignLevel: 'legend', allMissions: true });
  });

  it('feats of earlier releases still load', () => {
    store.set('crown-and-keep/feats/v1', JSON.stringify({ won: { fierce: 1, places: 2 }, kills: 40, lands: ['river'], civs: ['elves'] }));
    const feats = new Feats(localStorage);
    expect(feats.count).toBe(2);
    expect(feats.has('legend')).toBe(false);
  });
});
