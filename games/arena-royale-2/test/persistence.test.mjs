import test from 'node:test';
import assert from 'node:assert/strict';

function installStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  globalThis.localStorage = {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); },
    clear: () => map.clear(),
    _map: map
  };
  return map;
}

test('legacy ar2.stats.v1 migrates into profile v2', async () => {
  installStorage({
    'ar2.stats.v1': JSON.stringify({ matches: 12, wins: 4, kills: 77, bestPlace: 2, maxStreak: 6 })
  });
  const store = await import('../js/store.js?migrate=1');
  assert.equal(store.profile.v, 2);
  assert.equal(store.profile.stats.matches, 12);
  assert.equal(store.profile.stats.wins, 4);
  assert.equal(store.profile.stats.kills, 77);
  assert.equal(store.profile.stats.bestPlace, 2);
  assert.equal(store.profile.stats.maxStreak, 6);
  // Legacy bestPlace < 1 is clamped.
  assert.ok(store.profile.stats.bestPlace >= 1);
  assert.equal(store.getSound(), true);
});

test('legacy migration clamps absurd legacy values', async () => {
  installStorage({
    'ar2.stats.v1': JSON.stringify({ matches: -5, wins: 'x', kills: 3, bestPlace: 0, maxStreak: -2 })
  });
  const store = await import('../js/store.js?migrate=2');
  assert.equal(store.profile.stats.matches, 0);
  assert.equal(store.profile.stats.wins, 0);
  assert.equal(store.profile.stats.kills, 3);
  assert.equal(store.profile.stats.bestPlace, 1);
  assert.equal(store.profile.stats.maxStreak, 0);
});

test('malformed v2 profile is sanitized field by field', async () => {
  installStorage({
    'ar2.profile.v2': JSON.stringify({
      v: 2, xp: -100, difficulty: 'impossible', skin: 'gold', aimAssist: 'yes',
      skins: ['fake', 'standard', 'duck'], secrets: ['duck', 'fake', 'duck', 7],
      activeMission: 'first-blood',
      daily: { date: '2000-01-01', missionId: 'daily-kills', count: 99, done: true },
      missions: { 'first-blood': { counters: { kills: 500 }, done: false } },
      stats: {
        matches: '7', wins: -2, kills: 'x', bestPlace: 0, maxStreak: -1,
        byDifficulty: { hard: { matches: 2, wins: 1, kills: 5, bestPlace: 0 } }
      }
    })
  });
  const store = await import('../js/store.js?dirty=1');
  const p = store.profile;
  assert.equal(p.xp, 0);
  assert.equal(p.difficulty, 'normal');
  assert.deepEqual(p.skins, ['standard']);
  assert.equal(p.skin, 'standard');
  assert.equal(p.aimAssist, true);
  assert.deepEqual(p.secrets, ['duck']);
  assert.equal(p.missions['first-blood'].counters.kills, 3);
  assert.equal(p.missions['first-blood'].done, true);
  assert.equal(p.stats.matches, 7);
  assert.equal(p.stats.wins, 0);
  assert.equal(p.stats.kills, 0);
  assert.equal(p.stats.bestPlace, 1);
  assert.equal(p.stats.maxStreak, 0);
  assert.equal(p.stats.byDifficulty.hard.matches, 2);
  assert.equal(p.stats.byDifficulty.hard.wins, 1);
  assert.equal(p.stats.byDifficulty.hard.bestPlace, 1);
  // The stored daily is for a past date: getDaily(today) starts fresh.
  assert.equal(p.daily.date, '2000-01-01');
  const today = store.getDaily();
  assert.equal(today.date, store.todayKey());
  assert.equal(today.count, 0);
  assert.equal(today.done, false);
});

test('corrupted v2 JSON falls back to legacy stats', async () => {
  installStorage({
    'ar2.profile.v2': '{not-json',
    'ar2.stats.v1': JSON.stringify({ matches: 3, wins: 1, kills: 9, bestPlace: 4, maxStreak: 2 })
  });
  const store = await import('../js/store.js?corrupt=1');
  assert.equal(store.profile.stats.matches, 3);
  assert.equal(store.profile.stats.wins, 1);
  assert.equal(store.profile.stats.kills, 9);
  assert.equal(store.profile.stats.bestPlace, 4);
});

test('settings survive a reload from storage', async () => {
  const map = installStorage();
  const first = await import('../js/store.js?persist=1');
  first.setDifficulty('legend');
  first.unlockSkin('crimson');
  first.setSkin('crimson');
  first.setAimAssist(false);
  first.addXp(900);
  first.setSound(false);
  first.setLang('en');
  first.setActiveMission('secret-hunter');
  first.applyEventToProfile({ type: 'kill' });
  first.saveProfile();
  map.set('ar2.profile.v2', map.get('ar2.profile.v2'));

  const second = await import('../js/store.js?persist=2');
  assert.equal(second.profile.difficulty, 'legend');
  assert.equal(second.profile.skin, 'crimson');
  assert.ok(second.profile.skins.includes('crimson'));
  assert.equal(second.profile.aimAssist, false);
  assert.equal(second.profile.xp, 900);
  assert.equal(second.getSound(), false);
  assert.equal(second.getLang(), 'en');
  assert.equal(second.profile.activeMission, 'secret-hunter');
  assert.equal(second.profile.missions['first-blood'].counters.kills, 1);
});

test('fresh storage falls through to language from site_lang', async () => {
  installStorage({ site_lang: 'en' });
  const store = await import('../js/store.js?lang=1');
  assert.equal(store.getLang(), 'en');
  assert.equal(store.getDifficulty(), 'normal');
  assert.equal(store.getSound(), true);
});
