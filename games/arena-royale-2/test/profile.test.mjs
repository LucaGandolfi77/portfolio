import test from 'node:test';
import assert from 'node:assert/strict';
import {
  makeProfile, setDifficulty, getDifficulty, difficultyConfig, setSkin, getSkin, unlockSkin,
  setAimAssist, getAimAssist, setActiveMission, addXp, recordMissionCompletion,
  applyEventToProfile, getDaily, saveDaily, setSecrets, setSkins, recordMatch,
  getSound, setSound, getLang, setLang, saveProfile, todayKey
} from './helpers/store-loader.mjs';
import { discoverSecret } from '../js/secrets.js';
import { dailyFor, MISSION_BY_ID, levelForXp } from '../js/missions.js';

test('fresh profile defaults', () => {
  const fresh = makeProfile();
  assert.equal(fresh.v, 2);
  assert.equal(fresh.xp, 0);
  assert.equal(fresh.difficulty, 'normal');
  assert.equal(fresh.skin, 'standard');
  assert.equal(fresh.aimAssist, true);
  assert.deepEqual(fresh.secrets, []);
  assert.deepEqual(fresh.skins, ['standard']);
  assert.equal(fresh.stats.matches, 0);
  assert.equal(fresh.stats.bestPlace, 99);
  for (const id of ['easy', 'normal', 'hard', 'legend']) {
    assert.deepEqual(fresh.stats.byDifficulty[id], { matches: 0, wins: 0, kills: 0, bestPlace: 99, maxStreak: 0 });
  }
});

test('difficulty selection persists and validates', () => {
  assert.equal(getDifficulty(), 'normal');
  assert.equal(difficultyConfig().id, 'normal');
  assert.equal(setDifficulty('hard'), 'hard');
  assert.equal(getDifficulty(), 'hard');
  assert.equal(difficultyConfig().botHp, 1.25);
  assert.equal(setDifficulty('nope'), 'normal');
  assert.equal(difficultyConfig().id, 'normal');
});

test('XP and levels', () => {
  const r1 = addXp(150);
  assert.equal(r1.gained, 150);
  assert.equal(r1.levelBefore, 1);
  assert.equal(r1.levelAfter, 2);
  assert.equal(r1.leveled, true);
  const r2 = addXp(-50);
  assert.equal(r2.gained, 0);
  assert.equal(r2.leveled, false);
  const r3 = addXp('abc');
  assert.equal(r3.gained, 0);
  assert.equal(levelForXp(400), 3);
});

test('skins must be unlocked before selection', () => {
  assert.equal(setSkin('crimson'), false);
  assert.equal(getSkin(), 'standard');
  assert.equal(unlockSkin('crimson'), true);
  assert.equal(unlockSkin('crimson'), false);
  assert.equal(setSkin('crimson'), true);
  assert.equal(getSkin(), 'crimson');
  assert.equal(setSkin('gold'), false);
  assert.equal(unlockSkin('not-a-skin'), false);
});

test('mission rewards scale with difficulty and unlock skins', () => {
  const mission = MISSION_BY_ID['storm-rider'];
  let res = { completed: [] };
  for (let i = 0; i < 3; i++) res = applyEventToProfile({ type: 'stormSurvived', phase: i + 1 });
  assert.ok(res.completed.some(m => m.id === 'storm-rider'));
  assert.equal(getDaily().count >= 0, true);
  const xpBefore = globalThis.__ar2Store().profile.xp;
  const gain = recordMissionCompletion(mission, 'normal');
  assert.equal(gain.gained, mission.xp);
  assert.ok(gain.leveled || gain.levelAfter >= gain.levelBefore);
  assert.equal(globalThis.__ar2Store().profile.xp, xpBefore + mission.xp);
  assert.ok(globalThis.__ar2Store().profile.skins.includes('crimson'));

  // Hard difficulty multiplies mission XP (×1.5).
  const before = globalThis.__ar2Store().profile.xp;
  const hardGain = recordMissionCompletion(MISSION_BY_ID['first-blood'], 'hard');
  assert.equal(hardGain.gained, Math.round(150 * 1.5));
  assert.equal(globalThis.__ar2Store().profile.xp, before + hardGain.gained);
  // Legend (×2.2).
  const legendGain = recordMissionCompletion(MISSION_BY_ID['collector'], 'legend');
  assert.equal(legendGain.gained, Math.round(150 * 2.2));
});

test('daily challenge advances through profile events and completes once', () => {
  const today = todayKey();
  const tpl = dailyFor(today);
  // Roll the daily back to yesterday so earlier tests can't have completed it.
  saveDaily({ date: '1999-01-01', missionId: tpl.id, count: 0, done: false });
  let completed = false;
  for (let i = 0; i < tpl.target; i++) {
    const res = applyEventToProfile({ type: tpl.event });
    if (res.dailyCompleted) completed = true;
  }
  assert.equal(completed, true);
  const daily = getDaily(today);
  assert.equal(daily.done, true);
  assert.equal(daily.count, tpl.target);
  assert.equal(daily.missionId, tpl.id);
  // Further events do not complete it again.
  const again = applyEventToProfile({ type: tpl.event });
  assert.equal(again.dailyCompleted, false);
  // saveDaily persists a manual roll.
  saveDaily({ date: today, missionId: tpl.id, count: 1, done: false });
  assert.equal(getDaily(today).count, 1);
});

