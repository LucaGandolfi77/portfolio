/** Feats: small goals remembered on this device. */
import { type AIDifficulty, rankOf } from './difficulty';
import { CIV_IDS, type CivId } from './civs';
import type { MapType } from './types';
import type { World } from '../sim/World';

export const FEATS = ['lesson', 'first', 'story', 'stars', 'fierce', 'swift', 'lands', 'keep', 'town', 'wall', 'trader', 'ram', 'hundred', 'harvest', 'pride', 'derby', 'peoples', 'broth', 'crumbs', 'power', 'places', 'legend'] as const;
export type FeatId = (typeof FEATS)[number];

interface Store {
  won: Partial<Record<FeatId, number>>;
  kills: number;
  lands: MapType[];
  civs: CivId[];
}

export const FEATS_KEY = 'crown-and-keep/feats/v1';

export class Feats {
  private readonly data: Store;

  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null) {
    let raw: Partial<Store> | null = null;
    try {
      raw = JSON.parse(storage?.getItem(FEATS_KEY) ?? 'null') as Partial<Store> | null;
    } catch {
      // Damaged data: start again.
    }
    this.data = {
      won: raw?.won && typeof raw.won === 'object' ? raw.won : {},
      kills: typeof raw?.kills === 'number' ? raw.kills : 0,
      lands: Array.isArray(raw?.lands) ? raw.lands : [],
      civs: Array.isArray(raw?.civs) ? raw.civs.filter((id) => CIV_IDS.includes(id)) : [],
    };
  }

  has(id: FeatId): boolean {
    return !!this.data.won[id];
  }

  get count(): number {
    return FEATS.filter((id) => this.has(id)).length;
  }

  private award(wins: FeatId[]): FeatId[] {
    const fresh = wins.filter((id) => !this.has(id));
    for (const id of fresh) this.data.won[id] = Date.now();
    return fresh;
  }

  private save(): void {
    try {
      this.storage?.setItem(FEATS_KEY, JSON.stringify(this.data));
    } catch {
      // Storage is optional.
    }
  }

  /** Looked at every few seconds during a match. Returns what has just been earned. */
  during(world: World): FeatId[] {
    const stats = world.stats[0];
    const wins: FeatId[] = [];
    if (world.getBank(0).age === 3) wins.push('keep');
    if (world.population(0) >= 60) wins.push('town');
    if (stats.trades >= 10) wins.push('trader');
    if (stats.gathered.food >= 3000) wins.push('harvest');
    if (Object.values(stats.razed).reduce((sum, n) => sum + n, 0) >= 3) wins.push('ram');
    if (!this.has('wall') && world.countBuildings(0, 'wall', true) >= 25) wins.push('wall');
    if (world.countBuildings(0, 'monument', true)) wins.push('pride');
    if (world.powersUsed >= 10) wins.push('power');
    const fresh = this.award(wins);
    if (fresh.length) this.save();
    return fresh;
  }

  /** At the end of a match or mission. `tales` are the feats earned by finishing a story, or by earning all its stars. */
  after(world: World, result: { reason?: string; won: boolean; scenario: string | null; difficulty: AIDifficulty; tales: readonly FeatId[] }): FeatId[] {
    this.data.kills += world.stats[0].unitsKilled;
    const wins: FeatId[] = [];
    if (this.data.kills >= 100) wins.push('hundred');
    if (result.won) {
      if (result.scenario === 'tutorial') wins.push('lesson');
      if (!result.scenario) {
        wins.push('first');
        if (result.reason === 'dominion') wins.push('places');
        if (rankOf(result.difficulty) >= rankOf('hard')) wins.push('fierce');
        if (rankOf(result.difficulty) >= rankOf('legend')) wins.push('legend');
        if (world.time <= 720) wins.push('swift');
        if (!this.data.lands.includes(world.map.type)) this.data.lands.push(world.map.type);
        if (this.data.lands.length >= 5) wins.push('lands');
        if (!this.data.civs.includes(world.civs[0])) this.data.civs.push(world.civs[0]);
        if (this.data.civs.length >= 6) wins.push('peoples');
        if (world.civs.includes('salso') && world.civs.includes('fidenza')) wins.push('derby');
      }
      wins.push(...result.tales);
    }
    const fresh = this.award(wins);
    this.save();
    return fresh;
  }
}
