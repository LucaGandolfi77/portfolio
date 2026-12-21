export type Lang = 'it' | 'en';

export interface Localized {
  it: string;
  en: string;
}

export const L = (it: string, en: string): Localized => ({ it, en });

export type AspectId = 'flamme' | 'verite' | 'misericorde';
export type HeroId = 'valjean' | 'cosette' | 'marius' | 'enjolras';
export type ChapterId = 'montreuil' | 'montfermeil' | 'paris' | 'barricade' | 'abime';
export type BossId = 'avare' | 'ogres' | 'masque' | 'loi' | 'roi';
export type DemonVariantId = 'ombre' | 'corbeau' | 'spectre' | 'argousin' | 'sangsue' | 'masque';
export type DemonArchetype = 'chaser' | 'flyer' | 'ranged' | 'brute';
export type ThemeId = 'montreuil' | 'montfermeil' | 'paris' | 'barricade' | 'fogne' | 'hub';
export type UpgradeId = 'force' | 'vitalite' | 'aube' | 'priere';
export type HubSpotId = 'atelier' | 'bibliotheque' | 'theatre' | 'jardin' | 'chapitres' | 'compagnons';
export type BossAttack = 'coins' | 'slam' | 'charge' | 'volley' | 'summon' | 'ring';

export interface AspectDef {
  id: AspectId;
  name: Localized;
  symbol: string;
  color: number;
  cssColor: string;
  blurb: Localized;
}

export interface HeroDef {
  id: HeroId;
  name: Localized;
  epithet: Localized;
  weapon: Localized;
  attack: 'melee' | 'ranged' | 'pulse';
  damage: number;
  cooldown: number;
  hp: number;
  speed: number;
  range: number;
  projectileSpeed: number;
  projectileCount: number;
  color: number;
  cloak: number;
  blurb: Localized;
  unlock: ChapterId | 'start';
}

export interface DemonVariantDef {
  id: DemonVariantId;
  archetype: DemonArchetype;
  name: Localized;
  hp: number;
  speed: number;
  damage: number;
  radius: number;
  aspect: AspectId;
  color: number;
  scale: number;
}

export interface BossDef {
  id: BossId;
  name: Localized;
  title: Localized;
  hp: number;
  weakness: AspectId;
  phaseWeaknesses?: AspectId[];
  color: number;
  scale: number;
  attacks: BossAttack[];
  blurb: Localized;
}

export interface WaveDef {
  spawns: Array<{ variant: DemonVariantId; count: number }>;
}

export interface StagePalette {
  sky: number;
  fog: number;
  ground: number;
  wall: number;
  accent: number;
  light: number;
  ember: number;
}

export interface CivilianDef {
  id: string;
  name: Localized;
  role: Localized;
}

export interface ChapterDef {
  id: ChapterId;
  number: number;
  title: Localized;
  subtitle: Localized;
  place: Localized;
  objective: Localized;
  completeText: Localized;
  theme: ThemeId;
  palette: StagePalette;
  mood: 'dark' | 'city' | 'forest' | 'battle' | 'abyss';
  waves: WaveDef[];
  boss: BossId;
  letters: [string, string];
  civilians: CivilianDef[];
  introCutscene: string;
  bossCutscene: string;
  outroCutscene: string;
  unlockHero?: HeroId;
  reward: { eclats: number; aube: number };
}

export interface LetterDef {
  id: string;
  chapter: ChapterId;
  title: Localized;
  body: Localized;
}

export interface CutsceneChoiceOption {
  id: string;
  label: Localized;
  mercy?: boolean;
}

export interface CutsceneChoice {
  id: string;
  prompt: Localized;
  options: CutsceneChoiceOption[];
}

export interface CutsceneSlide {
  speaker?: Localized;
  title?: Localized;
  text: Localized;
  cameraPos?: [number, number, number];
  cameraLook?: [number, number, number];
  mood?: 'dark' | 'hope' | 'fire';
  durationMs?: number;
  choice?: CutsceneChoice;
}

export interface CutsceneDef {
  id: string;
  group: Localized;
  title: Localized;
  slides: CutsceneSlide[];
}

export interface UpgradeDef {
  id: UpgradeId;
  name: Localized;
  desc: Localized;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export interface HubSpotDef {
  id: HubSpotId;
  name: Localized;
  desc: Localized;
  icon: string;
}

export interface HudSnapshot {
  mode: 'title' | 'hub' | 'chapter' | 'cutscene' | 'ending';
  lang: Lang;
  coOp: boolean;
  chapterId: ChapterId | null;
  chapterNumber: number;
  chapterTitle: string;
  objective: string;
  wave: number;
  waveTotal: number;
  enemiesLeft: number;
  aube: number;
  chapterAube: number;
  eclats: number;
  prompt: string | null;
  paused: boolean;
  players: Array<{
    index: 0 | 1;
    heroId: HeroId;
    name: string;
    hp: number;
    maxHp: number;
    aspect: AspectId;
    cooldown: number;
    specialCooldown: number;
    dashCooldown: number;
    downTimer: number;
  }>;
  boss: { name: string; title: string; hp: number; maxHp: number; weakness: AspectId } | null;
  cutscene: {
    id: string;
    title: string;
    index: number;
    total: number;
    speaker: string | null;
    text: string;
    slideTitle: string | null;
    mood: 'dark' | 'hope' | 'fire';
    choice: { prompt: string; options: Array<{ id: string; label: string }> } | null;
    canSkip: boolean;
  } | null;
  ending: {
    id: string;
    title: string;
    subtitle: string;
    body: string;
    epilogue: string[];
    stats: Array<{ label: string; value: string }>;
  } | null;
}

export interface DamageNumber {
  x: number;
  y: number;
  text: string;
  kind: 'normal' | 'weak' | 'heal' | 'aube' | 'hurt';
}
