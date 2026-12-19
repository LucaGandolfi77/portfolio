/* Minigame factories, keyed by the ids of the GAMES registry (state.js).
 * Every factory returns { start, update, draw, destroy } plus any of
 * key/keyUp/action/pointerDown/pointerMove/pointerUp/pointerHover. */

import { createRunner } from './runner.js';
import { createThrow } from './throw.js';
import { createRaffle } from './raffle.js';
import { createOutfit } from './outfit.js';
import { createDj } from './dj.js';
import { createToast } from './toast.js';
import { createGifts } from './gifts.js';
import { createPhoto } from './photo.js';
import { createTortelli } from './tortelli.js';

export const FACTORIES = {
  runner: createRunner,
  throw: createThrow,
  raffle: createRaffle,
  outfit: createOutfit,
  dj: createDj,
  toast: createToast,
  gifts: createGifts,
  photo: createPhoto,
  tortelli: createTortelli
};