test('recordMatch updates totals and per-difficulty stats', () => {
  const before = globalThis.__ar2Store().stats;
  const priorMatches = before.matches;
  const priorXp = globalThis.__ar2Store().profile.xp;
  recordMatch({ place: 0, kills: 4, won: false, difficulty: 'hard', xp: 60 });
  const stats = globalThis.__ar2Store().stats;
  assert.equal(stats.matches, priorMatches + 1);
  assert.ok(stats.kills >= 4);
  assert.equal(stats.bestPlace, 1);
  assert.equal(stats.byDifficulty.hard.matches >= 1, true);

  recordMatch({ place: 1, kills: 9, won: true, difficulty: 'normal', xp: 140 });
  assert.equal(stats.wins >= 1, true);
  assert.equal(stats.byDifficulty.normal.wins >= 1, true);
  assert.equal(globalThis.__ar2Store().profile.xp, priorXp + 200);
});

test('connected profile events mark missions complete', () => {
  const res = [];
  for (let i = 0; i < 3; i++) res.push(applyEventToProfile({ type: 'kill', longRange: true, weaponKey: 'sniper' }));
  const completedIds = res.flatMap(r => r.completed.map(m => m.id));
  const missions = globalThis.__ar2Store().profile.missions;
  assert.equal(missions['first-blood'].done, true);
  assert.equal(missions.sharpshooter.done, true);
  assert.ok(completedIds.includes('sharpshooter'));
  applyEventToProfile({ type: 'bossKill', boss: true });
  assert.equal(missions['captain-slayer'].done, true);
  applyEventToProfile({ type: 'win', difficulty: 'hard', legendUsed: false });
  assert.equal(missions['hard-victory'].done, true);
  assert.equal(missions['arena-master'].done, false);
  assert.equal(missions['legend-trial'].done, false);
  applyEventToProfile({ type: 'win', difficulty: 'legend', legendUsed: true });
  assert.equal(missions['arena-master'].done, true);
  assert.equal(missions['legend-trial'].done, true);
  applyEventToProfile({ type: 'secret' });
  applyEventToProfile({ type: 'secret' });
  assert.equal(missions['secret-hunter'].done, true);
});

test('secret discovery unlocks the gold skin and validates ids', () => {
  const profile = makeProfile();
  const first = discoverSecret(profile, 'duck');
  assert.equal(first.newly, true);
  assert.equal(first.secret.id, 'duck');
  assert.deepEqual(profile.secrets, ['duck']);
  assert.ok(profile.skins.includes('gold'));
  const second = discoverSecret(profile, 'duck');
  assert.equal(second.newly, false);
  assert.equal(profile.secrets.length, 1);
  const bogus = discoverSecret(profile, 'bogus');
  assert.equal(bogus.newly, false);
  assert.equal(bogus.secret, undefined);
  assert.equal(discoverSecret(null, 'duck').newly, false);
  // Konami/captain secrets have no skin attached.
  discoverSecret(profile, 'konami');
  discoverSecret(profile, 'captain');
  assert.deepEqual(profile.secrets, ['duck', 'konami', 'captain']);
});

test('setAimAssist and setActiveMission persist preferences', () => {
  setAimAssist(false);
  assert.equal(getAimAssist(), false);
  setAimAssist(true);
  assert.equal(getAimAssist(), true);
  setActiveMission('secret-hunter');
  assert.equal(globalThis.__ar2Store().profile.activeMission, 'secret-hunter');
  setSecrets(['duck', 'duck', 'fake']);
  assert.deepEqual(globalThis.__ar2Store().profile.secrets, ['duck']);
  setSkins(['gold', 'fake']);
  assert.deepEqual(globalThis.__ar2Store().profile.skins, ['standard', 'gold']);
  setSkins(['gold', 'crimson']);
  assert.ok(globalThis.__ar2Store().profile.skins.includes('standard'));
});

test('sound and language settings persist', () => {
  assert.equal(getSound(), true);
  setSound(false);
  assert.equal(getSound(), false);
  setLang('en');
  assert.equal(getLang(), 'en');
  assert.equal(globalThis.localStorage.getItem('site_lang'), 'en');
  setLang('xx');
  assert.equal(getLang(), 'it');
});

test('saveProfile writes v2 and legacy mirror', () => {
  saveProfile();
  const v2 = JSON.parse(globalThis.localStorage.getItem('ar2.profile.v2'));
  const legacy = JSON.parse(globalThis.localStorage.getItem('ar2.stats.v1'));
  assert.equal(v2.v, 2);
  assert.deepEqual(Object.keys(legacy).sort(), ['bestPlace', 'kills', 'matches', 'maxStreak', 'wins']);
  assert.equal(legacy.matches, globalThis.__ar2Store().stats.matches);
});
