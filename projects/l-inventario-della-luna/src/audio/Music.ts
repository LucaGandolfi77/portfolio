import type { CompiledFilm } from '../data/types';
import { mulberry32 } from '../utils/math';

export interface MusicEvent {
  time: number;
  frequency: number;
  duration: number;
  gain: number;
  type: OscillatorType;
  pan: number;
  attack: number;
  release: number;
}

const mtof = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

interface NoteOptions {
  duration?: number;
  gain?: number;
  type?: OscillatorType;
  pan?: number;
  attack?: number;
  release?: number;
}

function note(events: MusicEvent[], time: number, midi: number, options: NoteOptions = {}): void {
  events.push({
    time,
    frequency: mtof(midi),
    duration: options.duration ?? 0.35,
    gain: options.gain ?? 0.028,
    type: options.type ?? 'triangle',
    pan: options.pan ?? 0,
    attack: options.attack ?? 0.015,
    release: options.release ?? 0.3,
  });
}

function pad(
  events: MusicEvent[],
  time: number,
  midis: number[],
  duration: number,
  gain = 0.02,
  type: OscillatorType = 'sine',
): void {
  midis.forEach((midi, i) => {
    events.push({
      time: time + i * 0.04,
      frequency: mtof(midi),
      duration,
      gain,
      type,
      pan: (i % 2 === 0 ? -1 : 1) * 0.25,
      attack: Math.min(2.4, duration * 0.35),
      release: Math.min(3.5, duration * 0.6),
    });
  });
}

/** Astolfo's leaping motif: bright, slightly tipsy, impossible not to hum. */
const ASTOLFO_MOTIF = [69, 73, 76, 78, 76, 73, 69, 71, 73, 76, 81, 76];

function addAstolfoMotif(
  events: MusicEvent[],
  start: number,
  end: number,
  step: number,
  gain: number,
  type: OscillatorType = 'triangle',
): void {
  let time = start;
  let index = 0;
  while (time < end - 0.5) {
    const midi = ASTOLFO_MOTIF[index % ASTOLFO_MOTIF.length];
    note(events, time, midi, {
      duration: step * 0.55,
      gain,
      type,
      pan: Math.sin(index * 1.7) * 0.35,
      attack: 0.012,
      release: 0.22,
    });
    if (index % 4 === 0) {
      note(events, time, midi - 12, { duration: step * 0.7, gain: gain * 0.9, type: 'sine', attack: 0.01, release: 0.25 });
    }
    time += step;
    index += 1;
  }
}

