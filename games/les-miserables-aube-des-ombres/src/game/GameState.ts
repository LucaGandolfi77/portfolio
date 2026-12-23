import { CHAPTER_MAP, CHAPTER_IDS, nextChapterId } from '../data/chapters';
import { HERO_LIST } from '../data/heroes';
import { LETTER_MAP } from '../data/letters';
import { UPGRADES, upgradeCost } from '../data/upgrades';
import type { BossId, ChapterId, HeroId, UpgradeId } from '../data/types';

export const SAVE_KEY = 'lesmiserables.aube.save.v1';

export interface SaveSettings {
  music: boolean;
  sfx: boolean;
  screenShake: boolean;
  damageNumbers: boolean;
  showHints: boolean;
}

export interface SaveDataV1 {
  version: 1;
  eclats: number;
  completedChapters: ChapterId[];
  unlockedChapters: ChapterId[];
  currentChapter: ChapterId;
  unlockedHeroes: HeroId[];
  selectedHeroP1: HeroId;
  selectedHeroP2: HeroId;
  coOp: boolean;
  upgrades: Record<UpgradeId, number>;
  letters: string[];
  seenCutscenes: string[];
  rescued: string[];
  chapterAube: Partial<Record<ChapterId, number>>;
  mercyJavert: boolean | null;
  endings: string[];
  enemiesDefeated: number;
  bossesDefeated: BossId[];
  deaths: number;
  settings: SaveSettings;
  tutorialSeen: boolean;
}

function defaultSettings(): SaveSettings {
  return {
    music: true,
    sfx: true,
    screenShake: true,
    damageNumbers: true,
    showHints: true,
  };
}

export function createDefaultSave(): SaveDataV1 {
  return {
    version: 1,
    eclats: 60,
    completedChapters: [],
    unlockedChapters: ['montreuil'],
    currentChapter: 'montreuil',
    unlockedHeroes: ['valjean', 'cosette'],
    selectedHeroP1: 'valjean',
    selectedHeroP2: 'cosette',
    coOp: false,
    upgrades: { force: 0, vitalite: 0, aube: 0, priere: 0 },
    letters: [],
    seenCutscenes: [],
    rescued: [],
    chapterAube: {},
    mercyJavert: null,
    endings: [],
    enemiesDefeated: 0,
    bossesDefeated: [],
    deaths: 0,
    settings: defaultSettings(),
    tutorialSeen: false,
  };
}

const CHAPTER_IDS_SET = new Set<string>(CHAPTER_IDS);
const HERO_IDS_SET = new Set<string>(HERO_LIST.map((hero) => hero.id));

function onlyStrings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
}

function normalizeChapterIds(value: unknown, fallback: ChapterId[]): ChapterId[] {
  const list = onlyStrings(value).filter((id): id is ChapterId => CHAPTER_IDS_SET.has(id));
  return list.length ? [...new Set(list)] : [...fallback];
}

export class GameState {
  data: SaveDataV1;
  private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null;

  constructor(storage?: Pick<Storage, 'getItem' | 'setItem'> | null) {
    this.storage = storage !== undefined ? storage : typeof localStorage !== 'undefined' ? localStorage : null;
    this.data = this.load();
  }

