import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MISSIONS, MISSION_BY_ID, DAILY_POOL, XP_LEVELS,
  levelForXp, xpProgress, createMissionsState, sanitizeMissionsState, missionProgress,
  applyMissionEvent, firstIncompleteMission, completedMissionCount,
  dailyFor, normalizeDaily, dailyTemplate, applyDailyEvent
} from '../js/missions.js';
import { seeded, hashSeed } from '../js/rng.js';

test('rng helpers are deterministic', () => {
  const a = seeded(12345), b = seeded(12345);
  for (let i = 0; i < 10; i++) assert.equal(a(), b());
  const r = seeded(hashSeed('ar2-daily|2026-12-29'));
  const v = r();
  assert.ok(v >= 0 && v < 1);
  assert.notEqual(hashSeed('a'), hashSeed('b'));
  assert.equal(hashSeed('arena'), hashSeed('arena'));
});

test('10 unique missions with bilingual titles, objectives and XP', () => {
  assert.equal(MISSIONS.length, 10);
  assert.equal(new Set(MISSIONS.map(m => m.id)).size, 10);
  for (const mission of MISSIONS) {
    assert.equal(MISSION_BY_ID[mission.id], mission);
    assert.ok(mission.title.en && mission.title.it, `${mission.id} titles`);
    assert.ok(mission.desc.en && mission.desc.it, `${mission.id} descriptions`);
    assert.ok(mission.xp > 0);
    assert.ok(mission.icon);
    assert.ok(mission.objectives.length >= 1);
    for (const o of mission.objectives) {
      assert.ok(o.id && o.target > 0 && typeof o.match === 'function');
      assert.ok(o.label.en && o.label.it, `${mission.id}/${o.id} labels`);
    }
  }
  assert.deepEqual(new Set(MISSIONS.map(m => m.skin).filter(Boolean)), new Set(['crimson', 'shadow']));
});

test('individual mission rules respond to the right events', () => {
  const event = (type, extra = {}) => ({ type, ...extra });

  const run = (id, events) => {
    const progress = createMissionsState();
    let completions = 0;
    for (const e of events) completions += applyMissionEvent(progress, e).filter(m => m.id === id).length;
    return { progress, completions, done: progress[id].done, counters: progress[id].counters };
  };

  assert.equal(run('first-blood', [event('kill'), event('kill')]).done, false);
  assert.equal(run('first-blood', [event('kill'), event('kill'), event('kill')]).done, true);
  assert.equal(run('first-blood', [event('kill'), event('kill'), event('kill'), event('kill')]).completions, 1);

  const collector = run('collector', Array.from({ length: 5 }, () => event('pickupWeapon', { weapon: 'ar' })));
  assert.equal(collector.done, true);

  const demo = run('demolition', Array.from({ length: 8 }, () => event('crateBreak')));
  assert.equal(demo.done, true);

  // Sharpshooter ignores close-range kills.
  const close = run('sharpshooter', [event('kill', { longRange: false }), event('kill', { longRange: false }), event('kill', { longRange: false })]);
  assert.equal(close.done, false);
  const far = run('sharpshooter', [event('kill', { longRange: true }), event('kill', { longRange: true }), event('kill', { longRange: true })]);
  assert.equal(far.done, true);

  assert.equal(run('storm-rider', Array.from({ length: 3 }, () => event('stormSurvived'))).done, true);
  assert.equal(run('captain-slayer', [event('bossKill')]).done, true);

  assert.equal(run('legend-trial', [event('win', { legendUsed: false })]).done, false);
  assert.equal(run('legend-trial', [event('win', { legendUsed: true })]).done, true);

  assert.equal(run('secret-hunter', [event('secret'), event('secret')]).done, true);

  assert.equal(run('hard-victory', [event('win', { difficulty: 'normal' })]).done, false);
  assert.equal(run('hard-victory', [event('win', { difficulty: 'hard' })]).done, true);
  assert.equal(run('hard-victory', [event('win', { difficulty: 'legend' })]).done, true);

  assert.equal(run('arena-master', [event('win', { difficulty: 'hard' })]).done, false);
  assert.equal(run('arena-master', [event('win', { difficulty: 'legend' })]).done, true);
});

test('mission progress tracks counters, ratios and completion helpers', () => {
  const progress = createMissionsState();
  applyMissionEvent(progress, { type: 'kill' });
  applyMissionEvent(progress, { type: 'kill' });
  const p = missionProgress(MISSION_BY_ID['first-blood'], progress);
  assert.equal(p.done, false);
  assert.equal(p.objectives[0].count, 2);
  assert.ok(Math.abs(p.ratio - 2 / 3) < 1e-9);
  assert.equal(completedMissionCount(progress), 0);
  assert.equal(firstIncompleteMission(progress, 'first-blood'), 'first-blood');

  applyMissionEvent(progress, { type: 'kill' });
  assert.equal(progress['first-blood'].done, true);
  assert.equal(completedMissionCount(progress), 1);
  assert.equal(firstIncompleteMission(progress, 'first-blood'), 'collector');
  assert.equal(firstIncompleteMission(progress, 'secret-hunter'), 'secret-hunter');

  // All done: fall back to the last mission.
  for (const m of MISSIONS) {
    progress[m.id].done = true;
    for (const o of m.objectives) progress[m.id].counters[o.id] = o.target;
  }
  assert.equal(completedMissionCount(progress), 10);
  assert.equal(firstIncompleteMission(progress, 'first-blood'), MISSIONS[MISSIONS.length - 1].id);
});

