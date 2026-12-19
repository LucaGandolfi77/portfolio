import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => { store.set(key, String(value)); },
  removeItem: (key) => { store.delete(key); },
  clear: () => { store.clear(); }
};

const { Save, GAMES, OUTFITS, todayKey } = await import('../state.js');

const DAY1 = new Date(2026, 11, 19, 20, 30);
const DAY2 = new Date(2026, 11, 20, 21, 0);
const DAY4 = new Date(2026, 11, 22, 21, 0);

function fresh(lang = 'it') {
  Save.reset();
  Save.data.lang = lang;
}

function playAll(now, score = 100) {
  const results = [];
  for (const game of GAMES) results.push(Save.record(game.id, score, {}, now));
  return results;
}

test('todayKey formats local calendar dates', () => {
  assert.equal(todayKey(new Date(2026, 0, 5, 10, 0)), '2026-01-05');
  assert.equal(todayKey(new Date(2026, 11, 19, 23, 59)), '2026-12-19');
  assert.equal(todayKey(DAY2), '2026-12-20');
});

test('fresh save starts empty with classic outfit', () => {
  fresh();
  assert.equal(GAMES.length, 5);
  assert.equal(Save.total(), 0);
  assert.equal(Save.basePlayedCount(), 0);
  assert.equal(Save.earnedMedalsCount(), 0);
  assert.equal(Save.isDjUnlocked(), false);
  assert.equal(Save.allPlayed(), false);
  assert.equal(Save.outfit().id, 'classic');
  assert.equal(Save.dinnerRank('it'), 'OSPITE ONORARIO');
  assert.equal(Save.dinnerRank('en'), 'HONORABLE GUEST');
  assert.deepEqual(Save.dailyProgress(DAY1), {
    date: '2026-12-19', played: 0, total: 5, remaining: 5, done: false, streak: 0, bestStreak: 0
  });
});

test('record tracks best score, plays and medals', () => {
  fresh();
  const first = Save.record('runner', 700, {}, DAY1);
  assert.equal(first.record, true);
  assert.equal(first.best, 700);
  assert.equal(first.runMedal, 1);
  assert.equal(first.medal, 1);
  assert.equal(Save.data.scores.runner, 700);
  assert.equal(Save.data.plays.runner, 1);

  const lower = Save.record('runner', 500, {}, DAY1);
  assert.equal(lower.record, false);
  assert.equal(lower.best, 700);
  assert.equal(lower.runMedal, 0);
  assert.equal(lower.medal, 1);
  assert.equal(Save.data.plays.runner, 2);

  const better = Save.record('runner', 1300, {}, DAY1);
  assert.equal(better.record, true);
  assert.equal(better.best, 1300);
  assert.equal(better.runMedal, 2);
  assert.equal(Save.data.medals.runner, 2);
  assert.equal(Save.record('runner', -50, {}, DAY1).best, 1300);
});

test('nextThreshold points to the next medal or null after gold', () => {
  fresh();
  assert.deepEqual(Save.nextThreshold('runner', 0), { medal: '🥉', target: 600 });
  assert.deepEqual(Save.nextThreshold('runner', 700), { medal: '🥈', target: 1200 });
  assert.deepEqual(Save.nextThreshold('runner', 1300), { medal: '🥇', target: 1800 });
  assert.equal(Save.nextThreshold('runner', 1800), null);
  assert.equal(Save.nextThreshold('nope', 10), null);
});

test('DJ unlock, pagella counters and totals', () => {
  fresh();
  Save.record('runner', 700, {}, DAY1);
  Save.record('throw', 600, {}, DAY1);
  Save.record('raffle', 400, {}, DAY1);
  assert.equal(Save.basePlayedCount(), 3);
  assert.equal(Save.isDjUnlocked(), false);
  assert.equal(Save.allPlayed(), false);

  Save.record('outfit', 500, {}, DAY1);
  assert.equal(Save.basePlayedCount(), 4);
  assert.equal(Save.isDjUnlocked(), true);
  assert.equal(Save.allPlayed(), false);
  assert.equal(Save.earnedMedalsCount(), 4);

  Save.record('dj', 1300, {}, DAY1);
  assert.equal(Save.allPlayed(), true);
  assert.equal(Save.total(), 700 + 600 + 400 + 500 + 1300);
  assert.equal(Save.earnedMedalsCount(), 5);
  assert.equal(Save.goldMedalsCount(), 0);
  assert.equal(Save.data.scores.runner, 700);
});

