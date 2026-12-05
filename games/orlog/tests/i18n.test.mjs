import test from 'node:test';
import assert from 'node:assert/strict';
import { STRINGS } from '../js/strings.js';
import { BOSSES, FAVORS, MODES, RELICS, TALENTS } from '../js/config.js';

function keys(value, prefix = '') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [prefix];
  return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? prefix + '.' + key : key));
}

test('EN and IT dictionaries have the same keys', () => {
  const en = keys(STRINGS.en).sort();
  const it = keys(STRINGS.it).sort();
  assert.deepEqual(it, en);
});

test('every game registry has localized copy', () => {
  for (const mode of MODES) {
    assert.ok(STRINGS.en.modes[mode.id]?.name);
    assert.ok(STRINGS.it.modes[mode.id]?.name);
  }
  for (const favor of FAVORS) {
    assert.ok(STRINGS.en.favors[favor.id]?.name);
    assert.ok(STRINGS.it.favors[favor.id]?.name);
  }
  for (const relic of RELICS) {
    assert.ok(STRINGS.en.relics[relic.id]?.name);
    assert.ok(STRINGS.it.relics[relic.id]?.name);
  }
  for (const talent of TALENTS) {
    assert.ok(STRINGS.en.talentsList[talent.id]?.name);
    assert.ok(STRINGS.it.talentsList[talent.id]?.name);
  }
  for (const boss of BOSSES) {
    for (const lang of ['en', 'it']) {
      const entry = STRINGS[lang].bosses[boss.id];
      assert.ok(entry?.title && entry.lore, `${lang}.${boss.id}`);
      for (const kind of ['intro', 'taunt', 'hit', 'win', 'lose']) {
        assert.ok(entry[kind]?.length, `${lang}.${boss.id}.${kind}`);
      }
    }
  }
});

test('cozy favors are present in the registry', () => {
  assert.equal(FAVORS.length, 11);
  assert.ok(FAVORS.some((favor) => favor.id === 'frigg' && favor.kind === 'healGain'));
  assert.ok(FAVORS.some((favor) => favor.id === 'njord' && favor.kind === 'blockRanged'));
});

test('share text distinguishes victory and defeat', async () => {
  const { resultText } = await import('../js/share.js');
  const win = resultText({ won: true, mode: 'Classic', boss: 'Sven', rounds: 3, score: 120, combo: 2 });
  const loss = resultText({ won: false, mode: 'Classic', boss: 'Sven', rounds: 3, score: 0, combo: 2 });
  assert.match(win, /bested|battuto/);
  assert.match(loss, /won|ha vinto/);
  assert.notEqual(win, loss);
});
