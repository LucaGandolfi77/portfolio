/**
 * Original score for TWINSPARK SAGA (0.8). Every theme is a compact
 * description that `compose()` turns into an 8-bar A/B loop with pad, bass,
 * lead, arpeggio and drums. Melodies are scale degrees relative to each bar's
 * chord root ('.' rest, '-' hold); written for this game.
 */
import { compose, type Score, type ThemeDef } from '../audio/composer';

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const HARMONIC = [0, 2, 3, 5, 7, 8, 11];

export const THEME_DEFS: Record<string, ThemeDef> = {
  // Title: a music-box waltz-feel lullaby for the workshop clock.
  menu: {
    bpm: 84, root: 60, scale: MAJOR, prog: [0, 3, 5, 4, 0, 3, 4, 0], style: 'waltzy',
    motif: '4 - . 2 0 - . 2 4 - 5 - 4 - . .', answer: '2 - . 0 -1 - . 0 2 - 4 - 2 - . .',
    leadWave: 'triangle', bassWave: 'triangle', leadVol: 0.075, bassVol: 0.07, echo: 0.45, leadOctave: 12
  },
  // Sunfield Plains: an open, skipping walk.
  plains: {
    bpm: 128, root: 62, scale: MAJOR, prog: [0, 4, 5, 3, 0, 4, 3, 4], style: 'stroll',
    motif: '0 . 2 4 . 4 5 4 2 . 0 . 2 - . .', answer: '4 . 2 . 0 . 2 4 5 - 4 . 2 - . .',
    leadWave: 'square', bassWave: 'triangle', leadVol: 0.06, bassVol: 0.085, echo: 0.25
  },
  // Mosswood Forest: dorian, hushed, with space between phrases.
  forest: {
    bpm: 92, root: 57, scale: DORIAN, prog: [0, 3, 0, 4, 5, 3, 6, 4], style: 'calm',
    motif: '0 - 2 - 4 - . . 5 4 2 - . . . .', answer: '4 - 2 - 0 - . . -1 0 2 - - - . .',
    leadWave: 'triangle', bassWave: 'triangle', leadVol: 0.075, bassVol: 0.08, echo: 0.4
  },
  // Cobble Town: busy, friendly, a bit of a shuffle.
  town: {
    bpm: 116, root: 65, scale: MIXOLYDIAN, prog: [0, 3, 6, 0, 3, 4, 6, 4], style: 'stroll',
    motif: '4 . 4 5 4 . 2 . 0 . 2 . 4 - . .', answer: '2 . 2 4 2 . 0 . -1 . 0 . 2 - . .',
    leadWave: 'square', bassWave: 'triangle', leadVol: 0.06, bassVol: 0.08, echo: 0.2
  },
  // Ember Cavern: slow phrygian heat.
  cavern: {
    bpm: 80, root: 52, scale: PHRYGIAN, prog: [0, 1, 0, 6, 0, 1, 5, 4], style: 'dark',
    motif: '0 - - 1 0 - . . 4 - 3 - 1 - . .', answer: '3 - 1 - 0 - . . -1 - 0 - - - . .',
    leadWave: 'sawtooth', bassWave: 'triangle', leadVol: 0.045, bassVol: 0.09, echo: 0.35
  },
  // Cloud Harbour: lilting lydian seaside.
  harbour: {
    bpm: 104, root: 64, scale: LYDIAN, prog: [0, 1, 0, 4, 5, 1, 3, 4], style: 'waltzy',
    motif: '0 - 4 - 3 - 2 - 4 - . . 7 - . .', answer: '6 - 4 - 3 - 1 - 2 - . . 0 - . .',
    leadWave: 'triangle', bassWave: 'triangle', leadVol: 0.075, bassVol: 0.075, echo: 0.4
  },
  // Starlight Keep: a stately hymn.
  keep: {
    bpm: 88, root: 60, scale: MAJOR, prog: [0, 5, 3, 4, 0, 5, 1, 4], style: 'hymn',
    motif: '0 - - - 2 - 4 - 5 - - - 4 - - -', answer: '4 - - - 2 - 0 - 1 - - - 0 - - -',
    leadWave: 'triangle', bassWave: 'triangle', leadVol: 0.08, bassVol: 0.08, echo: 0.3
  },
  // Dune Basin: harmonic minor, swaying.
  dune: {
    bpm: 100, root: 57, scale: HARMONIC, prog: [0, 5, 4, 0, 3, 5, 4, 4], style: 'drive',
    motif: '0 . 1 2 . 1 0 . 4 - 3 2 1 - . .', answer: '2 . 1 0 . -1 0 . 1 - 0 -1 0 - . .',
    leadWave: 'square', bassWave: 'triangle', leadVol: 0.055, bassVol: 0.085, echo: 0.3
  },
  // Frost Peak: sparse bell-like minor.
  frost: {
    bpm: 76, root: 62, scale: MINOR, prog: [0, 5, 2, 6, 0, 5, 3, 4], style: 'calm',
    motif: '7 - . . 4 - . . 2 - 4 - . . . .', answer: '6 - . . 4 - . . 2 - 0 - . . . .',
    leadWave: 'sine', bassWave: 'triangle', leadVol: 0.09, bassVol: 0.075, echo: 0.55, leadOctave: 12
  },
  // Sky Citadel: bright, driving, airborne.
  citadel: {
    bpm: 136, root: 67, scale: MAJOR, prog: [0, 4, 5, 2, 3, 0, 1, 4], style: 'drive',
    motif: '0 2 4 . 7 . 4 2 4 . 5 . 4 - . .', answer: '2 4 5 . 4 . 2 0 2 . 1 . 0 - . .',
    leadWave: 'square', bassWave: 'triangle', leadVol: 0.055, bassVol: 0.085, echo: 0.25
  },
  // Sunken Road: drowned and slow, a lantern swinging.
  sunken: {
    bpm: 72, root: 55, scale: DORIAN, prog: [0, 6, 5, 4, 0, 6, 3, 4], style: 'dark',
    motif: '0 - - - 2 - 3 - 2 - - - 0 - . .', answer: '4 - - - 3 - 2 - 1 - - - 0 - . .',
    leadWave: 'triangle', bassWave: 'sine', leadVol: 0.08, bassVol: 0.09, echo: 0.5
  },
  // Clockwork Wards: ticking sixteenths.
  clockworks: {
    bpm: 120, root: 60, scale: MIXOLYDIAN, prog: [0, 0, 6, 6, 3, 3, 4, 4], style: 'drive',
    motif: '0 0 4 . 0 0 5 . 0 0 4 . 2 . . .', answer: '4 4 2 . 4 4 1 . 4 4 2 . 0 . . .',
    leadWave: 'square', bassWave: 'square', leadVol: 0.05, bassVol: 0.06, echo: 0.15
  },
  // Storm Peak: urgent minor.
  stormpeak: {
    bpm: 140, root: 58, scale: MINOR, prog: [0, 5, 6, 4, 0, 5, 3, 4], style: 'drive',
    motif: '0 . 0 2 3 . 2 0 4 . 3 . 2 - . .', answer: '2 . 2 0 -1 . 0 2 3 . 2 . 0 - . .',
    leadWave: 'sawtooth', bassWave: 'triangle', leadVol: 0.042, bassVol: 0.09, echo: 0.25
  },
  // Night Gate: hushed harmonic-minor approach to the end.
  nightgate: {
    bpm: 82, root: 53, scale: HARMONIC, prog: [0, 3, 4, 0, 5, 3, 1, 4], style: 'dark',
    motif: '4 - 3 - 2 - . . 1 - 2 - . . . .', answer: '0 - 1 - 2 - . . 3 - 2 - - - . .',
    leadWave: 'triangle', bassWave: 'sawtooth', leadVol: 0.075, bassVol: 0.05, echo: 0.45
  },
  // Battle: syncopated call-and-response for the twins.
  battle: {
    bpm: 150, root: 62, scale: DORIAN, prog: [0, 0, 6, 4, 0, 3, 6, 4], style: 'battle',
    motif: '0 . 2 . 4 . 2 4 . 2 0 . 4 - . .', answer: '6 . 4 . 2 . 4 2 . 0 -1 . 0 - . .',
    leadWave: 'square', bassWave: 'triangle', leadVol: 0.055, bassVol: 0.095, echo: 0.15
  },
  // Boss: heavy harmonic minor.
  boss: {
    bpm: 158, root: 57, scale: HARMONIC, prog: [0, 5, 0, 4, 0, 5, 3, 4], style: 'boss',
    motif: '0 . 0 1 2 . 1 0 4 . 0 . 6 - . .', answer: '4 . 4 3 2 . 1 0 -1 . 0 . 1 - . .',
    leadWave: 'sawtooth', bassWave: 'square', leadVol: 0.045, bassVol: 0.06, echo: 0.2, lift: 3
  },
  // Final boss: phrygian, relentless.
  final: {
    bpm: 164, root: 52, scale: PHRYGIAN, prog: [0, 1, 0, 6, 0, 1, 5, 6], style: 'boss',
    motif: '0 1 0 . 4 . 3 1 0 . 4 3 7 - . .', answer: '6 4 3 . 1 . 0 1 3 . 1 0 -1 - . .',
    leadWave: 'sawtooth', bassWave: 'square', leadVol: 0.045, bassVol: 0.06, echo: 0.2, lift: 3
  },
  // Minigames: bouncy arcade.
  minigame: {
    bpm: 144, root: 65, scale: MAJOR, prog: [0, 3, 4, 0, 5, 3, 1, 4], style: 'drive',
    motif: '0 . 4 . 2 . 4 . 7 . 4 . 2 - . .', answer: '5 . 4 . 2 . 0 . 1 . 2 . 0 - . .',
    leadWave: 'square', bassWave: 'triangle', leadVol: 0.055, bassVol: 0.08, echo: 0.2
  },
  // Ending: the title lullaby returns, slower and warmer, as a hymn.
  ending: {
    bpm: 76, root: 60, scale: MAJOR, prog: [0, 3, 5, 4, 0, 3, 4, 0], style: 'hymn',
    motif: '4 - - 2 0 - - 2 4 - 5 - 4 - - -', answer: '2 - - 0 -1 - - 0 2 - 4 - 2 - - -',
    leadWave: 'triangle', bassWave: 'triangle', leadVol: 0.085, bassVol: 0.075, echo: 0.5, leadOctave: 12
  }
};

export const THEMES: Record<string, Score> = Object.fromEntries(
  Object.entries(THEME_DEFS).map(([k, d]) => [k, compose(d)])
);
export type MusicTheme = Score;
export const DEFAULT_THEME = 'plains';
