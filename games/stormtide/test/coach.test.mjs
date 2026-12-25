import test from 'node:test';
import assert from 'node:assert/strict';
import { COACH_TIPS, COACH_IDS, COACH_ORDER, HELP_TOPICS, createCoach, sanitizeCoach } from '../src/game/coach.js';
import { migrate, DEFAULT_SAVE } from '../src/meta/save.js';
import en from '../src/i18n/en.js';
import it from '../src/i18n/it.js';

test('coach ids are sanitized on load', () => {
  assert.deepEqual(sanitizeCoach(null), []);
  assert.deepEqual(sanitizeCoach(['welcome', 'nope', 'welcome', 'boss']), ['welcome', 'boss']);
  assert.deepEqual(migrate({ coach: ['welcome', 'ghost', 'boss'] }).coach, ['welcome', 'boss']);
  assert.deepEqual(migrate({}).coach, []);
  assert.deepEqual(DEFAULT_SAVE.coach, []);
});

test('coach walks through welcome, cards, abilities, ultimate and boss once', () => {
  const c = createCoach([]);
  assert.equal(c.poll({ level: 1 }), 'welcome');
  assert.equal(c.poll({ level: 1 }), 'welcome');
  c.dismiss();
  assert.equal(c.poll({ level: 1 }), null);
  assert.equal(c.has('welcome'), true);
  assert.equal(c.poll({ offer: true, level: 2 }), 'cards');
  c.dismiss();
  assert.equal(c.poll({ level: 2 }), null, 'abilities wait for level 3');
  assert.equal(c.poll({ level: 3 }), 'abilities');
  c.dismiss();
  assert.equal(c.poll({ level: 3 }), null);
  assert.equal(c.poll({ level: 3, ultReady: true }), 'ultimate');
  c.dismiss();
  assert.equal(c.poll({ bossSpawned: true }), 'boss');
  c.dismiss();
  assert.equal(c.poll({ level: 9, bossSpawned: true, ultReady: true }), null);
  assert.deepEqual(c.snapshot(), COACH_IDS);
  assert.deepEqual(COACH_ORDER, ['cards', 'boss', 'ultimate', 'welcome', 'abilities']);
  assert.equal(COACH_TIPS.length, 5);
});

test('coach remembers seen tips, can be replayed and skipped', () => {
  const c = createCoach(['welcome', 'cards']);
  assert.equal(c.poll({ offer: true, level: 2 }), null);
  assert.equal(c.poll({ level: 3 }), 'abilities');
  c.skipAll();
  assert.equal(c.poll({ bossSpawned: true, ultReady: true }), null);
  assert.deepEqual(c.snapshot(), COACH_IDS);
  c.reset();
  assert.deepEqual(c.snapshot(), []);
  assert.equal(c.poll({ level: 1 }), 'welcome');
  c.clear();
  assert.equal(c.current, null);
  assert.equal(c.has('welcome'), false);
});

test('coach and help texts exist in both languages', () => {
  for (const dict of [en, it]) {
    assert.ok(dict.guide && dict.guideReset && dict.helpOpen && dict.threat.includes('{n}'));
    for (const id of COACH_IDS) {
      const tip = dict.coach[id];
      assert.ok(tip?.title && tip?.text && tip?.cta, id);
    }
    assert.ok(dict.coach.step.includes('{n}') && dict.coach.skip);
    assert.equal(Object.keys(dict.help).filter(k => !['title', 'close'].includes(k)).length, HELP_TOPICS.length);
    for (const topic of HELP_TOPICS) assert.ok(dict.help[topic]?.title && dict.help[topic]?.text, topic);
  }
});