test('sanitizeMissionsState repairs malformed data', () => {
  const fresh = createMissionsState();
  assert.deepEqual(sanitizeMissionsState(null), fresh);
  assert.deepEqual(sanitizeMissionsState('broken'), fresh);
  const dirty = {
    'first-blood': { counters: { kills: 99 }, done: false },
    collector: { counters: { picks: -5 }, done: false },
    demolition: { counters: { crates: 3.9 } },
    nope: { counters: { x: 1 }, done: true }
  };
  const clean = sanitizeMissionsState(dirty);
  assert.equal(clean['first-blood'].counters.kills, 3);
  assert.equal(clean['first-blood'].done, true);
  assert.equal(clean.collector.counters.picks, 0);
  assert.equal(clean.collector.done, false);
  assert.equal(clean.demolition.counters.crates, 3);
  assert.equal(clean.nope, undefined);
});

test('XP curve and levels', () => {
  assert.equal(levelForXp(0), 1);
  assert.equal(levelForXp(-50), 1);
  assert.equal(levelForXp(XP_LEVELS[1] - 1), 1);
  assert.equal(levelForXp(XP_LEVELS[1]), 2);
  assert.equal(levelForXp(XP_LEVELS[2]), 3);
  assert.equal(levelForXp(1e9), XP_LEVELS.length);
  for (let i = 1; i < XP_LEVELS.length; i++) assert.ok(XP_LEVELS[i] > XP_LEVELS[i - 1]);

  const early = xpProgress(0);
  assert.equal(early.level, 1);
  assert.equal(early.current, 0);
  assert.equal(early.next, XP_LEVELS[1]);
  assert.equal(early.ratio, 0);
  assert.equal(early.needed, XP_LEVELS[1]);

  const mid = xpProgress(75);
  assert.equal(mid.level, 1);
  assert.equal(mid.into, 75);
  assert.equal(mid.ratio, 0.5);

  const max = xpProgress(XP_LEVELS[XP_LEVELS.length - 1] + 500);
  assert.equal(max.level, XP_LEVELS.length);
  assert.equal(max.next, null);
  assert.equal(max.ratio, 1);
  assert.equal(max.needed, 0);
});

test('daily challenge is deterministic per date and rotates through the pool', () => {
  assert.equal(DAILY_POOL.length, 4);
  for (const item of DAILY_POOL) {
    assert.ok(item.id && item.event && item.target > 0 && item.xp > 0);
    assert.ok(item.title.en && item.title.it && item.desc.en && item.desc.it);
  }
  assert.equal(dailyFor('2026-12-29').id, dailyFor('2026-12-29').id);
  const seen = new Set();
  for (let d = 1; d <= 28; d++) seen.add(dailyFor(`2026-02-${String(d).padStart(2, '0')}`).id);
  assert.ok(seen.size >= 3, 'daily rotates across the pool');

  const tpl = dailyFor('2026-12-29');
  const base = normalizeDaily(null, '2026-12-29');
  assert.equal(base.date, '2026-12-29');
  assert.equal(base.missionId, tpl.id);
  assert.equal(base.count, 0);
  assert.equal(base.done, false);

  // Old date resets.
  const old = normalizeDaily({ date: '2026-12-28', missionId: tpl.id, count: 99, done: true }, '2026-12-29');
  assert.equal(old.date, '2026-12-29');
  assert.equal(old.count, 0);
  assert.equal(old.done, false);

  // Wrong event does not advance.
  const wrongEvent = tpl.event === 'kill' ? 'crateBreak' : 'kill';
  const untouched = applyDailyEvent(base, '2026-12-29', { type: wrongEvent });
  assert.equal(untouched.daily.count, 0);
  assert.equal(untouched.completed, false);

  // Matching events complete it and further events are ignored.
  let daily = base;
  let completions = 0;
  for (let i = 0; i < tpl.target + 2; i++) {
    const res = applyDailyEvent(daily, '2026-12-29', { type: tpl.event });
    daily = res.daily;
    if (res.completed) completions++;
  }
  assert.equal(completions, 1);
  assert.equal(daily.count, tpl.target);
  assert.equal(daily.done, true);
  assert.equal(dailyTemplate(daily.missionId).id, tpl.id);
  assert.equal(dailyTemplate('missing').id, DAILY_POOL[0].id);
});
