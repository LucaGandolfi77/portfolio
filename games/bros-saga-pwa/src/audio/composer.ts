/**
 * Turns a compact theme description into a full 8-bar loop (128 sixteenth
 * steps) with an A section (bars 1-4) and a B section (bars 5-8).
 *
 * Layers, from always-on to most intense:
 *  0 pad + bass + light drums   1 + lead melody   2 + arpeggio + full drums
 * The game picks the layer level (calm world, battle, boss) at runtime.
 *
 * Pure and deterministic: no Web Audio here, so it is unit-tested.
 */
export type Style = 'calm' | 'stroll' | 'drive' | 'dark' | 'battle' | 'boss' | 'waltzy' | 'hymn';

export interface ThemeDef {
  bpm: number;
  /** MIDI note of the tonic. */
  root: number;
  scale: number[];
  /** Chord root (scale degree) of each of the 8 bars. */
  prog: number[];
  /** 16 steps, scale degrees relative to the bar's chord root, '.' rest, '-' hold. */
  motif: string;
  /** 16-step answer phrase used on even bars. */
  answer: string;
  style: Style;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  leadVol: number;
  bassVol: number;
  /** Lead echo level (0 = none). */
  echo: number;
  /** Octave shift of the lead in semitones (multiples of 12). */
  leadOctave?: number;
  /** B section lifts the motif by this many scale degrees (default 2). */
  lift?: number;
}

export interface Note { deg: number; len: number }
export interface Score {
  steps: number;
  bpm: number;
  root: number;
  scale: number[];
  lead: (Note | null)[];
  bass: (Note | null)[];
  arp: (Note | null)[];
  /** Chord root of each step's bar (for the pad). */
  chord: number[];
  drums: string;
  /** Drums at layer 0 (kick + soft snare only). */
  drumsLight: string;
  def: ThemeDef;
}

export const BAR = 16;
export const BARS = 8;
export const LOOP = BAR * BARS;

function parse(s: string): (number | '-' | null)[] {
  const t = s.trim().split(/\s+/).map((v) => (v === '.' ? null : v === '-' ? '-' : Number(v)));
  if (t.length !== BAR || t.some((v) => typeof v === 'number' && !Number.isFinite(v))) throw new Error(`phrase must have ${BAR} steps: ${s}`);
  return t;
}

/** Fill one bar of a melodic layer from a phrase, transposed to `chord`. */
function writePhrase(out: (Note | null)[], bar: number, phrase: (number | '-' | null)[], chord: number, shift = 0) {
  let last = -1;
  for (let i = 0; i < BAR; i++) {
    const v = phrase[i];
    const at = bar * BAR + i;
    if (v === '-') { if (last >= 0 && out[last]) out[last]!.len++; continue; }
    if (v === null) { out[at] = null; last = -1; continue; }
    out[at] = { deg: chord + v + shift, len: 1 };
    last = at;
  }
}

/** The cadence bar: the phrase's first half, then a held note on the chord root. */
function writeCadence(out: (Note | null)[], bar: number, phrase: (number | '-' | null)[], chord: number, shift = 0) {
  const half = phrase.slice(0, 8);
  writePhrase(out, bar, [...half, 0, '-', '-', '-', '-', '-', null, null], chord, shift);
}

const BASS: Record<Style, (number | '-' | null)[]> = {
  calm:   parse('0 - - - - - - - 4 - - - - - - -'),
  stroll: parse('0 - . . 4 - . . 7 - . . 4 - . .'),
  waltzy: parse('0 - - - . . 4 - . . 4 - . . . .'),
  hymn:   parse('0 - - - - - - - 0 - - - 4 - - -'),
  drive:  parse('0 . 0 . 7 . 0 . 0 . 0 . 4 . 7 .'),
  dark:   parse('0 - - - - - 0 . . . 4 - - - 3 -'),
  battle: parse('0 . 0 7 0 . 0 7 0 . 0 7 4 . 6 .'),
  boss:   parse('0 0 7 0 0 0 7 0 0 0 7 0 4 4 6 6')
};
const ARP: Record<Style, (number | '-' | null)[]> = {
  calm:   parse('0 . 2 . 4 . 2 . 0 . 2 . 4 . 7 .'),
  stroll: parse('0 2 4 2 0 2 4 2 0 2 4 2 0 2 4 7'),
  waltzy: parse('7 . 4 . 2 . 7 . 4 . 2 . 4 . 2 .'),
  hymn:   parse('0 . 4 . 7 . 4 . 0 . 4 . 7 . 9 .'),
  drive:  parse('0 4 7 4 0 4 7 4 0 4 7 4 0 4 7 9'),
  dark:   parse('0 . . 2 . . 4 . . 2 . . 0 . . .'),
  battle: parse('0 4 7 11 0 4 7 11 0 4 7 11 0 4 7 9'),
  boss:   parse('0 2 4 7 4 2 0 2 4 7 9 7 4 2 0 2')
};
const DRUMS: Record<Style, string> = {
  calm:   'k.......h.......',
  stroll: 'k...s...k.k.s...',
  waltzy: 'k...h.h.s...h.h.',
  hymn:   'k.......s.......',
  drive:  'k.h.s.h.k.hks.h.',
  dark:   'k......hs.....h.',
  battle: 'k.hks.hkk.hks.hh',
  boss:   'kkhsk.hskkhsk.ss'
};
const FILL = 'sss.';

export function compose(def: ThemeDef): Score {
  if (def.prog.length !== BARS) throw new Error('prog needs 8 bars');
  const motif = parse(def.motif);
  const answer = parse(def.answer);
  const lift = def.lift ?? 2;
  const lead: (Note | null)[] = new Array(LOOP).fill(null);
  const bass: (Note | null)[] = new Array(LOOP).fill(null);
  const arp: (Note | null)[] = new Array(LOOP).fill(null);
  const chord: number[] = new Array(LOOP).fill(0);
  let drums = '';
  let drumsLight = '';
  for (let bar = 0; bar < BARS; bar++) {
    const c = def.prog[bar];
    for (let i = 0; i < BAR; i++) chord[bar * BAR + i] = c;
    const inB = bar >= 4;
    const shift = inB && bar % 2 === 0 ? lift : 0;
    if (bar === 3 || bar === 7) writeCadence(lead, bar, bar === 7 ? answer : motif, c, 0);
    else writePhrase(lead, bar, bar % 2 === 0 ? motif : answer, c, shift);
    writePhrase(bass, bar, BASS[def.style], c);
    writePhrase(arp, bar, ARP[def.style], c);
    let d = DRUMS[def.style];
    if (bar === 7) d = d.slice(0, 12) + FILL;
    else if (bar === 3) d = d.slice(0, 14) + 's.';
    drums += d;
    drumsLight += d.replace(/h/g, '.').replace(/s/g, bar % 2 ? 's' : '.');
  }
  return { steps: LOOP, bpm: def.bpm, root: def.root, scale: def.scale, lead, bass, arp, chord, drums, drumsLight, def };
}

/** MIDI note of a scale degree (degrees wrap by octave). */
export function degreeMidi(root: number, scale: number[], degree: number): number {
  const n = scale.length;
  const octave = Math.floor(degree / n);
  const index = ((degree % n) + n) % n;
  return root + octave * 12 + scale[index];
}

export const midiFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
