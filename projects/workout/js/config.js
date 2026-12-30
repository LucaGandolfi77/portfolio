/* Pulse — Liquid Glass Training Club: constants, assets, storage keys */

export const LS_KEY = 'pf.workout.save.v2';
export const LEGACY_KEY = 'workout.settings.v1';
export const LANG_KEY = 'workout.lang';

export const TURNTABLE_COUNT = 24;
export const TURNTABLE_PATH = 'assets/workout/turntable/pulse-';
export const STATE_ART = {
  ready: 'assets/workout/state-ready.webp',
  work: 'assets/workout/state-work.webp',
  rest: 'assets/workout/state-rest.webp',
  complete: 'assets/workout/state-complete.webp'
};
export const CATEGORY_ART = {
  all: 'assets/workout/icons/all.webp',
  chest: 'assets/workout/icons/chest.webp',
  legs: 'assets/workout/icons/legs.webp',
  core: 'assets/workout/icons/core.webp',
  back: 'assets/workout/icons/back.webp',
  cardio: 'assets/workout/icons/cardio.webp'
};
export const CATEGORIES = ['all', 'chest', 'legs', 'core', 'back', 'cardio'];
export const TOKEN_KEYS = ['chest', 'legs', 'core', 'back', 'cardio'];

export const MEDIA_ATTRIBUTION = '© Gym visual — https://gymvisual.com/';
export const MEDIA_URL = 'https://gymvisual.com/';
export const MEDIA_TERMS_URL = 'https://gymvisual.com/content/3-terms-and-conditions-of-use';
export const DATASET_URL = 'https://github.com/hasaneyldrm/exercises-dataset';
export const DATASET_COMMIT = '7455efae41b330c265e7cd4b78dfa848e7ce5ebd';

export const DEFAULTS = { work: 45, rest: 15, rounds: 1, sound: true, voice: false };
export const WORK_RANGE = [1, 999];
export const REST_RANGE = [0, 999];
export const ROUNDS_RANGE = [1, 20];
export const MAX_NAME = 60;