test('dinnerRank reacts to violations, totals and gold medals', () => {
  fresh('it');
  Save.record('runner', 100, { tableViolations: 2 }, DAY1);
  Save.record('throw', 100, { tableViolations: 1 }, DAY1);
  assert.equal(Save.dinnerRank('it'), 'ACROBATA RECIDIVO DEI TAVOLI');
  assert.equal(Save.dinnerRank('en'), 'CHRONIC TABLE ACROBAT');

  fresh('it');
  for (const game of GAMES) Save.record(game.id, 1500, {}, DAY1);
  assert.equal(Save.total(), 7500);
  assert.equal(Save.dinnerRank('it'), "IMPIEGATO DELL'ANNO");
  assert.equal(Save.dinnerRank('en'), 'EMPLOYEE OF THE YEAR');

  fresh('it');
  Save.record('runner', 1800, {}, DAY1);
  Save.record('throw', 1800, {}, DAY1);
  Save.record('raffle', 1200, {}, DAY1);
  Save.record('outfit', 820, {}, DAY1);
  Save.record('dj', 4200, {}, DAY1);
  assert.equal(Save.goldMedalsCount(), 5);
  assert.equal(Save.dinnerRank('it'), 'LEGGENDA DELLA CENA AZIENDALE');
  assert.equal(Save.dinnerRank('en'), 'LEGEND OF THE COMPANY DINNER');

  fresh('it');
  Save.record('runner', 1800, {}, DAY1);
  Save.record('throw', 1800, {}, DAY1);
  Save.record('raffle', 1200, {}, DAY1);
  assert.equal(Save.total(), 4800);
  assert.equal(Save.dinnerRank('it'), 'ANIMA DELLA TRATTORIA');
  assert.equal(Save.dinnerRank('en'), 'SOUL OF THE TRATTORIA');
});

test('outfits are validated and persisted', () => {
  fresh();
  assert.equal(Object.keys(OUTFITS).length, 3);
  Save.setOutfit('elegant');
  assert.equal(Save.outfit().id, 'elegant');
  Save.setOutfit('missing');
  assert.equal(Save.outfit().id, 'elegant');
  const raw = JSON.parse(store.get('cdd.save.v2'));
  assert.equal(raw.outfit, 'elegant');
});

test('daily challenge completes with all five games and grows the streak', () => {
  fresh('it');
  for (const id of ['runner', 'throw', 'raffle', 'outfit']) {
    const res = Save.record(id, 100, {}, DAY1);
    assert.equal(res.dailyCompleted, false);
  }
  let daily = Save.dailyProgress(DAY1);
  assert.equal(daily.played, 4);
  assert.equal(daily.remaining, 1);
  assert.equal(daily.done, false);
  assert.equal(daily.streak, 0);

  const last = Save.record('dj', 500, {}, DAY1);
  assert.equal(last.dailyCompleted, true);
  assert.equal(last.streak, 1);
  daily = Save.dailyProgress(DAY1);
  assert.equal(daily.played, 5);
  assert.equal(daily.done, true);
  assert.equal(daily.streak, 1);
  assert.equal(daily.bestStreak, 1);

  /* Extra games the same day never double-count the streak. */
  const extra = Save.record('runner', 200, {}, DAY1);
  assert.equal(extra.dailyCompleted, false);
  assert.equal(extra.streak, 1);
  assert.equal(Save.dailyProgress(DAY1).played, 5);

  /* Next day starts empty, completing again increments the streak. */
  daily = Save.dailyProgress(DAY2);
  assert.equal(daily.played, 0);
  assert.equal(daily.done, false);
  assert.equal(daily.streak, 1);
  const day2 = playAll(DAY2, 300);
  assert.equal(day2[day2.length - 1].dailyCompleted, true);
  assert.equal(day2[day2.length - 1].streak, 2);
  daily = Save.dailyProgress(DAY2);
  assert.equal(daily.done, true);
  assert.equal(daily.streak, 2);
  assert.equal(daily.bestStreak, 2);

  /* Skipping a day resets the current streak but keeps the best one. */
  daily = Save.dailyProgress(DAY4);
  assert.equal(daily.played, 0);
  assert.equal(daily.streak, 2);
  const day4 = playAll(DAY4, 300);
  assert.equal(day4[day4.length - 1].dailyCompleted, true);
  assert.equal(day4[day4.length - 1].streak, 1);
  daily = Save.dailyProgress(DAY4);
  assert.equal(daily.streak, 1);
  assert.equal(daily.bestStreak, 2);
});

test('reset clears progress and the daily streak but keeps the language', () => {
  fresh('en');
  playAll(DAY1, 700);
  const raw = JSON.parse(store.get('cdd.save.v2'));
  assert.equal(raw.daily.date, '2026-12-19');
  assert.equal(raw.daily.played.length, 5);
  assert.equal(raw.streak, 1);
  assert.equal(raw.scores.runner, 700);

  Save.reset();
  assert.equal(Save.data.lang, 'en');
  assert.equal(Save.total(), 0);
  assert.equal(Save.data.streak, 0);
  assert.equal(Save.data.bestStreak, 0);
  assert.equal(Save.dailyProgress(DAY1).played, 0);
  assert.equal(Save.outfit().id, 'classic');
});
