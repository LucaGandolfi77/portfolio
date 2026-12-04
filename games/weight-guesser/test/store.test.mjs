import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, memoryStorage, emptyState, STORAGE_KEY } from '../js/store.js';
import { OBJECTS } from '../js/data.js';

const ids = OBJECTS.slice(0, 12).map((item) => item.id);

test('lo stato iniziale è vuoto e coerente', () => {
  const store = createStore(memoryStorage());
  const state = store.get();
  assert.deepEqual(state, emptyState());
  assert.equal(state.museum.constructor, Object);
  assert.equal(state.daily.streak, 0);
});

test('sbloccare un oggetto è idempotente e persiste', () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  assert.equal(store.unlock('teiera'), true);
  assert.equal(store.unlock('teiera'), false);
  assert.ok(store.get().museum.teiera);
  const reloaded = createStore(storage);
  assert.ok(reloaded.get().museum.teiera);
  assert.ok(storage.getItem(STORAGE_KEY).includes('teiera'));
});

test('la pesatura del giorno costruisce la striscia e la azzera dopo un buco', () => {
  const store = createStore(memoryStorage());
  let result = store.recordDaily({ date: '2026-12-01', objectId: 'lucciole', guess: 0.4, score: 900, objects: OBJECTS });
  assert.equal(result.streak, 1);
  result = store.recordDaily({ date: '2026-12-02', objectId: 'teiera', guess: 1.6, score: 800, objects: OBJECTS });
  assert.equal(result.streak, 2);
  result = store.recordDaily({ date: '2026-12-03', objectId: 'sfera', guess: 3, score: 700, objects: OBJECTS });
  assert.equal(result.streak, 3);
  assert.equal(store.get().stats.bestDailyStreak, 3);
  result = store.recordDaily({ date: '2026-12-06', objectId: 'nave', guess: 2, score: 950, objects: OBJECTS });
  assert.equal(result.streak, 1);
  assert.equal(store.dailyFor('2026-12-06').played, true);
  assert.equal(store.dailyFor('2026-12-07').played, false);
  assert.ok(store.get().achievements['giorni-3']);
});

test('il banco aggiorna record, serie e medaglie', () => {
  const store = createStore(memoryStorage());
  store.recordClassic({ score: 7000, rounds: 10, perfects: 2, bestStreak: 5, objects: OBJECTS });
  const stats = store.get().stats;
  assert.equal(stats.games, 1);
  assert.equal(stats.rounds, 10);
  assert.equal(stats.perfects, 2);
  assert.equal(stats.bestScore, 7000);
  assert.equal(stats.bestStreak, 5);
  store.recordClassic({ score: 5000, rounds: 10, perfects: 0, bestStreak: 2, objects: OBJECTS });
  assert.equal(store.get().stats.bestScore, 7000);
  assert.equal(store.get().stats.bestStreak, 5);
  const fresh = store.checkAchievements(OBJECTS);
  assert.ok(store.get().achievements['prima-pesata']);
  assert.ok(store.get().achievements['perfetto']);
  assert.ok(store.get().achievements['serie-5']);
});

test('dieci oggetti sbloccano la medaglia del museo', () => {
  const store = createStore(memoryStorage());
  store.unlockMany(ids.slice(0, 10));
  const fresh = store.checkAchievements(OBJECTS);
  assert.ok(fresh.includes('museo-10'));
  assert.ok(!fresh.includes('museo-28'));
  store.unlockMany(OBJECTS.map((item) => item.id));
  const all = store.checkAchievements(OBJECTS);
  assert.ok(all.includes('museo-28'));
});

test('equilibrio, duello, precisione e filastrocca aggiornano i contatori', () => {
  const store = createStore(memoryStorage());
  store.recordBalance({ score: 3300, perfect: true, rounds: 5, objects: OBJECTS });
  store.recordDuel({ won: true, objects: OBJECTS });
  store.recordEndless({ score: 4200, bestStreak: 7, rounds: 12, objects: OBJECTS });
  store.recordLineup({ score: 2600, perfects: 1, rounds: 3, objects: OBJECTS });
  const stats = store.get().stats;
  assert.equal(stats.games, 4);
  assert.equal(stats.rounds, 5 + 3 + 12 + 3);
  assert.equal(stats.duelWins, 1);
  assert.equal(stats.endlessBest, 12);
  assert.equal(stats.balancePerfects, 1);
  assert.equal(stats.lineupPerfects, 1);
  assert.ok(store.get().achievements['equilibrio-perfetto']);
  assert.ok(store.get().achievements['duello-vinto']);
  assert.ok(store.get().achievements['precisione-10']);
});

test('lingua, audio e tutorial vengono ricordati', () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  store.setLang('en');
  store.setSound(false);
  store.markTutorialSeen();
  const again = createStore(storage);
  assert.equal(again.get().lang, 'en');
  assert.equal(again.get().sound, false);
  assert.equal(again.get().settings.tutorialSeen, true);
});

test('reset cancella tutto', () => {
  const store = createStore(memoryStorage());
  store.unlock('teiera');
  store.recordClassic({ score: 1000, rounds: 10, perfects: 1, bestStreak: 1, objects: OBJECTS });
  store.reset();
  assert.deepEqual(store.get(), emptyState());
});

test('localStorage rotto non fa esplodere il negozio', () => {
  const broken = {
    getItem() { throw new Error('no'); },
    setItem() { throw new Error('no'); },
    removeItem() { throw new Error('no'); },
  };
  const store = createStore(broken);
  assert.deepEqual(store.get(), emptyState());
  assert.doesNotThrow(() => store.unlock('teiera'));
  assert.ok(store.get().museum.teiera);
});
