import test from 'node:test';
import assert from 'node:assert/strict';
import { SHARE_CARD_SIZE, ShareCard, buildShareText, shareFilename, shareHeadline, shareKicker } from '../src/shareCard.ts';
import type { ShareCardPayload } from '../src/shareCard.ts';
import { setLanguage } from '../src/i18n.ts';

const SLOPESTYLE: ShareCardPayload = {
  mode: 'slopestyle',
  medal: 'SILVER',
  score: 21500,
  bestCombo: 5400,
  topSpeedKmh: 53.2,
  distance: 2502,
  gear: 'snowboard',
  dateKey: '2026-12-19',
  lighting: 'sunset'
};

const DAILY: ShareCardPayload = {
  mode: 'daily',
  medal: 'NONE',
  score: 18750,
  bestCombo: 4200,
  topSpeedKmh: 52,
  distance: 1502,
  gear: 'skis',
  dateKey: '2026-12-19',
  dailyNewBest: true,
  dailyStreak: 3,
  lighting: 'sunset',
  newlyUnlocked: ['Glacier Mint']
};

const ENDLESS: ShareCardPayload = { ...SLOPESTYLE, mode: 'endless', medal: 'NONE', score: 7600, distance: 3200 };

test('share card size and filenames are stable per mode', () => {
  assert.equal(SHARE_CARD_SIZE.width, 1080);
  assert.equal(SHARE_CARD_SIZE.height, 1350);
  assert.equal(ShareCard.size, SHARE_CARD_SIZE);
  assert.equal(ShareCard.shareFilename(SLOPESTYLE), 'alpine-shred-slopestyle-21500.png');
  assert.equal(ShareCard.shareFilename(DAILY), 'alpine-shred-daily-2026-12-19.png');
  assert.equal(ShareCard.shareFilename({ ...DAILY, dateKey: 'bad/date' }), 'alpine-shred-daily-today.png');
  assert.equal(ShareCard.shareFilename(ENDLESS), 'alpine-shred-endless-3200m-7600.png');
  assert.equal(shareFilename({ ...SLOPESTYLE, score: -50 }), 'alpine-shred-slopestyle-0.png');
});

test('share headline, kicker and text in English', () => {
  try {
    setLanguage('en');
    assert.equal(shareHeadline(SLOPESTYLE), 'SILVER MEDAL!');
    assert.equal(shareHeadline({ ...SLOPESTYLE, medal: 'GOLD' }), 'GOLD MEDAL!');
    assert.equal(shareHeadline({ ...SLOPESTYLE, medal: 'BRONZE' }), 'BRONZE MEDAL!');
    assert.equal(shareHeadline({ ...SLOPESTYLE, medal: 'NONE' }), 'RUN COMPLETE');
    assert.equal(shareHeadline(DAILY), 'NEW DAILY BEST!');
    assert.equal(shareHeadline({ ...DAILY, dailyNewBest: false }), 'DAILY COMPLETE');
    assert.equal(shareHeadline(ENDLESS), 'RUN COMPLETE');

    assert.equal(shareKicker(SLOPESTYLE), 'SLOPESTYLE FINISH');
    assert.equal(shareKicker(DAILY), 'DAILY DESCENT · Dec 19');
    assert.equal(shareKicker(ENDLESS), 'ENDLESS');

    const { title, text } = buildShareText(SLOPESTYLE);
    assert.equal(title, 'ALPINE SHRED — SILVER MEDAL!');
    assert.match(text, /21,500 score/);
    assert.match(text, /best combo 5,400/);
    assert.match(text, /53 km\/h/);

    const dailyText = buildShareText(DAILY);
    assert.equal(dailyText.title, 'ALPINE SHRED — NEW DAILY BEST!');
    assert.match(dailyText.text, /Alpenglow Sunset · 3-day streak/);
  } finally {
    setLanguage('en');
  }
});

test('share headline, kicker and text in Italian', () => {
  try {
    setLanguage('it');
    assert.equal(shareHeadline(SLOPESTYLE), "MEDAGLIA D'ARGENTO!");
    assert.equal(shareHeadline({ ...SLOPESTYLE, medal: 'GOLD' }), "MEDAGLIA D'ORO!");
    assert.equal(shareHeadline({ ...SLOPESTYLE, medal: 'BRONZE' }), 'MEDAGLIA DI BRONZO!');
    assert.equal(shareHeadline({ ...SLOPESTYLE, medal: 'NONE' }), 'RUN COMPLETATA');
    assert.equal(shareHeadline(DAILY), 'NUOVO RECORD DEL GIORNO!');
    assert.equal(shareHeadline({ ...DAILY, dailyNewBest: false }), 'DISCESA COMPLETATA');
    assert.equal(shareKicker(SLOPESTYLE), 'TRAGUARDO SLOPESTYLE');
    assert.equal(shareKicker(DAILY), 'DISCESA DEL GIORNO · 19 dic');
    assert.equal(shareKicker(ENDLESS), 'ENDLESS');

    const { title, text } = buildShareText(SLOPESTYLE);
    assert.equal(title, "ALPINE SHRED — MEDAGLIA D'ARGENTO!");
    assert.match(text, /21\.500 punti/);
    assert.match(text, /miglior combo 5400/);
    assert.match(text, /53 km\/h/);

    const dailyText = buildShareText(DAILY);
    assert.equal(dailyText.title, 'ALPINE SHRED — NUOVO RECORD DEL GIORNO!');
    assert.match(dailyText.text, /Tramonto Alpenglow · serie di 3 giorni/);
    assert.equal(ShareCard.shareFilename(DAILY), 'alpine-shred-daily-2026-12-19.png');
  } finally {
    setLanguage('en');
  }
});
