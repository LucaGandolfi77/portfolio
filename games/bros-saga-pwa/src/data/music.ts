/**
 * Chiptune score. Every theme is a 16-step loop: a scale-degree lead, a
 * scale-degree bass and a 16-character drum pattern (k = kick, s = snare,
 * h = hat, . = rest). Scale degrees wrap by octave, so 7 is the octave root.
 */
export interface MusicTheme {
  bpm: number;
  root: number;
  scale: number[];
  lead: (number | null)[];
  bass: (number | null)[];
  drums: string;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  leadVol: number;
  bassVol: number;
  echo: number;
  leadOctave?: number;
}

const L = (s: string): (number | null)[] => s.trim().split(/\s+/).map((v) => (v === '.' ? null : Number(v)));
const D = (s: string): string => s.replace(/\s/g, '');

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10];

export const THEMES: Record<string, MusicTheme> = {
  menu: {
    bpm: 88, root: 60, scale: MAJOR,
    lead: L('0 . 4 . 7 . 9 . 7 . 4 . 2 . 4 . 5 . 4 . 2 . 0 . 2 . 4 . 7 . . .'),
    bass: L('0 . . . 3 . . . 4 . . . 4 . . . 0 . . . 5 . . . 4 . . . 3 . . .'),
    drums: D('k.......h.......'),
    leadWave: 'triangle', bassWave: 'triangle', leadVol: 0.08, bassVol: 0.075, echo: 0.45
  },
  plains: {
    bpm: 132, root: 60, scale: MAJOR,
    lead: L('0 . 4 . 7 . 4 . 2 . 4 . 7 . 9 .'),
    bass: L('0 . . . 3 . . . 4 . . . 4 . . .'),
    drums: D('k.h.s.h.k.h.s.h.'),
    leadWave: 'square', bassWave: 'triangle', leadVol: 0.07, bassVol: 0.085, echo: 0.3
  },
  forest: {
    bpm: 96, root: 57, scale: MINOR,
    lead: L('0 . 3 . 7 . 5 . 3 . 2 . 0 . . .'),
    bass: L('0 . . . 5 . . . 3 . . . 4 . . .'),
    drums: D('k..hs...k..hs...'),
    leadWave: 'triangle', bassWave: 'triangle', leadVol: 0.075, bassVol: 0.08, echo: 0.35
  },
  town: {
    bpm: 120, root: 65, scale: MAJOR,
    lead: L('0 . 2 . 4 . 5 . 4 . 2 . 0 . 4 .'),
    bass: L('0 . . . 4 . . . 5 . . . 3 . . .'),
    drums: D('k.h.s.h.k.h.s.h.'),
    leadWave: 'square', bassWave: 'triangle', leadVol: 0.065, bassVol: 0.08, echo: 0.25
  },
  cavern: {
    bpm: 84, root: 53, scale: MINOR,
    lead: L('0 . . 3 . . 5 . . 3 . 0 . . 2 .'),
    bass: L('0 . . . . . 5 . . . . . 3 . . .'),
    drums: D('k...h...s...h...'),
    leadWave: 'square', bassWave: 'triangle', leadVol: 0.07, bassVol: 0.09, echo: 0.45
  },
  harbour: {
    bpm: 100, root: 55, scale: MAJOR,
    lead: L('0 . 4 . 7 . 9 . 7 . 4 . 2 . 4 .'),
    bass: L('0 . . . 4 . . . 5 . . . 3 . . .'),
    drums: D('k..hs..hk..hs...'),
    leadWave: 'triangle', bassWave: 'triangle', leadVol: 0.075, bassVol: 0.08, echo: 0.3
  },
  keep: {
    bpm: 108, root: 52, scale: MINOR,
    lead: L('0 . 2 . 4 . 7 . 4 . 2 . 0 . 5 .'),
    bass: L('0 . . . 5 . . . 3 . . . 4 . . .'),
    drums: D('k.h.s.h.k.h.s.h.'),
    leadWave: 'square', bassWave: 'triangle', leadVol: 0.065, bassVol: 0.085, echo: 0.25
  },
  dune: {
    bpm: 144, root: 55, scale: PHRYGIAN,
    lead: L('0 . 1 . 4 . 5 . 4 . 1 . 0 . 4 .'),
    bass: L('0 . . . 1 . . . 4 . . . 3 . . .'),
    drums: D('k.hks.h.k.hks.h.'),
    leadWave: 'square', bassWave: 'triangle', leadVol: 0.065, bassVol: 0.085, echo: 0.15
  },
  frost: {
    bpm: 100, root: 61, scale: MINOR,
    lead: L('7 . 4 . 2 . 0 . 2 . 4 . 7 . 9 .'),
    bass: L('0 . . . 5 . . . 3 . . . 4 . . .'),
    drums: D('k...h...s...h...'),
    leadWave: 'triangle', bassWave: 'triangle', leadVol: 0.08, bassVol: 0.075, echo: 0.5
  },
  citadel: {
    bpm: 116, root: 59, scale: MINOR,
    lead: L('0 . 4 . 7 . 9 . 11 . 9 . 7 . 4 .'),
    bass: L('0 . . . 5 . . . 3 . . . 4 . . .'),
    drums: D('k.h.s.h.k.h.s.h.'),
    leadWave: 'square', bassWave: 'triangle', leadVol: 0.07, bassVol: 0.085, echo: 0.35
  },
  sunken: {
    bpm: 76, root: 53, scale: MINOR,
    lead: L('0 . . 3 . . 5 . . 3 . . 2 . . .'),
    bass: L('0 . . . . . 5 . . . . . 3 . . .'),
    drums: D('k...h...s...h...'),
    leadWave: 'triangle', bassWave: 'triangle', leadVol: 0.08, bassVol: 0.085, echo: 0.5
  },
  clockworks: {
    bpm: 150, root: 57, scale: DORIAN,
    lead: L('0 2 4 7 4 2 0 2 4 7 9 7 4 2 0 2'),
    bass: L('0 . . . 3 . . . 4 . . . 4 . . .'),
    drums: D('khhkshhkkhhkshhh'),
    leadWave: 'square', bassWave: 'square', leadVol: 0.055, bassVol: 0.075, echo: 0
  },
  stormpeak: {
    bpm: 160, root: 52, scale: MINOR,
    lead: L('0 4 7 4 0 4 7 9 7 4 0 4 7 4 2 0'),
    bass: L('0 . 0 . 5 . 5 . 3 . 3 . 4 . 4 .'),
    drums: D('khshkhshkhshkhsh'),
    leadWave: 'square', bassWave: 'square', leadVol: 0.06, bassVol: 0.08, echo: 0
  },
  nightgate: {
    bpm: 72, root: 48, scale: MINOR,
    lead: L('0 . . 3 . . 7 . . 5 . . 3 . . 2'),
    bass: L('0 . . . . . 5 . . . . . 3 . . .'),
    drums: D('k.......s...h...'),
    leadWave: 'square', bassWave: 'triangle', leadVol: 0.07, bassVol: 0.095, echo: 0.55, leadOctave: 12
  },
  battle: {
    bpm: 168, root: 52, scale: MINOR,
    lead: L('0 4 7 9 7 4 0 4 5 7 9 11 9 7 5 4'),
    bass: L('0 . 0 . 5 . 5 . 3 . 3 . 4 . 4 .'),
    drums: D('khshkhshkhshkhsh'),
    leadWave: 'square', bassWave: 'triangle', leadVol: 0.07, bassVol: 0.085, echo: 0, leadOctave: 12
  },
  boss: {
    bpm: 180, root: 49, scale: MINOR,
    lead: L('0 3 7 10 7 3 0 3 5 7 10 12 10 7 5 3'),
    bass: L('0 . 0 . 5 . 5 . 3 . 3 . 4 . 4 .'),
    drums: D('khshkhshkhshkhsh'),
    leadWave: 'square', bassWave: 'sawtooth', leadVol: 0.075, bassVol: 0.075, echo: 0, leadOctave: 12
  },
  final: {
    bpm: 96, root: 48, scale: MINOR,
    lead: L('0 . 3 . 7 . 10 . 7 . 3 . 0 . -2 .'),
    bass: L('0 . . . 5 . . . 3 . . . 4 . . .'),
    drums: D('k..ks...k..ks.h.'),
    leadWave: 'square', bassWave: 'triangle', leadVol: 0.075, bassVol: 0.095, echo: 0.5, leadOctave: 12
  },
  minigame: {
    bpm: 150, root: 55, scale: MIXOLYDIAN,
    lead: L('0 4 7 9 7 4 0 4 2 5 9 7 5 2 0 2'),
    bass: L('0 . . . 4 . . . 5 . . . 3 . . .'),
    drums: D('k.h.s.h.k.h.s.h.'),
    leadWave: 'square', bassWave: 'triangle', leadVol: 0.06, bassVol: 0.08, echo: 0.2, leadOctave: 12
  }
};

export const DEFAULT_THEME = 'plains';
