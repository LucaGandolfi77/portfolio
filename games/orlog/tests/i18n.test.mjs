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
      assert.ok(entry?.name && entry?.title && entry?.lore, `${lang}.${boss.id}`);
      for (const kind of ['intro', 'taunt', 'hit', 'win', 'lose']) {
        assert.ok(entry[kind]?.length, `${lang}.${boss.id}.${kind}`);
      }
    }
    assert.notEqual(STRINGS.en.bosses[boss.id].name, '', boss.id);
  }
});

test('La Saga del Gelo is present in the registry and localised', () => {
  assert.equal(FAVORS.length, 13);
  assert.equal(BOSSES.length, 15);
  assert.equal(RELICS.length, 7);
  assert.equal(TALENTS.length, 7);
  assert.ok(FAVORS.some((favor) => favor.id === 'frigg' && favor.kind === 'healGain'));
  assert.ok(FAVORS.some((favor) => favor.id === 'njord' && favor.kind === 'blockRanged'));
  assert.ok(FAVORS.some((favor) => favor.id === 'bragi' && favor.kind === 'healGain'));
  assert.ok(FAVORS.some((favor) => favor.id === 'forseti' && favor.kind === 'blockAll'));
  assert.ok(RELICS.some((relic) => relic.id === 'ring'));
  assert.ok(TALENTS.some((talent) => talent.id === 'skald'));
  for (const id of ['b11', 'b12', 'b13', 'b14', 'b15']) {
    assert.ok(BOSSES.some((boss) => boss.id === id), id);
    assert.ok(STRINGS.en.bosses[id].name && STRINGS.it.bosses[id].name, `${id} name`);
  }
  assert.match(STRINGS.it.bosses.b11.name, /Hakon/);
  assert.match(STRINGS.it.modes.campaign.desc, /Quindici/);
  assert.match(STRINGS.en.modes.campaign.desc, /Fifteen/);
});

test('share text distinguishes victory and defeat', async () => {
  const { resultText } = await import('../js/share.js');
  const win = resultText({ won: true, mode: 'Classic', boss: 'Sven', rounds: 3, score: 120, combo: 2 });
  const loss = resultText({ won: false, mode: 'Classic', boss: 'Sven', rounds: 3, score: 0, combo: 2 });
  assert.match(win, /bested|battuto/);
  assert.match(loss, /won|ha vinto/);
  assert.notEqual(win, loss);
});
