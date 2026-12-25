import test from 'node:test';
import assert from 'node:assert/strict';
import { TrickEngine } from '../src/engine/tricks.ts';
import {
  MESSAGE_DICTIONARIES,
  dailyStreakNote,
  dailyThemeLabel,
  detectLanguage,
  formatShortDate,
  lineLabel,
  medalLabel,
  setLanguage,
  t,
  zoneLabel
} from '../src/i18n.ts';

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();
}

test('every English key exists in Italian with identical placeholders', () => {
  const en = MESSAGE_DICTIONARIES.en as Record<string, string>;
  const it = MESSAGE_DICTIONARIES.it as Record<string, string>;
  const enKeys = Object.keys(en).sort();
  assert.deepEqual(Object.keys(it).sort(), enKeys);
  for (const key of enKeys) {
    assert.ok(en[key]!.trim().length > 0, `EN ${key} is empty`);
    assert.ok(it[key]!.trim().length > 0, `IT ${key} is empty`);
    assert.deepEqual(placeholders(it[key]!), placeholders(en[key]!), `placeholder mismatch for ${key}`);
  }
});

test('detectLanguage recognises Italian tags and defaults to English', () => {
  assert.equal(detectLanguage('it'), 'it');
  assert.equal(detectLanguage('it-IT'), 'it');
  assert.equal(detectLanguage('IT-ch'), 'it');
  assert.equal(detectLanguage('en-US'), 'en');
  assert.equal(detectLanguage('fr-FR'), 'en');
  assert.equal(detectLanguage(''), 'en');
});

test('t interpolates variables and switches between EN and IT', () => {
  try {
    setLanguage('en');
    assert.equal(t('hud.distanceLeft', { distance: '250' }), '250m LEFT');
    assert.equal(t('result.dailyStreak', { theme: 'Alpenglow Sunset', streak: 3 }), 'Alpenglow Sunset · 3-day streak');
    setLanguage('it');
    assert.equal(t('hud.distanceLeft', { distance: '250' }), '250m ALLA FINE');
    assert.equal(t('menu.dropIn'), 'PARTENZA');
    assert.equal(zoneLabel('SLALOM CURVES'), 'CURVE SLALOM');
    assert.equal(medalLabel('SILVER'), 'ARGENTO');
    assert.equal(lineLabel('park-kicker-rail'), 'KICKER → RAIL');
    assert.equal(dailyThemeLabel('night'), 'Parco Notturno');
    assert.equal(dailyStreakNote('Tramonto Alpenglow', 1), 'Tramonto Alpenglow · 1 giorno di fila');
    assert.equal(dailyStreakNote('Tramonto Alpenglow', 4), 'Tramonto Alpenglow · serie di 4 giorni');
  } finally {
    setLanguage('en');
  }
});

test('formatShortDate localises the day label', () => {
  try {
    setLanguage('en');
    assert.match(formatShortDate('2026-12-19'), /Dec/i);
    setLanguage('it');
    assert.match(formatShortDate('2026-12-19'), /dic/i);
    assert.equal(formatShortDate('bad-date'), 'bad-date');
  } finally {
    setLanguage('en');
  }
});

test('trick engine popups follow the active language', () => {
  const engine = new TrickEngine();
  const texts: string[] = [];
  engine.onPopup = (ev) => texts.push(ev.text);
  try {
    setLanguage('it');
    engine.resetRun();
    engine.onSlalomGate();
    assert.deepEqual(texts, ['PORTA SLALOM +300']);
    engine.onEnterAir();
    engine.onAirUpdate(0.2, Math.PI * 2, 0, 'indy', 2);
    engine.stompLanding();
    assert.ok(texts.some((text) => text.startsWith('STOMPATO! +')));
    engine.onEnterAir();
    engine.onAirUpdate(0.4, Math.PI * 2, 0, 'none', 1);
    engine.breakCombo();
    assert.equal(engine.getComboReadout().label, 'COMBO PERSO');
    assert.ok(texts.includes('WIPEOUT!'));
  } finally {
    setLanguage('en');
  }
  engine.resetRun();
  engine.onSlalomGate();
  assert.ok(texts.includes('SLALOM GATE +300'));
});