  private load(): SaveDataV1 {
    const def = createDefaultSave();
    if (!this.storage) return def;
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<SaveDataV1> | null;
      if (!parsed || parsed.version !== 1) return def;
      return this.merge(parsed, def);
    } catch {
      return def;
    }
  }

  private merge(parsed: Partial<SaveDataV1>, def: SaveDataV1): SaveDataV1 {
    const completed = normalizeChapterIds(parsed.completedChapters, []);
    const computedUnlocked = new Set<ChapterId>(['montreuil']);
    for (const id of completed) {
      const next = nextChapterId(id);
      if (next) computedUnlocked.add(next);
    }
    const unlocked = normalizeChapterIds(parsed.unlockedChapters, [...computedUnlocked]);
    for (const id of computedUnlocked) unlocked.push(id);
    const uniqueUnlocked = [...new Set(unlocked)];

    const unlockedHeroes = onlyStrings(parsed.unlockedHeroes).filter((id): id is HeroId => HERO_IDS_SET.has(id));
    const heroes = [...new Set<HeroId>(['valjean', 'cosette', ...unlockedHeroes])];
    // Una storia completata sblocca anche gli eroi dei rulli già chiusi.
    for (const chapterId of completed) {
      const hero = CHAPTER_MAP[chapterId]?.unlockHero;
      if (hero && !heroes.includes(hero)) heroes.push(hero);
    }
    const p1 = typeof parsed.selectedHeroP1 === 'string' && heroes.includes(parsed.selectedHeroP1 as HeroId)
      ? (parsed.selectedHeroP1 as HeroId)
      : def.selectedHeroP1;
    const p2 = typeof parsed.selectedHeroP2 === 'string' && heroes.includes(parsed.selectedHeroP2 as HeroId)
      ? (parsed.selectedHeroP2 as HeroId)
      : def.selectedHeroP2;
    const upgrades = { ...def.upgrades };
    for (const id of Object.keys(UPGRADES) as UpgradeId[]) {
      const level = parsed.upgrades?.[id];
      if (typeof level === 'number' && Number.isFinite(level)) {
        upgrades[id] = Math.min(UPGRADES[id].maxLevel, Math.max(0, Math.floor(level)));
      }
    }
    const chapterAube: Partial<Record<ChapterId, number>> = {};
    if (parsed.chapterAube && typeof parsed.chapterAube === 'object') {
      for (const id of CHAPTER_IDS) {
        const value = parsed.chapterAube[id];
        if (typeof value === 'number' && Number.isFinite(value) && value > 0) chapterAube[id] = Math.round(value);
      }
    }
    const currentChapter =
      typeof parsed.currentChapter === 'string' && CHAPTER_IDS_SET.has(parsed.currentChapter)
        ? (parsed.currentChapter as ChapterId)
        : 'montreuil';
    return {
      version: 1,
      eclats:
        typeof parsed.eclats === 'number' && Number.isFinite(parsed.eclats)
          ? Math.max(0, Math.floor(parsed.eclats))
          : def.eclats,
      completedChapters: [...new Set(completed)],
      unlockedChapters: uniqueUnlocked,
      currentChapter,
      unlockedHeroes: heroes,
      selectedHeroP1: p1,
      selectedHeroP2: p2,
      coOp: Boolean(parsed.coOp),
      upgrades,
      letters: onlyStrings(parsed.letters).filter((id) => Boolean(LETTER_MAP[id])),
      seenCutscenes: onlyStrings(parsed.seenCutscenes),
      rescued: onlyStrings(parsed.rescued),
      chapterAube,
      mercyJavert: typeof parsed.mercyJavert === 'boolean' ? parsed.mercyJavert : null,
      endings: onlyStrings(parsed.endings),
      enemiesDefeated:
        typeof parsed.enemiesDefeated === 'number' && parsed.enemiesDefeated >= 0 ? Math.floor(parsed.enemiesDefeated) : 0,
      bossesDefeated: onlyStrings(parsed.bossesDefeated) as BossId[],
      deaths: typeof parsed.deaths === 'number' && parsed.deaths >= 0 ? Math.floor(parsed.deaths) : 0,
      settings: { ...defaultSettings(), ...(parsed.settings ?? {}) },
      tutorialSeen: Boolean(parsed.tutorialSeen),
    };
  }

  save(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      /* storage full or denied */
    }
  }

  hasProgress(): boolean {
    return this.data.completedChapters.length > 0 || this.data.letters.length > 0 || this.data.seenCutscenes.length > 0;
  }

  totalAube(): number {
    return Object.values(this.data.chapterAube).reduce((sum, value) => sum + (value ?? 0), 0);
  }

  isChapterUnlocked(id: ChapterId): boolean {
    return this.data.unlockedChapters.includes(id);
  }

  unlockChapter(id: ChapterId): void {
    if (!this.data.unlockedChapters.includes(id)) this.data.unlockedChapters.push(id);
  }

  completeChapter(id: ChapterId, aube: number, eclats: number): { next: ChapterId | null; unlockedHero: HeroId | null } {
    const chapter = CHAPTER_MAP[id];
    if (!chapter) return { next: null, unlockedHero: null };
    if (!this.data.completedChapters.includes(id)) this.data.completedChapters.push(id);
    const best = Math.max(this.data.chapterAube[id] ?? 0, Math.max(0, Math.round(aube)));
    this.data.chapterAube[id] = best;
    this.data.eclats += Math.max(0, Math.round(eclats));
    this.markCutscene(chapter.introCutscene);
    this.markCutscene(chapter.bossCutscene);
    this.markCutscene(chapter.outroCutscene);
    if (!this.data.bossesDefeated.includes(chapter.boss)) this.data.bossesDefeated.push(chapter.boss);
    const next = nextChapterId(id);
    if (next) {
      this.unlockChapter(next);
      this.data.currentChapter = next;
    } else {
      this.data.currentChapter = id;
    }
    let unlockedHero: HeroId | null = null;
    if (chapter.unlockHero && !this.data.unlockedHeroes.includes(chapter.unlockHero)) {
      this.data.unlockedHeroes.push(chapter.unlockHero);
      unlockedHero = chapter.unlockHero;
    }
    this.save();
    return { next, unlockedHero };
  }

  markCutscene(id: string): void {
    if (!this.data.seenCutscenes.includes(id)) this.data.seenCutscenes.push(id);
    this.save();
  }

  hasSeenCutscene(id: string): boolean {
    return this.data.seenCutscenes.includes(id);
  }

  collectLetter(id: string): boolean {
    if (!LETTER_MAP[id] || this.data.letters.includes(id)) return false;
    this.data.letters.push(id);
    this.data.eclats += 20;
    this.save();
    return true;
  }

  rescueCivilian(id: string): boolean {
    if (!id || this.data.rescued.includes(id)) return false;
    this.data.rescued.push(id);
    this.save();
    return true;
  }

  setMercyJavert(mercy: boolean): void {
    this.data.mercyJavert = mercy;
    this.save();
  }

  registerDefeat(count = 1): void {
    this.data.enemiesDefeated += count;
  }

  registerDeath(): void {
    this.data.deaths += 1;
  }

  registerEnding(id: string): void {
    if (!this.data.endings.includes(id)) this.data.endings.push(id);
    this.save();
  }

  upgradeCost(id: UpgradeId): number {
    return upgradeCost(id, this.data.upgrades[id] ?? 0);
  }

  buyUpgrade(id: UpgradeId): boolean {
    const def = UPGRADES[id];
    if (!def) return false;
    const level = this.data.upgrades[id] ?? 0;
    if (level >= def.maxLevel) return false;
    const cost = upgradeCost(id, level);
    if (this.data.eclats < cost) return false;
    this.data.eclats -= cost;
    this.data.upgrades[id] = level + 1;
    this.save();
    return true;
  }

  selectHero(slot: 1 | 2, heroId: HeroId): boolean {
    if (!this.data.unlockedHeroes.includes(heroId)) return false;
    if (slot === 1) this.data.selectedHeroP1 = heroId;
    else this.data.selectedHeroP2 = heroId;
    this.save();
    return true;
  }

  toggleCoOp(force?: boolean): boolean {
    this.data.coOp = typeof force === 'boolean' ? force : !this.data.coOp;
    this.save();
    return this.data.coOp;
  }

  setSetting<K extends keyof SaveSettings>(key: K, value: SaveSettings[K]): void {
    this.data.settings[key] = value;
    this.save();
  }

  markTutorialSeen(): void {
    this.data.tutorialSeen = true;
    this.save();
  }

  /** Nuova storia: conserva i potenziamenti e le collezioni, azzera il percorso dei rulli. */
  resetStory(): void {
    this.data.completedChapters = [];
    this.data.unlockedChapters = ['montreuil'];
    this.data.currentChapter = 'montreuil';
    this.data.chapterAube = {};
    this.data.mercyJavert = null;
    this.data.tutorialSeen = false;
    this.save();
  }

  resetAll(): void {
    const settings = this.data.settings;
    this.data = createDefaultSave();
    this.data.settings = settings;
    this.save();
  }

  rescuedCount(): number {
    return this.data.rescued.length;
  }
}