export function generateScore(film: CompiledFilm): MusicEvent[] {
  const random = mulberry32(0x1a2b3c4d);
  const events: MusicEvent[] = [];
  const beat = (id: string) => film.beats.find((b) => b.id === id);

  // ------------------------------------------------------------------ ATTO I
  const act1 = film.acts.find((a) => a.id === 'atto1');
  if (act1) {
    pad(events, act1.start + 0.2, [38, 45, 50], 30, 0.026, 'sine');
    pad(events, act1.start + 16, [36, 43, 48], 34, 0.022, 'sine');
    let t = act1.start + 2.4;
    while (t < act1.end - 4) {
      note(events, t, 38, { duration: 0.8, gain: 0.035, type: 'sine', attack: 0.03, release: 1.8, pan: -0.1 });
      note(events, t + 2.8, 45, { duration: 0.5, gain: 0.02, type: 'triangle', attack: 0.04, release: 1.4, pan: 0.2 });
      if (random() < 0.55) {
        note(events, t + 4.6, random() < 0.5 ? 74 : 69, { duration: 2.4, gain: 0.018, type: 'sine', attack: 0.6, release: 2.6, pan: (random() - 0.5) * 0.6 });
      }
      t += 5.2 + random() * 1.6;
    }
    const giura = beat('a1_09_giuramento');
    if (giura) {
      // hopeful rising figure under the oath
      [57, 62, 64, 69, 72, 76].forEach((midi, i) => {
        note(events, giura.start + 0.6 + i * 0.9, midi, { duration: 1.4, gain: 0.026, type: 'triangle', attack: 0.25, release: 1.6, pan: (i - 2.5) * 0.12 });
      });
    }
    const arrivo = beat('a1_10_carro_arriva');
    if (arrivo) {
      [45, 52, 57, 61, 64, 69, 73, 76].forEach((midi, i) => {
        note(events, arrivo.start + 0.8 + i * 0.24, midi, { duration: 0.6, gain: 0.034, type: 'sawtooth', attack: 0.02, release: 0.5, pan: Math.sin(i) * 0.3 });
      });
      pad(events, arrivo.start + 0.5, [45, 52, 57], 16, 0.024, 'triangle');
    }
    const partenza = beat('a1_12_partenza');
    if (partenza) {
      addAstolfoMotif(events, partenza.start + 8.0, partenza.end, 0.3, 0.03, 'triangle');
      pad(events, partenza.start + 7.5, [50, 57, 62, 66], 8, 0.02, 'sine');
    }
  }

  // ----------------------------------------------------------------- ATTO II
  const act2 = film.acts.find((a) => a.id === 'atto2');
  if (act2) {
    const len = act2.end - act2.start;
    pad(events, act2.start + 0.3, [45, 52, 59, 64], len * 0.46, 0.022, 'sine');
    pad(events, act2.start + len * 0.48, [47, 54, 61, 66], len * 0.48, 0.022, 'sine');
    // flowing celestial arpeggio
    const scale = [57, 61, 64, 66, 69, 73, 76, 78, 81, 85];
    let t = act2.start + 0.6;
    let idx = 0;
    while (t < act2.end - 2.5) {
      const midi = scale[(idx * 2 + Math.floor(idx / 4)) % scale.length];
      note(events, t, midi, { duration: 0.3, gain: 0.018, type: 'sine', attack: 0.008, release: 0.5, pan: Math.sin(idx * 0.7) * 0.5 });
      if (idx % 4 === 0) {
        note(events, t, midi + 12, { duration: 0.6, gain: 0.012, type: 'triangle', attack: 0.01, release: 0.9, pan: -Math.sin(idx * 0.4) * 0.4 });
      }
      t += 0.32;
      idx += 1;
    }
    addAstolfoMotif(events, act2.start + 3, act2.start + len * 0.55, 0.9, 0.022, 'triangle');
    const ippo = beat('a2_05_ippogrifo');
    if (ippo) {
      [62, 66, 69, 66, 62].forEach((midi, i) =>
        note(events, ippo.start + 0.5 + i * 0.45, midi, { duration: 0.3, gain: 0.03, type: 'square' as OscillatorType, attack: 0.01, release: 0.2, pan: 0.3 }),
      );
    }
  }

  // ---------------------------------------------------------------- ATTO III
  const act3 = film.acts.find((a) => a.id === 'atto3');
  if (act3) {
    // mechanical catalogue minuet in D dorian
    const indiceMono = beat('a3_08_monologo_indice');
    const bassProg = [38, 45, 43, 50, 41, 48, 38, 45];
    const chordProg: number[][] = [
      [57, 62, 65],
      [60, 64, 69],
      [55, 59, 62],
      [60, 65, 69],
    ];
    const melody = [62, 65, 67, 69, 67, 65, 64, 62, 60, 62, 64, 65, 69, 72, 74, 72, 69, 67, 65, 64, 62];
    const beatLen = 0.58;
    let t = act3.start + 1.0;
    let bar = 0;
    let mIdx = 0;
    while (t < act3.end - 2.2) {
      const sparse = indiceMono && t > indiceMono.start - 0.5 && t < indiceMono.end + 0.8;
      const bass = bassProg[bar % bassProg.length];
      const chord = chordProg[bar % chordProg.length];
      if (!sparse) {
        note(events, t, bass, { duration: 0.22, gain: 0.036, type: 'triangle', attack: 0.008, release: 0.22 });
        for (const c of chord) {
          note(events, t + beatLen, c, { duration: 0.14, gain: 0.02, type: 'triangle', attack: 0.006, release: 0.16, pan: -0.25 });
          note(events, t + beatLen * 2, c + 12, { duration: 0.12, gain: 0.012, type: 'sine', attack: 0.006, release: 0.18, pan: 0.25 });
        }
      }
      // wandering melody, one or two notes per bar
      const m1 = melody[mIdx % melody.length];
      const m2 = melody[(mIdx + 3) % melody.length];
      if (!sparse || bar % 2 === 0) {
        note(events, t + beatLen * 0.5, m1, { duration: 0.2, gain: sparse ? 0.022 : 0.026, type: sparse ? 'sine' : 'triangle', attack: 0.01, release: 0.3, pan: 0.2 });
        note(events, t + beatLen * 2.0, m2 + 12, { duration: 0.16, gain: 0.016, type: 'sine', attack: 0.008, release: 0.4, pan: -0.3 });
      }
      t += beatLen * 3;
      bar += 1;
      mIdx += 2;
    }
    pad(events, act3.start + 0.4, [50, 57], 14, 0.018, 'sine');
    pad(events, act3.start + 65, [48, 55], 18, 0.018, 'sine');
    if (indiceMono) {
      [74, 77, 81, 86].forEach((midi, i) =>
        note(events, indiceMono.start + 1.0 + i * 1.8, midi, { duration: 2.4, gain: 0.02, type: 'sine', attack: 0.5, release: 2.8, pan: (i - 1.5) * 0.25 }),
      );
    }
  }

  // ----------------------------------------------------------------- ATTO IV
  const act4 = film.acts.find((a) => a.id === 'atto4');
  if (act4) {
    pad(events, act4.start + 0.5, [38, 45, 50], 24, 0.026, 'sine');
    pad(events, act4.start + 26, [36, 43, 48], 26, 0.024, 'sine');
    // slow sea motif
    const seaMotif = [62, 65, 64, 62, 57, 60, 62, 57];
    let t = act4.start + 3;
    let i = 0;
    const emerge = beat('a4_06_emerge');
    const battesimo = beat('a4_08_battesimo');
    while (t < act4.end - 3) {
      const inSea = !emerge || t < emerge.start - 1;
      const midi = seaMotif[i % seaMotif.length];
      note(events, t, midi, { duration: 2.4, gain: inSea ? 0.024 : 0.02, type: 'sine', attack: 0.7, release: 3.0, pan: Math.sin(i * 1.3) * 0.3 });
      t += 5.4;
      i += 1;
    }
    if (emerge) {
      pad(events, emerge.start + 0.5, [33, 40, 45], 22, 0.03, 'triangle');
      note(events, emerge.start + 1.2, 40, { duration: 3.0, gain: 0.035, type: 'sine', attack: 0.6, release: 3.4 });
      note(events, emerge.start + 4.4, 47, { duration: 2.6, gain: 0.028, type: 'sine', attack: 0.5, release: 3.0 });
    }
    if (battesimo) {
      // tender major bloom when the whale receives its name
      const bloom = [58, 62, 65, 70, 74, 77];
      bloom.forEach((midi, k) =>
        note(events, battesimo.start + 3.6 + k * 0.42, midi, { duration: 1.8, gain: 0.03, type: 'triangle', attack: 0.08, release: 2.4, pan: (k - 2.5) * 0.14 }),
      );
      pad(events, battesimo.start + 3.4, [46, 53, 58, 62], 12, 0.022, 'sine');
    }
    const bottiglia = beat('a4_09_bottiglia');
    if (bottiglia) {
      pad(events, bottiglia.start + 4.0, [45, 52, 57], 14, 0.02, 'sine');
    }
    const intuizione = beat('a4_10_intuizione');
    if (intuizione) {
      [58, 62, 65, 70, 74, 77, 82].forEach((midi, k) =>
        note(events, intuizione.start + 1.0 + k * 0.6, midi, { duration: 1.8, gain: 0.03, type: 'triangle', attack: 0.1, release: 2.6, pan: (k - 3) * 0.12 }),
      );
      pad(events, intuizione.start + 5.6, [46, 53, 58, 65, 70], 16, 0.026, 'sine');
    }
  }

  // ------------------------------------------------------------------ ATTO V
  const act5 = film.acts.find((a) => a.id === 'atto5');
  if (act5) {
    const canzone1 = beat('a5_03_canzone_1');
    const canzone2 = beat('a5_04_canzone_2');
    const dono = beat('a5_06_dono');
    const ricetta = beat('a5_08_ricetta');
    const bpmStep = 0.4;
    const bassLine = [43, 47, 50, 45, 43, 48, 50, 47];
    const melodyLine = [67, 71, 74, 71, 69, 71, 74, 79, 78, 76, 74, 71, 69, 71, 74, 67];
    let t = act5.start + 1.2;
    let i = 0;
    while (t < act5.end - 2.4) {
      const duringSong =
        (canzone1 && t >= canzone1.start && t <= canzone1.end + 0.5) ||
        (canzone2 && t >= canzone2.start && t <= canzone2.end + 0.5);
      const soft = dono && t > dono.start + 3 && t < dono.end + 0.3;
      const gainBase = duringSong ? 0.036 : soft ? 0.024 : 0.03;
      if (i % 3 === 0) {
        note(events, t, bassLine[(i / 3) % bassLine.length | 0] - 12, { duration: 0.22, gain: gainBase * 1.1, type: 'triangle', attack: 0.006, release: 0.2 });
      } else {
        const chord = [55, 59, 62, 67];
        chord.forEach((c, k) =>
          note(events, t, c + (i % 3 === 2 ? 12 : 0), { duration: 0.1, gain: gainBase * 0.55, type: 'triangle', attack: 0.005, release: 0.12, pan: (k - 1.5) * 0.2 }),
        );
      }
      if (!soft || i % 2 === 0) {
        const mel = melodyLine[i % melodyLine.length];
        note(events, t, mel, { duration: 0.2, gain: gainBase * 0.9, type: 'square' as OscillatorType, attack: 0.008, release: 0.22, pan: 0.15 });
        if (i % 4 === 0) {
          note(events, t, mel + 12, { duration: 0.35, gain: gainBase * 0.4, type: 'sine', attack: 0.006, release: 0.5, pan: -0.3 });
        }
      }
      t += bpmStep;
      i += 1;
    }
    pad(events, act5.start + 0.4, [43, 50, 55], 18, 0.018, 'sine');
    if (dono) {
      pad(events, dono.start + 4.0, [48, 55, 60, 64], 16, 0.024, 'sine');
    }
    if (ricetta) {
      [55, 59, 62, 67, 71, 74, 79, 83].forEach((midi, k) =>
        note(events, ricetta.start + 0.8 + k * 0.55, midi, { duration: 1.4, gain: 0.028, type: 'triangle', attack: 0.08, release: 1.8, pan: Math.sin(k) * 0.3 }),
      );
    }
    const saluto = beat('a5_09_saluto');
    if (saluto) {
      addAstolfoMotif(events, saluto.start + 0.6, saluto.end, 0.24, 0.034, 'triangle');
      pad(events, saluto.start + 5.5, [50, 57, 62, 66, 69], 8, 0.026, 'sine');
    }
  }

  // ----------------------------------------------------------------- ATTO VI
  const act6 = film.acts.find((a) => a.id === 'atto6');
  if (act6) {
    const len = act6.end - act6.start;
    const chords: number[][] = [
      [48, 55, 60, 64],
      [45, 52, 57, 60],
      [41, 48, 53, 57],
      [43, 50, 55, 59],
    ];
    let t = act6.start + 0.4;
    let idx = 0;
    while (t < act6.end - 11) {
      const chord = chords[idx % chords.length];
      pad(events, t, chord, 8.4, 0.024, 'sine');
      pad(events, t + 0.6, chord.map((c) => c + 12), 6.5, 0.012, 'triangle');
      t += 7.6;
      idx += 1;
    }
    // celesta-like sunrise droplets
    const drops = [72, 76, 79, 81, 84, 88, 86, 84, 81, 79, 76, 79, 84, 88, 91];
    let dt = act6.start + 3.0;
    let d = 0;
    while (dt < act6.end - 6) {
      note(events, dt, drops[d % drops.length], { duration: 0.8, gain: 0.018, type: 'sine', attack: 0.01, release: 1.6, pan: Math.sin(d * 1.1) * 0.45 });
      dt += 1.9 + random() * 1.4;
      d += 1;
    }
    const finale = beat('a6_10_addio');
    if (finale) {
      pad(events, finale.start + 0.4, [36, 48, 55, 60, 64, 67, 72], 10, 0.03, 'sine');
      addAstolfoMotif(events, finale.start + 0.8, Math.min(act6.end - 3, finale.start + 9), 0.5, 0.02, 'sine');
    }
  }

  return events.sort((a, b) => a.time - b.time);
}
