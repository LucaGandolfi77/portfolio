import fidenza from './fidenza.js';
import aitale from './aitale.js';
import proust from './proust.js';
import karamazov from './karamazov.js';
import luca from './luca.js';

export const STORIES = [fidenza, aitale, proust, karamazov, luca];
export const STORY_BY_ID = Object.fromEntries(STORIES.map((story) => [story.id, story]));
export const STORY_IDS = STORIES.map((story) => story.id);
