/* The Royal Derby — Liquid Glass Meeting: constants, assets, storage keys */

export const LS_KEY = 'pf.derby.save.v2';
export const LEGACY_KEY = 'royalderby_v1';
export const LANG_KEY = 'royalderby.lang';

export const TURNTABLE_COUNT = 24;
export const TURNTABLE_PATH = 'assets/derby/turntable/derby-';
export const STATE_ART = {
  idle: 'assets/derby/state-idle.webp',
  racing: 'assets/derby/state-racing.webp',
  photo: 'assets/derby/state-photo.webp',
  verdict: 'assets/derby/state-verdict.webp'
};
export const BET_ART = {
  win: 'assets/derby/bets/win.webp',
  place: 'assets/derby/bets/place.webp',
  eachway: 'assets/derby/bets/eachway.webp',
  forecast: 'assets/derby/bets/forecast.webp'
};
export const WEATHER_ART = {
  sun: 'assets/derby/weather/sun.webp',
  cloud: 'assets/derby/weather/cloud.webp',
  rain: 'assets/derby/weather/rain.webp',
  wind: 'assets/derby/weather/wind.webp'
};

export const SILKS = ['#9e2b25', '#d4af37', '#2c3550', '#c8791a', '#2b6ea8', '#b8952b', '#6f4b8e', '#a6a8ae'];
export const STAKES = [5, 10, 25, 50, 100];
export const POPULARITY_BIAS = 1.0;
export const MAX_NAME_LENGTH = 22;

export const DEFAULT_WALLET = 500;
export const DEFAULT_SOUND = true;

export const MATERIAL_KEYS = ['Coat', 'Mane', 'Silk', 'SilkTrim', 'Leather', 'Hoof', 'Brass'];
export const HORSE_PARTS = [
  'BodyPivot', 'Neck', 'Head', 'Tail',
  'LegFL', 'LegFL_Knee', 'LegFR', 'LegFR_Knee',
  'LegHL', 'LegHL_Knee', 'LegHR', 'LegHR_Knee', 'Jockey'
];
