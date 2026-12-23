import { describe, expect, it } from 'vitest';
import { ASPECT_IDS } from '../src/data/aspects';
import { CHAPTERS, CHAPTER_IDS } from '../src/data/chapters';
import { CUTSCENES, CUTSCENE_LIST, endingSlides } from '../src/data/cutscenes';
import { BOSSES, DEMON_VARIANTS } from '../src/data/demons';
import { HEROES } from '../src/data/heroes';
import { LETTERS, LETTER_MAP } from '../src/data/letters';
import { HUB_SPOTS, HUB_SPOT_LIST, UPGRADES } from '../src/data/upgrades';

describe('contenuti di Les Misérables — L’Aube des Ombres', () => {
  it('definisce cinque rulli in ordine con ondate, boss, lettere e cutscene valide', () => {
    expect(CHAPTERS).toHaveLength(5);
    expect(CHAPTERS.map((chapter) => chapter.id)).toEqual(CHAPTER_IDS);
    CHAPTERS.forEach((chapter, index) => {
      expect(chapter.number).toBe(index + 1);
      expect(chapter.waves.length).toBeGreaterThanOrEqual(3);
      expect(BOSSES[chapter.boss]).toBeTruthy();
      expect(chapter.civilians).toHaveLength(3);
      expect(chapter.letters).toHaveLength(2);
      for (const letterId of chapter.letters) {
        expect(LETTER_MAP[letterId]?.chapter).toBe(chapter.id);
      }
      for (const cutsceneId of [chapter.introCutscene, chapter.bossCutscene, chapter.outroCutscene]) {
        expect(CUTSCENES[cutsceneId], cutsceneId).toBeTruthy();
      }
      for (const wave of chapter.waves) {
        expect(wave.spawns.length).toBeGreaterThan(0);
        for (const spawn of wave.spawns) {
          expect(DEMON_VARIANTS[spawn.variant], spawn.variant).toBeTruthy();
          expect(spawn.count).toBeGreaterThan(0);
        }
      }
      expect(chapter.reward.eclats).toBeGreaterThan(0);
      expect(chapter.reward.aube).toBeGreaterThan(0);
    });
  });

  it('ha dieci lettere, quattro eroi, sei varianti di demone e cinque boss', () => {
    expect(LETTERS).toHaveLength(10);
    expect(Object.keys(HEROES)).toEqual(['valjean', 'cosette', 'marius', 'enjolras']);
    expect(Object.keys(DEMON_VARIANTS)).toHaveLength(6);
    expect(Object.keys(BOSSES)).toHaveLength(5);
    for (const variant of Object.values(DEMON_VARIANTS)) {
      expect(ASPECT_IDS).toContain(variant.aspect);
      expect(variant.hp).toBeGreaterThan(0);
    }
    for (const boss of Object.values(BOSSES)) {
      expect(ASPECT_IDS).toContain(boss.weakness);
      expect(boss.attacks.length).toBeGreaterThan(0);
      for (const aspect of boss.phaseWeaknesses ?? []) expect(ASPECT_IDS).toContain(aspect);
    }
  });

  it('definisce potenziamenti, postazioni del santuario e testi IT/EN non vuoti', () => {
    expect(Object.keys(UPGRADES)).toEqual(['force', 'vitalite', 'aube', 'priere']);
    for (const upgrade of Object.values(UPGRADES)) {
      expect(upgrade.maxLevel).toBeGreaterThan(0);
      expect(upgrade.baseCost).toBeGreaterThan(0);
    }
    expect(HUB_SPOT_LIST).toHaveLength(6);
    expect(Object.keys(HUB_SPOTS)).toHaveLength(6);
    for (const chapter of CHAPTERS) {
      expect(chapter.title.it.length).toBeGreaterThan(0);
      expect(chapter.title.en.length).toBeGreaterThan(0);
      expect(chapter.objective.it.length).toBeGreaterThan(0);
      expect(chapter.objective.en.length).toBeGreaterThan(0);
    }
    for (const letter of LETTERS) {
      expect(letter.title.it.length).toBeGreaterThan(0);
      expect(letter.title.en.length).toBeGreaterThan(0);
      expect(letter.body.it.length).toBeGreaterThan(0);
      expect(letter.body.en.length).toBeGreaterThan(0);
    }
  });

  it('ogni cutscene ha slide localizzate e la scelta su Javert è presente', () => {
    expect(CUTSCENE_LIST.length).toBeGreaterThanOrEqual(15);
    let mercyChoice = 0;
    for (const cutscene of CUTSCENE_LIST) {
      expect(cutscene.slides.length).toBeGreaterThan(0);
      for (const slide of cutscene.slides) {
        expect(slide.text.it.trim().length).toBeGreaterThan(0);
        expect(slide.text.en.trim().length).toBeGreaterThan(0);
        if (slide.choice) {
          mercyChoice += 1;
          expect(slide.choice.options.length).toBe(2);
          expect(slide.choice.options.some((option) => option.mercy)).toBe(true);
        }
      }
    }
    expect(mercyChoice).toBe(1);
  });

  it('le slide finali cambiano con misericordia, Aube e lettere', () => {
    const bare = endingSlides({ aubeTotal: 50, mercyJavert: false, letters: 2 });
    const spared = endingSlides({ aubeTotal: 280, mercyJavert: true, letters: 9 });
    const unknown = endingSlides({ aubeTotal: 280, mercyJavert: null, letters: 9 });
    expect(spared.length).toBeGreaterThan(unknown.length);
    expect(bare.some((slide) => slide.text.it.includes('non si seppe più nulla'))).toBe(true);
    expect(spared.some((slide) => slide.text.it.includes('riconoscere la luce'))).toBe(true);
    expect(spared.some((slide) => slide.text.it.includes('9 lettere'))).toBe(true);
    expect(spared.some((slide) => slide.text.en.includes('9 letters'))).toBe(true);
  });
});
