/** Optional dialogs and minigames are downloaded when first opened. */
export const choosePortrait = (...args: Parameters<typeof import('./portrait').choosePortrait>) =>
  import('./portrait').then(module => module.choosePortrait(...args));
export const homePanel = (...args: Parameters<typeof import('./home').homePanel>) =>
  import('./home').then(module => module.homePanel(...args));
export const interiorDirectory = (...args: Parameters<typeof import('./interiorDirectory').interiorDirectory>) =>
  import('./interiorDirectory').then(module => module.interiorDirectory(...args));
export const piano = (...args: Parameters<typeof import('./piano').piano>) =>
  import('./piano').then(module => module.piano(...args));
export const playCabinet = (...args: Parameters<typeof import('./arcade').playCabinet>) =>
  import('./arcade').then(module => module.playCabinet(...args));
export const playCoinPusher = (...args: Parameters<typeof import('./coinPusher').playCoinPusher>) =>
  import('./coinPusher').then(module => module.playCoinPusher(...args));
export const challenge = (...args: Parameters<typeof import('./challenges').challenge>) =>
  import('./challenges').then(module => module.challenge(...args));
export const playJob = (...args: Parameters<typeof import('../jobs/play').playJob>) =>
  import('../jobs/play').then(module => module.playJob(...args));
export const wildlifeDialog = (...args: Parameters<typeof import('../ecology/dialog').wildlifeDialog>) =>
  import('../ecology/dialog').then(module => module.wildlifeDialog(...args));
export const playPhrase = (...args: Parameters<typeof import('../campaign/panels').playPhrase>) =>
  import('../campaign/panels').then(module => module.playPhrase(...args));
export const recordSignal = (...args: Parameters<typeof import('../campaign/panels').recordSignal>) =>
  import('../campaign/panels').then(module => module.recordSignal(...args));
