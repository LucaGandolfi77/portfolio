import { describe, expect, it } from 'vitest';
import { GameState, SAVE_KEY, createDefaultSave } from '../src/game/GameState';
import { upgradeCost } from '../src/data/upgrades';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
  };
}

describe('GameState — salvataggi, economia e progressione', () => {
  it('parte da un salvataggio pulito con due eroi e il primo rullo aperto', () => {
    const state = new GameState(null);
    expect(state.data.version).toBe(1);
    expect(state.data.unlockedChapters).toEqual(['montreuil']);
    expect(state.data.unlockedHeroes).toEqual(['valjean', 'cosette']);
    expect(state.data.selectedHeroP1).toBe('valjean');
    expect(state.data.eclats).toBe(60);
    expect(state.totalAube()).toBe(0);
  });

  it('salva e ricarica round-trip, ignorando dati corrotti', () => {
    const storage = memoryStorage();
    const state = new GameState(storage);
    state.collectLetter('lettre_myriel');
    state.setMercyJavert(true);
    state.setSetting('music', false);
    const reloaded = new GameState(storage);
    expect(reloaded.data.letters).toEqual(['lettre_myriel']);
    expect(reloaded.data.mercyJavert).toBe(true);
    expect(reloaded.data.settings.music).toBe(false);
    storage.map.set(SAVE_KEY, '{rotto');
    expect(new GameState(storage).data).toEqual(createDefaultSave());
    storage.map.set(SAVE_KEY, JSON.stringify({ version: 2, eclats: 999 }));
    expect(new GameState(storage).data.eclats).toBe(60);
  });

  it('compra potenziamenti rispettando costo, saldo e livello massimo', () => {
    const state = new GameState(memoryStorage());
    expect(state.data.eclats).toBe(60);
    expect(state.upgradeCost('force')).toBe(upgradeCost('force', 0));
    expect(state.buyUpgrade('force')).toBe(true);
    expect(state.data.eclats).toBe(5);
    expect(state.data.upgrades.force).toBe(1);
    expect(state.buyUpgrade('force')).toBe(false);
    state.data.eclats = 10000;
    while (state.buyUpgrade('force')) {
      /* sale fino al massimo */
    }
    expect(state.data.upgrades.force).toBe(5);
    expect(state.buyUpgrade('force')).toBe(false);
  });

  it('completa i rulli, sblocca il successivo, gli eroi e registra l’Aube migliore', () => {
    const state = new GameState(memoryStorage());
    const first = state.completeChapter('montreuil', 70, 110);
    expect(first.next).toBe('montfermeil');
    expect(state.isChapterUnlocked('montfermeil')).toBe(true);
    expect(state.data.chapterAube.montreuil).toBe(70);
    expect(state.data.eclats).toBe(60 + 110);
    expect(state.completeChapter('montreuil', 40, 110).next).toBe('montfermeil');
    expect(state.data.chapterAube.montreuil).toBe(70);
    state.completeChapter('montfermeil', 80, 130);
    state.completeChapter('paris', 90, 150);
    expect(state.data.unlockedHeroes).toContain('marius');
    state.completeChapter('barricade', 100, 180);
    expect(state.data.unlockedHeroes).toContain('enjolras');
    expect(state.data.unlockedChapters).toContain('abime');
    const last = state.completeChapter('abime', 120, 220);
    expect(last.next).toBeNull();
    expect(state.data.bossesDefeated).toContain('roi');
    expect(state.totalAube()).toBe(70 + 80 + 90 + 100 + 120);
  });

  it('valida la scelta degli eroi, co-op, lettere e civili senza duplicati', () => {
    const state = new GameState(memoryStorage());
    expect(state.selectHero(1, 'marius')).toBe(false);
    expect(state.selectHero(2, 'cosette')).toBe(true);
    expect(state.data.selectedHeroP2).toBe('cosette');
    expect(state.toggleCoOp()).toBe(true);
    expect(state.collectLetter('lettre_fantine')).toBe(true);
    expect(state.collectLetter('lettre_fantine')).toBe(false);
    expect(state.collectLetter('non_esiste')).toBe(false);
    expect(state.rescueCivilian('montreuil_c1')).toBe(true);
    expect(state.rescueCivilian('montreuil_c1')).toBe(false);
    expect(state.data.eclats).toBe(60 + 20);
  });

  it('resetStory conserva i potenziamenti e le lettere, resetAll azzera tutto tranne le impostazioni', () => {
    const state = new GameState(memoryStorage());
    state.data.eclats = 500;
    state.buyUpgrade('vitalite');
    state.collectLetter('lettre_myriel');
    state.completeChapter('montreuil', 60, 110);
    state.setSetting('showHints', false);
    state.resetStory();
    expect(state.data.completedChapters).toEqual([]);
    expect(state.data.unlockedChapters).toEqual(['montreuil']);
    expect(state.data.letters).toEqual(['lettre_myriel']);
    expect(state.data.upgrades.vitalite).toBe(1);
    state.resetAll();
    expect(state.data.letters).toEqual([]);
    expect(state.data.upgrades.vitalite).toBe(0);
    expect(state.data.settings.showHints).toBe(false);
  });

  it('carica salvataggi parziali o con eroi non più validi senza rompersi', () => {
    const storage = memoryStorage();
    storage.map.set(
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        eclats: 25,
        completedChapters: ['montreuil', 'sconosciuto'],
        unlockedChapters: ['montreuil', 'non-valido'],
        selectedHeroP1: 'marius',
        selectedHeroP2: 'enjolras',
        chapterAube: { montreuil: 55, paese: 99 },
        upgrades: { force: 99 },
      }),
    );
    const state = new GameState(storage);
    expect(state.data.completedChapters).toEqual(['montreuil']);
    expect(state.data.unlockedChapters).toContain('montfermeil');
    expect(state.data.selectedHeroP1).toBe('valjean');
    expect(state.data.unlockedHeroes).toEqual(['valjean', 'cosette']);
    expect(state.data.upgrades.force).toBe(5);
    expect(state.data.chapterAube).toEqual({ montreuil: 55 });
  });
});
